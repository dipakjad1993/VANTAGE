from __future__ import annotations

"""Local and S3-compatible object storage adapter."""

import json
import os
from pathlib import Path
from typing import Any

from config.settings import settings


def _backend() -> str:
    return settings.STORAGE_BACKEND.strip().lower()


def _key(path: str) -> str:
    prefix = settings.S3_PREFIX.strip("/")
    clean = path.replace("\\", "/").strip("/")
    if prefix and clean.startswith(f"{prefix}/"):
        return clean
    return f"{prefix}/{clean}" if prefix else clean


def _s3():
    import boto3

    return boto3.client("s3")


def put_json(path: str, value: Any) -> None:
    payload = json.dumps(value, indent=2, default=str, ensure_ascii=True).encode()
    if _backend() == "s3":
        if not settings.S3_BUCKET:
            raise RuntimeError("S3_BUCKET is required for STORAGE_BACKEND=s3")
        _s3().put_object(Bucket=settings.S3_BUCKET, Key=_key(path), Body=payload)
        return
    target = Path(path)
    target.parent.mkdir(parents=True, exist_ok=True)
    tmp = target.with_suffix(target.suffix + ".tmp")
    tmp.write_bytes(payload)
    os.replace(tmp, target)


def get_json(path: str) -> Any:
    if _backend() == "s3":
        if not settings.S3_BUCKET:
            raise RuntimeError("S3_BUCKET is required for STORAGE_BACKEND=s3")
        obj = _s3().get_object(Bucket=settings.S3_BUCKET, Key=_key(path))
        return json.loads(obj["Body"].read())
    return json.loads(Path(path).read_text(encoding="utf-8"))


def exists(path: str) -> bool:
    if _backend() == "s3":
        if not settings.S3_BUCKET:
            return False
        try:
            _s3().head_object(Bucket=settings.S3_BUCKET, Key=_key(path))
            return True
        except Exception:
            return False
    return Path(path).exists()


def list_keys(prefix: str) -> list[str]:
    if _backend() == "s3":
        if not settings.S3_BUCKET:
            return []
        paginator = _s3().get_paginator("list_objects_v2")
        out = []
        full_prefix = _key(prefix)
        for page in paginator.paginate(Bucket=settings.S3_BUCKET, Prefix=full_prefix):
            out.extend(item["Key"] for item in page.get("Contents", []))
        return out
    root = Path(prefix)
    if not root.exists():
        return []
    return [str(p) for p in root.rglob("*") if p.is_file()]


def delete(path: str) -> None:
    if _backend() == "s3":
        if not settings.S3_BUCKET:
            raise RuntimeError("S3_BUCKET is required for STORAGE_BACKEND=s3")
        _s3().delete_object(Bucket=settings.S3_BUCKET, Key=_key(path))
        return
    Path(path).unlink(missing_ok=True)
