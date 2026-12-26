"""R8, R9, S5 and S8: the API checks every body, whatever the form did."""

import pytest


def test_required_fields_get_a_message_each(client):
    response = client.post("/api/organizations", json={})
    assert response.status_code == 422
    assert response.json()["fields"] == {"name": "Required"}
    response = client.post("/api/activities", json={"type": "call", "contact_id": 1})
    assert response.json()["fields"]["description"] == "Required"


@pytest.mark.parametrize("name", ["", "   ", None])
def test_blank_name_is_refused(client, name):
    response = client.post("/api/contacts", json={"name": name})
    assert response.status_code == 422
    assert response.json() == {"error": "Check the highlighted fields", "fields": {"name": "Required"}}


def test_names_are_trimmed(api):
    assert api.org("  Northwind  ")["name"] == "Northwind"


def test_lengths(client):
    assert client.post("/api/organizations", json={"name": "a" * 200}).status_code == 201
    response = client.post("/api/organizations", json={"name": "a" * 201})
    assert response.status_code == 422
    assert response.json()["fields"]["name"] == "Use 200 characters or fewer"
    assert client.post("/api/organizations", json={"name": "N", "notes": "n" * 10_000}).status_code == 201
    assert client.post("/api/organizations", json={"name": "N", "notes": "n" * 10_001}).status_code == 422
    long_email = "a" * 310 + "@example.com"
    assert client.post("/api/contacts", json={"name": "J", "email": long_email}).status_code == 422


def test_unknown_fields_are_refused(client):
    response = client.post("/api/organizations", json={"name": "N", "owner": "me"})
    assert response.status_code == 422
    assert response.json()["fields"] == {"owner": "Unknown field"}


@pytest.mark.parametrize("email", ["jane", "jane@", "@example.com", "jane@example", "jane doe@example.com"])
def test_email_must_look_like_an_email(client, email):
    response = client.post("/api/contacts", json={"name": "Jane", "email": email})
    assert response.status_code == 422
    assert "email" in response.json()["fields"]


def test_blank_optional_fields_become_empty(api):
    contact = api.contact("Jane", email="  ", phone="")
    assert contact["email"] is None and contact["phone"] is None


def test_contact_status_values(client, api):
    assert api.contact("A")["status"] == "lead"
    assert client.post("/api/contacts", json={"name": "B", "status": "vip"}).status_code == 422
    assert client.get("/api/contacts?status=vip").status_code == 422


# ---------- S5: websites ----------


@pytest.mark.parametrize(
    "website",
    [
        "javascript:alert(1)",
        "JavaScript:alert(1)",
        "data:text/html,hi",
        "ftp://acme.example",
        "acme.example",
        "https://",
    ],
)
def test_unsafe_or_bare_websites_are_refused(client, website):
    response = client.post("/api/organizations", json={"name": "Acme", "website": website})
    assert response.status_code == 422
    assert response.json()["fields"] == {"website": "Website must start with http:// or https://"}


@pytest.mark.parametrize("website", ["http://acme.example", "https://acme.example/about", "HTTPS://ACME.EXAMPLE"])
def test_http_and_https_websites_are_saved(api, website):
    assert api.org("Acme", website=website)["website"] == website


def test_website_rule_applies_on_update_too(client, api):
    org = api.org("Acme")
    response = client.put(f"/api/organizations/{org['id']}", json={"name": "Acme", "website": "javascript:x"})
    assert response.status_code == 422


# ---------- deals: R9 and ranges ----------


def test_deal_needs_an_organization_or_a_main_contact(client):
    response = client.post("/api/deals", json={"name": "Rollout"})
    assert response.status_code == 422
    assert response.json()["fields"] == {
        "organization_id": "Choose an organization or a main contact",
        "main_contact_id": "Choose an organization or a main contact",
    }


def test_deal_with_only_a_contact_or_only_an_organization(api):
    contact = api.contact()
    assert api.deal("A", main_contact_id=contact["id"])["organization_id"] is None
    org = api.org()
    assert api.deal("B", organization_id=org["id"])["main_contact_id"] is None


