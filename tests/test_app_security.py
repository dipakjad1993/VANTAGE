"""Application hardening smoke tests."""
from fastapi.testclient import TestClient

from main import app


def test_security_headers_on_api_responses():
    client = TestClient(app)
    response = client.get("/api/v1/meta")
    assert response.status_code == 200
    assert response.headers["x-content-type-options"] == "nosniff"
    assert response.headers["x-frame-options"] == "DENY"
    assert response.headers["referrer-policy"] == "strict-origin-when-cross-origin"
    assert "content-security-policy" in response.headers


def test_docs_are_not_csp_blocked():
    client = TestClient(app)
    response = client.get("/docs")
    assert response.status_code == 200
    assert "content-security-policy" not in response.headers


def test_liveness_and_readiness_endpoints():
    client = TestClient(app)
    assert client.get("/live").status_code == 200
    ready = client.get("/ready")
    assert ready.status_code in {200, 503}
    assert ready.json()["status"] in {"ready", "not_ready"}
