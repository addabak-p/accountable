from fastapi.testclient import TestClient

from backend.app.main import app


def test_health():
    client = TestClient(app, base_url="http://127.0.0.1:8000")
    response = client.get("/api/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok"}