@pytest.mark.parametrize(
    "field,value",
    [
        ("value_cents", -1),
        ("value_cents", 100_000_000_000_000),
        ("value_cents", "lots"),
        ("probability", -1),
        ("probability", 101),
        ("stage", "closed"),
        ("close_date", "2026-02-30"),
        ("close_date", "soon"),
    ],
)
def test_deal_ranges(client, api, field, value):
    org = api.org()
    response = client.post("/api/deals", json={"name": "D", "organization_id": org["id"], field: value})
    assert response.status_code == 422
    assert field in response.json()["fields"]


def test_deal_value_at_the_top_of_the_range(api):
    org = api.org()
    deal = api.deal("Big", organization_id=org["id"], value_cents=99_999_999_999_999)
    assert deal["value_cents"] == 99_999_999_999_999


def test_links_to_missing_or_deleted_records_are_refused(client, api):
    org = api.org()
    api.delete(f"/api/organizations/{org['id']}")
    for oid in (org["id"], 9999):
        response = client.post("/api/deals", json={"name": "D", "organization_id": oid})
        assert response.status_code == 422
        assert response.json()["fields"] == {"organization_id": "This record no longer exists"}
        assert client.post("/api/contacts", json={"name": "J", "organization_id": oid}).status_code == 422


# ---------- activities ----------


def test_activity_needs_exactly_one_link(client, api):
    contact = api.contact()
    deal = api.deal()
    for body in ({}, {"contact_id": contact["id"], "deal_id": deal["id"]}):
        response = client.post("/api/activities", json={"type": "note", "description": "x", **body})
        assert response.status_code == 422
        assert response.json()["fields"] == {"contact_id": "Choose a contact or a deal"}


def test_activity_type_and_dates(client, api):
    contact = api.contact()
    base = {"description": "x", "contact_id": contact["id"]}
    assert client.post("/api/activities", json={**base, "type": "meeting"}).status_code == 422
    assert client.post("/api/activities", json={**base, "type": "call", "happened_at": "yesterday"}).status_code == 422
    assert (
        client.post("/api/activities", json={**base, "type": "call", "follow_up_date": "2026-13-01"}).status_code == 422
    )


def test_ids_in_the_path_must_be_numbers(client):
    assert client.get("/api/deals/abc").status_code == 422


# ---------- Malformed input is the sender's mistake: a 4xx, never a 500 ----------

HUGE_ID = 10**20  # too big for a SQLite integer


@pytest.mark.parametrize("kind", ["organizations", "contacts", "deals"])
def test_a_huge_id_in_the_address_is_not_found(client, kind):
    for path in ("", "/delete-check", "/timeline"):
        assert client.get(f"/api/{kind}/{HUGE_ID}{path}").status_code == 404
    assert client.delete(f"/api/{kind}/{HUGE_ID}").status_code == 404


def test_a_huge_id_is_not_found_on_the_other_routes(client):
    assert client.get(f"/api/deals/{HUGE_ID}/history").status_code == 404
    assert client.post(f"/api/deals/{HUGE_ID}/move", json={"stage": "won"}).status_code == 404
    assert client.get(f"/api/activities/{HUGE_ID}").status_code == 404
    assert client.post(f"/api/activities/{HUGE_ID}/done").status_code == 404


def test_a_huge_linked_id_is_refused_next_to_its_field(client):
    response = client.post("/api/deals", json={"name": "D", "organization_id": HUGE_ID})
    assert response.status_code == 422
    assert list(response.json()["fields"]) == ["organization_id"]
    response = client.post("/api/activities", json={"type": "note", "description": "N", "contact_id": HUGE_ID})
    assert response.status_code == 422
    assert list(response.json()["fields"]) == ["contact_id"]


@pytest.mark.parametrize("path", ["organizations/duplicates?name=N", "contacts/duplicates?email=a@b.co"])
def test_a_huge_exclude_id_is_refused(client, path):
    assert client.get(f"/api/{path}&exclude_id={HUGE_ID}").status_code == 422


@pytest.mark.parametrize("moment", ["0001-01-01T00:00:00+14:00", "9999-12-31T23:59:59-14:00"])
def test_a_time_that_cannot_be_made_local_is_refused(client, api, moment):
    contact = api.contact()
    body = {"type": "note", "description": "N", "contact_id": contact["id"], "happened_at": moment}
    response = client.post("/api/activities", json=body)
    assert response.status_code == 422
    assert list(response.json()["fields"]) == ["happened_at"]
