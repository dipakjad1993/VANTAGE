import asyncio


def test_cache_hit_exposes_age_and_payload_hash(monkeypatch):
    import time
    from backend.services import search_cache
    from backend.services.search import search_web

    created_at = time.time() - 3600
    monkeypatch.setattr(
        search_cache,
        "cache_get",
        lambda *_args, **_kwargs: {
            "payload": [{
                "title": "Acme",
                "url": "https://acme.example/article",
                "snippet": "Acme",
            }],
            "provider": "serpapi",
            "created_at": created_at,
        },
    )
    result = asyncio.run(search_web("Acme", brand_name="Acme", num=1))
    assert result.metadata["cached"] is True
    assert result.metadata["cache_age_seconds"] >= 3599
    assert result.metadata["cache_ttl_seconds"] == search_cache.TTL_SECS
    assert len(result.metadata["payload_hash"]) == 64


def test_public_url_validation_blocks_private_hosts():
    from backend.services.network import validate_public_url

    for url in (
        "http://127.0.0.1/",
        "http://localhost/",
        "http://10.0.0.1/",
        "http://169.254.169.254/",
    ):
        try:
            validate_public_url(url)
            assert False, f"private URL was accepted: {url}"
        except ValueError:
            pass


def test_local_storage_round_trip(tmp_path, monkeypatch):
    from backend.services import storage
    from config.settings import settings

    monkeypatch.setattr(settings, "STORAGE_BACKEND", "local")
    path = tmp_path / "nested" / "result.json"
    storage.put_json(str(path), {"status": "ok", "value": 1})
    assert storage.exists(str(path))
    assert storage.get_json(str(path))["value"] == 1
    assert str(path) in storage.list_keys(str(tmp_path))
    storage.delete(str(path))
    assert not storage.exists(str(path))
