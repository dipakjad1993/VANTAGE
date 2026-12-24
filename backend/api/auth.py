from __future__ import annotations

"""JWT auth + audit log (PyJWT with OIDC/JWKS support).

BYOK-friendly: no forced login for local single-user runs. When SECRET_KEY is
custom and REQUIRE_AUTH=true, write endpoints require Bearer JWT.
"""

import os
import re
import threading
import time
from datetime import datetime, timedelta, timezone
from typing import Any
from dataclasses import dataclass
from fastapi import APIRouter, HTTPException, Request
from pydantic import BaseModel

AUDIT_PATH = "data/audit_log.jsonl"
router = APIRouter()
_OIDC_JWKS: dict[str, Any] = {}
_OIDC_JWKS_AT = 0.0
_OIDC_JWKS_LOCK = threading.Lock()


@dataclass(frozen=True)
class TenantContext:
    tenant_id: str
    subject: str
    role: str


def audit(event: str, detail: dict | None = None) -> None:
    try:
        os.makedirs("data", exist_ok=True)
        with open(AUDIT_PATH, "a", encoding="utf-8") as f:
            f.write(__import__("json").dumps({
                "at": datetime.now(timezone.utc).isoformat(),
                "event": event, "detail": detail or {},
            }) + "\n")
    except Exception:
        pass


def create_token(subject: str, minutes: int = 60, role: str = "analyst", tenant: str = "default") -> str:
    import jwt  # type: ignore
    from config.settings import settings
    exp = datetime.now(timezone.utc) + timedelta(minutes=minutes)
    return jwt.encode({"sub": subject, "role": role, "tenant": tenant, "exp": exp}, settings.SECRET_KEY, algorithm="HS256")


def verify_token(token: str) -> dict[str, Any] | None:
    try:
        import jwt  # type: ignore
        from config.settings import settings
        if settings.OIDC_ISSUER and settings.OIDC_JWKS_URL:
            header = jwt.get_unverified_header(token)
            kid = header.get("kid")
            keys = _oidc_jwks(settings.OIDC_JWKS_URL)
            key = next((k for k in keys if not kid or k.get("kid") == kid), None)
            if not key:
                return None
            public_key = jwt.PyJWK.from_dict(key).key
            payload = jwt.decode(
                token,
                public_key,
                algorithms=[header.get("alg", "RS256")],
                audience=settings.OIDC_AUDIENCE,
                issuer=settings.OIDC_ISSUER,
            )
        else:
            payload = jwt.decode(token, settings.SECRET_KEY, algorithms=["HS256"])
        if not payload.get("tenant"):
            return None
        return payload
    except Exception:
        return None


def _oidc_jwks(url: str) -> list[dict]:
    global _OIDC_JWKS_AT
    now = time.monotonic()
    if _OIDC_JWKS and now - _OIDC_JWKS_AT < 300:
        return list(_OIDC_JWKS.values())
    with _OIDC_JWKS_LOCK:
        if _OIDC_JWKS and now - _OIDC_JWKS_AT < 300:
            return list(_OIDC_JWKS.values())
        import httpx
        response = httpx.get(url, timeout=10)
        response.raise_for_status()
        keys = response.json().get("keys", [])
        _OIDC_JWKS.clear()
        for key in keys:
            if isinstance(key, dict) and key.get("kid"):
                _OIDC_JWKS[key["kid"]] = key
        _OIDC_JWKS_AT = time.monotonic()
        return list(_OIDC_JWKS.values())


def require_role(payload: dict[str, Any] | None, *allowed: str) -> bool:
    """RBAC: admin > manager > analyst > viewer. Returns True if payload role suffices."""
    order = {"viewer": 0, "analyst": 1, "manager": 2, "admin": 3}
    if not auth_required():
        return True  # local single-user mode
    if not payload:
        return False
    have = order.get(str(payload.get("role", "viewer")), 0)
    return any(have >= order.get(a, 99) for a in allowed)


def auth_required() -> bool:
    # Honor both settings.REQUIRE_AUTH (.env via pydantic) and raw env var.
    try:
        from config.settings import settings as _s
        if bool(getattr(_s, "production_mode", False)):
            return True
        if bool(getattr(_s, "REQUIRE_AUTH", False)):
            return True
    except Exception:
        pass
    return os.environ.get("REQUIRE_AUTH", "").lower() in ("1", "true", "yes")


class LocalTokenRequest(BaseModel):
    subject: str
    tenant: str = "local"
    role: str = "admin"
    minutes: int = 60


@router.get("/config")
def auth_config() -> dict:
    from config.settings import settings
    return {
        "mode": "oidc" if settings.OIDC_ISSUER and settings.OIDC_JWKS_URL else "local",
        "issuer": settings.OIDC_ISSUER,
        "audience": settings.OIDC_AUDIENCE,
        "jwks_url": settings.OIDC_JWKS_URL,
        "production_mode": settings.production_mode,
    }


@router.post("/local-token")
def local_token(payload: LocalTokenRequest) -> dict:
    from config.settings import settings
    if settings.production_mode:
        raise HTTPException(status_code=403, detail="Local token issuance is disabled in production")
    subject = payload.subject.strip()[:255]
    tenant = payload.tenant.strip()[:128]
    role = payload.role.strip().lower()
    if not subject or not tenant or role not in {"viewer", "analyst", "manager", "admin"}:
        raise HTTPException(status_code=400, detail="subject, tenant and a valid role are required")
    token = create_token(subject, minutes=max(1, min(payload.minutes, 1440)), role=role, tenant=tenant)
    audit("auth.local-token", {"subject": subject, "tenant": tenant, "role": role})
    return {"access_token": token, "token_type": "Bearer", "expires_in_minutes": payload.minutes}


def tenant_context(request: Request) -> TenantContext:
    payload = getattr(request.state, "claims", None)
    if payload:
        return TenantContext(
            tenant_id=str(payload.get("tenant") or "").strip(),
            subject=str(payload.get("sub") or "").strip(),
            role=str(payload.get("role") or "viewer").strip(),
        )
    return TenantContext(tenant_id="local", subject="local", role="admin")


def request_tenant_authorized(request: Request, payload: dict[str, Any]) -> bool:
    """Validate brand_id-bearing API paths against the JWT tenant claim."""
    path = request.url.path
    brand_id = request.query_params.get("brand_id")
    if not brand_id:
        direct = re.search(r"/api/v1/[^/]+/(?P<id>\d+)(?:/|$)", path)
        nested = re.search(
            r"/api/v1/(?:analysis|intake)/"
            r"(?:progress|results|status|export|deliverables|cancel|credentials|"
            r"executives|competitors|brand-schema|scraper-config|risk-config|"
            r"all-configs)/(?P<id>\d+)(?:/|$)",
            path,
        )
        match = direct or nested
        brand_id = match.group("id") if match else None
    if not brand_id or not str(brand_id).isdigit():
        return True
    try:
        from backend.core.database import SessionLocal
        from backend.models.models import Brand

        db = SessionLocal()
        try:
            brand = db.query(Brand).filter(
                Brand.id == int(brand_id),
                Brand.tenant_id == str(payload.get("tenant") or ""),
            ).first()
            return brand is not None
        finally:
            db.close()
    except Exception:
        return False
