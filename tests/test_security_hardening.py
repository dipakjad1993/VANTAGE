from fastapi.testclient import TestClient

from main import app


def test_auth_config_exposes_no_secrets():
    response = TestClient(app).get("/api/v1/auth/config")
    assert response.status_code == 200
    body = response.json()
    assert body["mode"] in {"local", "oidc"}
    assert "secret" not in body
    assert "client_secret" not in body


def test_local_token_round_trip(monkeypatch):
    from backend.api.auth import create_token, verify_token

    monkeypatch.setattr("config.settings.settings.DEPLOYMENT_MODE", "local")
    token = create_token("unit-user", minutes=5, role="analyst", tenant="tenant-a")
    payload = verify_token(token)
    assert payload is not None
    assert payload["sub"] == "unit-user"
    assert payload["tenant"] == "tenant-a"
    assert payload["role"] == "analyst"


def test_oidc_token_validation(monkeypatch):
    import json
    import jwt
    from cryptography.hazmat.primitives.asymmetric import rsa
    from backend.api import auth
    from config.settings import settings

    key = rsa.generate_private_key(public_exponent=65537, key_size=2048)
    jwk = json.loads(jwt.algorithms.RSAAlgorithm.to_jwk(key.public_key()))
    jwk["kid"] = "unit-key"
    token = jwt.encode(
        {
            "sub": "oidc-user",
            "tenant": "tenant-oidc",
            "role": "analyst",
            "iss": "https://issuer.example",
            "aud": "vantage",
        },
        key,
        algorithm="RS256",
        headers={"kid": "unit-key"},
    )

    monkeypatch.setattr(settings, "OIDC_ISSUER", "https://issuer.example")
    monkeypatch.setattr(settings, "OIDC_AUDIENCE", "vantage")
    monkeypatch.setattr(settings, "OIDC_JWKS_URL", "https://issuer.example/jwks")
    monkeypatch.setattr(auth, "_oidc_jwks", lambda _url: [jwk])

    payload = auth.verify_token(token)
    assert payload is not None
    assert payload["sub"] == "oidc-user"
    assert payload["tenant"] == "tenant-oidc"


def test_vault_round_trip_is_encrypted(tmp_path, monkeypatch):
    from backend.services import credential_vault

    monkeypatch.setenv("CREDENTIALS_FERNET_KEY", "unit-test-vault-key")
    monkeypatch.setattr(credential_vault, "VAULT_PATH", str(tmp_path / "credentials.vault"))
    monkeypatch.setattr(credential_vault, "LEGACY_PATH", str(tmp_path / "api_credentials.json"))

    credential_vault.vault_save({"1": {"serp": {"credentials": {"api_key": "secret"}}}})
    assert (tmp_path / "credentials.vault").read_bytes() != b"secret"
    loaded = credential_vault.vault_load()
    assert loaded["1"]["serp"]["credentials"]["api_key"] == "secret"


def test_production_auth_gate_fails_closed(monkeypatch):
    from config.settings import settings

    monkeypatch.setattr(settings, "DEPLOYMENT_MODE", "production")
    response = TestClient(app).get("/api/v1/brands/")
    assert response.status_code == 401
    assert response.json()["detail"] == "Bearer JWT required"


def test_brand_list_is_tenant_scoped():
    from backend.api.brands import list_brands
    from backend.api.auth import TenantContext
    from backend.core.database import SessionLocal
    from backend.models.models import Brand, Tenant

    db = SessionLocal()
    tenant_a = "unit-tenant-a"
    tenant_b = "unit-tenant-b"
    try:
        for tenant_id in (tenant_a, tenant_b):
            db.merge(Tenant(id=tenant_id, name=tenant_id))
        db.commit()
        db.add(Brand(name="A", domain="a.example", tenant_id=tenant_a))
        db.add(Brand(name="B", domain="b.example", tenant_id=tenant_b))
        db.commit()

        rows = list_brands(
            db=db,
            context=TenantContext(tenant_id=tenant_a, subject="unit", role="admin"),
        )
        assert all(row.tenant_id == tenant_a for row in rows)
        assert "a.example" in {row.domain for row in rows}
        assert "b.example" not in {row.domain for row in rows}
    finally:
        db.query(Brand).filter(Brand.domain.in_(["a.example", "b.example"])).delete(
            synchronize_session=False
        )
        db.query(Tenant).filter(Tenant.id.in_([tenant_a, tenant_b])).delete(
            synchronize_session=False
        )
        db.commit()
        db.close()


def test_cross_tenant_brand_request_is_denied(monkeypatch):
    from backend.api.auth import create_token
    from backend.core.database import SessionLocal
    from backend.models.models import Brand, Tenant
    from config.settings import settings

    tenant_a = "unit-request-a"
    tenant_b = "unit-request-b"
    db = SessionLocal()
    try:
        db.merge(Tenant(id=tenant_a, name=tenant_a))
        db.merge(Tenant(id=tenant_b, name=tenant_b))
        db.commit()
        brand = Brand(name="Cross Tenant", domain="cross.example", tenant_id=tenant_b)
        db.add(brand)
        db.commit()
        db.refresh(brand)

        monkeypatch.setattr(settings, "DEPLOYMENT_MODE", "production")
        token = create_token("unit", role="admin", tenant=tenant_a)
        response = TestClient(app).get(
            f"/api/v1/brands/{brand.id}",
            headers={"Authorization": f"Bearer {token}"},
        )
        assert response.status_code == 403
        assert response.json()["detail"] == "Tenant access denied"
    finally:
        db.query(Brand).filter(Brand.domain == "cross.example").delete(
            synchronize_session=False
        )
        db.query(Tenant).filter(Tenant.id.in_([tenant_a, tenant_b])).delete(
            synchronize_session=False
        )
        db.commit()
        db.close()
