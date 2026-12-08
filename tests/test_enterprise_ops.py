"""Enterprise ops surface: probes, audit log, metrics, contract, rate limit."""
from fastapi.testclient import TestClient

from main import app
from backend.services import rate_limit


def test_meta_contract_identity():
    client = TestClient(app)
    meta = client.get("/api/v1/meta").json()
    assert meta["enterprise_sections"] == meta["features_count"] + meta["extended_count"]
    assert meta["routers"] >= 50
    assert "search_chain" in meta


def test_provider_probes_config_only_never_raises():
    client = TestClient(app)
    response = client.get("/api/v1/enterprise/provider-probes")
    assert response.status_code == 200
    body = response.json()
    assert body["live"] is False
    assert "wikipedia" in body["providers"]
    assert body["providers"]["wikipedia"]["configured"] is True


def test_audit_log_returns_list():
    client = TestClient(app)
    response = client.get("/api/v1/enterprise/audit-log?limit=5")
    assert response.status_code == 200
    assert isinstance(response.json().get("events"), list)


def test_metrics_exposition():
    client = TestClient(app)
    response = client.get("/api/v1/enterprise/metrics")
    assert response.status_code == 200
    assert "vantage_up 1" in response.text
    assert "vantage_actions_total" in response.text


def test_rate_limit_is_noop_when_disabled(monkeypatch):
    monkeypatch.delenv("RATE_LIMIT_ENABLED", raising=False)
    assert rate_limit.check("test-key")[0] is True


def test_rate_limit_blocks_after_budget(monkeypatch):
    monkeypatch.setenv("RATE_LIMIT_ENABLED", "true")
    monkeypatch.setenv("RATE_LIMIT_MAX_REQUESTS", "2")
    monkeypatch.setenv("RATE_LIMIT_WINDOW_SECONDS", "60")
    key = "unit-test-budget-key"
    assert rate_limit.check(key)[0] is True
    assert rate_limit.check(key)[0] is True
    allowed, retry = rate_limit.check(key)
    assert allowed is False
    assert retry >= 1
