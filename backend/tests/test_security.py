"""S2–S4, S7, S9 and S12."""

from __future__ import annotations

import logging
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from backend.app.main import create_app
from backend.app.security import _NoQueryInAccessLog

from .conftest import BASE_URL

METHODS = ["GET", "POST", "PUT", "PATCH", "DELETE"]
APP_DIR = Path(__file__).resolve().parents[1] / "app"


@pytest.fixture
def probe(engine):
    """An app with two extra routes: one that records writes, one that fails."""
    app = create_app()
    calls: list[dict] = []

    @app.post("/api/_probe")
    async def write(body: dict) -> dict:
        calls.append(body)
        return {"ok": True}

    @app.post("/api/_boom")
    def boom(body: dict) -> None:
        # Record contents arrive as data, as they would in a failed insert.
        raise RuntimeError(f"failed to save {body['name']} {body['email']}")

    client = TestClient(app, base_url=BASE_URL, raise_server_exceptions=False)
    return client, calls


# ---------- S2: origin ----------


@pytest.mark.parametrize("method", METHODS)
def test_foreign_origin_is_refused_on_every_method(client, method):
    response = client.request(method, "/api/health", headers={"Origin": "https://evil.example"})
    assert response.status_code == 403
    assert response.json() == {"error": "Requests from other websites are not allowed"}


@pytest.mark.parametrize(
    "origin",
    ["null", "http://127.0.0.1:5173", "https://127.0.0.1:8000", "http://localhost.evil.example", "file://"],
)
def test_other_origins_are_refused(client, origin):
    assert client.get("/api/health", headers={"Origin": origin}).status_code == 403


def test_own_origin_and_no_origin_are_allowed(client):
    assert client.get("/api/health").status_code == 200
    assert client.get("/api/health", headers={"Origin": BASE_URL}).status_code == 200


def test_own_origin_through_the_vite_proxy_is_allowed(engine):
    # Through the proxy, the Host header and the Origin are both the Vite address.
    client = TestClient(create_app(), base_url="http://localhost:5173")
    assert client.get("/api/health", headers={"Origin": "http://localhost:5173"}).status_code == 200


def test_no_cors_headers_are_sent(client):
    response = client.get("/api/health", headers={"Origin": BASE_URL})
    assert not any(h.lower().startswith("access-control-") for h in response.headers)
    preflight = client.options(
        "/api/health",
        headers={"Origin": "https://evil.example", "Access-Control-Request-Method": "POST"},
    )
    assert preflight.status_code == 403
    assert not any(h.lower().startswith("access-control-") for h in preflight.headers)


# ---------- S3: host ----------


@pytest.mark.parametrize("host", ["evil.example", "evil.example:8000", "192.168.1.20:8000", "localhost.evil.example"])
def test_foreign_host_gets_400(client, host):
    assert client.get("/api/health", headers={"Host": host}).status_code == 400


@pytest.mark.parametrize("host", ["localhost:8000", "127.0.0.1:8000", "localhost"])
def test_local_hosts_are_allowed(client, host):
    assert client.get("/api/health", headers={"Host": host}).status_code == 200


# ---------- S4: JSON bodies only ----------


def test_json_body_is_accepted(probe):
    client, calls = probe
    response = client.post("/api/_probe", json={"name": "Acme"})
    assert response.status_code == 200
    assert calls == [{"name": "Acme"}]


@pytest.mark.parametrize(
    "content_type,body",
    [
        ("application/x-www-form-urlencoded", "name=Acme"),
        ("multipart/form-data; boundary=x", '--x\r\nContent-Disposition: form-data; name="name"\r\n\r\nAcme\r\n--x--'),
        ("text/plain", '{"name": "Acme"}'),
        (None, '{"name": "Acme"}'),
    ],
)
def test_non_json_body_gets_415_and_changes_nothing(probe, content_type, body):
    client, calls = probe
    headers = {"Content-Type": content_type} if content_type else {}
    request = client.build_request("POST", "/api/_probe", content=body.encode(), headers=headers)
    if content_type is None:
        request.headers.pop("Content-Type", None)
    response = client.send(request)
    assert response.status_code == 415
    assert response.json() == {"error": "Send the data as JSON"}
    assert calls == []


def test_json_with_charset_is_accepted(probe):
    client, calls = probe
    response = client.post(
        "/api/_probe", content=b'{"a": 1}', headers={"Content-Type": "application/json; charset=utf-8"}
    )
    assert response.status_code == 200
    assert calls == [{"a": 1}]


