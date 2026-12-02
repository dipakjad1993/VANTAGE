"""Action Center persistence API tests."""
from fastapi.testclient import TestClient

from backend.api import actions
from main import app


def test_action_crud(tmp_path, monkeypatch):
    monkeypatch.setattr(actions, "_PATH", str(tmp_path / "actions.json"))
    monkeypatch.setattr(actions, "audit", lambda *args, **kwargs: None)
    client = TestClient(app)

    created = client.post("/api/v1/actions/7", json={
        "title": "Fix unlinked citations",
        "module": "unlinked_citations",
        "priority": "P0",
        "owner": "SEO",
    })
    assert created.status_code == 200
    action = created.json()["action"]
    assert action["brand_id"] == 7
    assert action["priority"] == "P0"

    listed = client.get("/api/v1/actions/7")
    assert listed.status_code == 200
    assert [a["id"] for a in listed.json()["actions"]] == [action["id"]]

    updated = client.patch(f"/api/v1/actions/7/{action['id']}", json={"status": "done", "owner": "Content"})
    assert updated.status_code == 200
    assert updated.json()["action"]["status"] == "done"
    assert updated.json()["action"]["owner"] == "Content"

    jira = client.get("/api/v1/actions/7/export?format=jira")
    assert jira.status_code == 200
    assert "Summary,Issue Type,Priority" in jira.text
    asana = client.get("/api/v1/actions/7/export?format=asana")
    assert asana.status_code == 200
    assert "Completion Status" in asana.text
    slack = client.get("/api/v1/actions/7/export?format=slack")
    assert slack.status_code == 200
    assert "VANTAGE action digest" in slack.text

    deleted = client.delete(f"/api/v1/actions/7/{action['id']}")
    assert deleted.status_code == 200
    assert client.get("/api/v1/actions/7").json()["actions"] == []


def test_action_requires_title(tmp_path, monkeypatch):
    monkeypatch.setattr(actions, "_PATH", str(tmp_path / "actions.json"))
    monkeypatch.setattr(actions, "audit", lambda *args, **kwargs: None)
    client = TestClient(app)
    assert client.post("/api/v1/actions/7", json={"owner": "SEO"}).status_code == 400