# ---------- S9: errors don't leak, S12: logs hold no record contents ----------


def test_unexpected_error_returns_plain_shape(probe, caplog):
    client, _ = probe
    with caplog.at_level(logging.DEBUG):
        response = client.post("/api/_boom", json={"name": "Jane Doe", "email": "jane.doe@northwind.example"})
    assert response.status_code == 500
    assert response.json() == {"error": "Something went wrong. Try again."}
    assert "Traceback" not in response.text
    assert "RuntimeError" in caplog.text  # the details go to the log
    for secret in ("Jane Doe", "jane.doe@northwind.example"):
        assert secret not in caplog.text


def test_unknown_route_uses_the_error_shape(client):
    response = client.get("/api/nothing-here")
    assert response.status_code == 404
    assert response.json() == {"error": "This record no longer exists"}


def test_access_log_drops_query_strings():
    record = logging.LogRecord(
        "uvicorn.access",
        logging.INFO,
        __file__,
        1,
        '%s - "%s %s HTTP/%s" %d',
        ("127.0.0.1:5000", "GET", "/api/contacts/duplicates?email=jane@northwind.example", "1.1", 200),
        None,
    )
    _NoQueryInAccessLog().filter(record)
    assert "jane@northwind.example" not in record.getMessage()
    assert "/api/contacts/duplicates" in record.getMessage()


# ---------- S7: no raw SQL ----------


def test_no_raw_sql_in_the_backend():
    offenders = []
    for path in APP_DIR.rglob("*.py"):
        source = path.read_text(encoding="utf-8")
        for needle in ("text(", "exec_driver_sql", "import text", '.execute(f"', '.execute("'):
            if needle in source:
                # The one allowed driver call sets SQLite pragmas on connect.
                lines = [ln for ln in source.splitlines() if needle in ln and "PRAGMA" not in ln]
                if lines:
                    offenders.append(f"{path.name}: {lines}")
    assert offenders == []


# ---------- on the real routes ----------


def test_form_post_to_a_real_route_gets_415_and_saves_nothing(client, api):
    response = client.post(
        "/api/organizations", content=b"name=Evil", headers={"Content-Type": "application/x-www-form-urlencoded"}
    )
    assert response.status_code == 415
    assert api.get("/api/organizations") == []


def test_foreign_origin_cannot_write(client, api):
    response = client.post("/api/organizations", json={"name": "Evil"}, headers={"Origin": "https://evil.example"})
    assert response.status_code == 403
    assert api.get("/api/organizations") == []


def test_bodyless_writes_need_no_content_type(client, api):
    org = api.org("Northwind")
    assert client.delete(f"/api/organizations/{org['id']}").status_code == 204


def test_logs_hold_no_record_contents(client, api, caplog):
    secrets = ["Jane Secretname", "jane.secret@northwind.example", "Private note about pricing", "Hidden Org Ltd"]
    with caplog.at_level(logging.DEBUG):
        org = api.org("Hidden Org Ltd", notes="Private note about pricing")
        jane = api.contact("Jane Secretname", email="jane.secret@northwind.example", organization_id=org["id"])
        api.get("/api/contacts/duplicates?email=jane.secret@northwind.example")
        deal = api.deal("Secret deal", main_contact_id=jane["id"])
        api.activity("Private note about pricing", deal_id=deal["id"])
        client.post("/api/contacts", json={"name": "Jane Secretname", "email": "not-an-email"})
        client.post("/api/deals", json={"name": "Hidden Org Ltd"})
        api.get("/api/dashboard")
        api.delete(f"/api/contacts/{jane['id']}")
    server_logs = "\n".join(r.getMessage() for r in caplog.records if not r.name.startswith("httpx"))
    for secret in secrets:
        assert secret not in server_logs


def test_validation_errors_do_not_echo_input(client):
    response = client.post("/api/contacts", json={"name": "Jane", "email": "<script>alert(1)</script>"})
    assert response.status_code == 422
    assert "<script>" not in response.text


@pytest.mark.parametrize("origin", ["http://[bad", "http://[::1", "http://127.0.0.1]:8000"])
def test_a_malformed_origin_is_refused_like_any_other_website(client, origin):
    response = client.get("/api/health", headers={"Origin": origin})
    assert response.status_code == 403
    assert response.json() == {"error": "Requests from other websites are not allowed"}
