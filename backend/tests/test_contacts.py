"""Contacts: CRUD, status filter (R25) and duplicate warnings (R10)."""


def test_crud(client, api):
    org = api.org("Northwind")
    contact = api.contact(
        "Jane Doe",
        organization_id=org["id"],
        email="jane@northwind.example",
        phone="555 0100",
        job_title="Buyer",
        status="qualified",
    )
    assert contact["organization_name"] == "Northwind"
    assert contact["status"] == "qualified"

    updated = api.put(f"/api/contacts/{contact['id']}", {"name": "Jane Smith", "status": "customer"})
    assert updated["organization_id"] is None and updated["email"] is None
    assert api.get(f"/api/contacts/{contact['id']}")["name"] == "Jane Smith"

    api.delete(f"/api/contacts/{contact['id']}")
    assert api.get("/api/contacts") == []
    assert client.get(f"/api/contacts/{contact['id']}").status_code == 404


def test_status_filter(api):
    api.contact("A", status="lead")
    api.contact("B", status="qualified")
    api.contact("C", status="customer")
    api.contact("D", status="lead")
    assert [c["name"] for c in api.get("/api/contacts?status=lead")] == ["A", "D"]
    assert [c["name"] for c in api.get("/api/contacts?status=qualified")] == ["B"]
    assert [c["name"] for c in api.get("/api/contacts?status=customer")] == ["C"]
    assert len(api.get("/api/contacts")) == 4


def test_page_shows_organization_and_deals_as_main_contact(api):
    org = api.org("Northwind")
    jane = api.contact("Jane", organization_id=org["id"])
    api.deal("Renewal", main_contact_id=jane["id"])
    api.deal("Other", organization_id=org["id"])
    page = api.get(f"/api/contacts/{jane['id']}")
    assert page["organization_name"] == "Northwind"
    assert [d["name"] for d in page["deals"]] == ["Renewal"]


def test_duplicates_ignore_case_spaces_self_and_deleted(api):
    jane = api.contact("Jane", email="jane@northwind.example")
    hits = api.get("/api/contacts/duplicates?email=%20JANE@Northwind.example%20")
    assert hits == [{"id": jane["id"], "name": "Jane", "email": "jane@northwind.example"}]
    assert api.get(f"/api/contacts/duplicates?email=jane@northwind.example&exclude_id={jane['id']}") == []
    api.delete(f"/api/contacts/{jane['id']}")
    assert api.get("/api/contacts/duplicates?email=jane@northwind.example") == []


def test_a_duplicate_email_can_still_be_saved(api):
    api.contact("Jane", email="jane@northwind.example")
    api.contact("Janet", email="Jane@Northwind.example")
    assert len(api.get("/api/contacts/duplicates?email=jane@northwind.example")) == 2


def test_organization_name_disappears_when_organization_is_deleted(api):
    org = api.org("Northwind")
    jane = api.contact("Jane", organization_id=org["id"])
    api.delete(f"/api/organizations/{org['id']}")
    assert api.get(f"/api/contacts/{jane['id']}")["organization_id"] is None


def test_duplicate_emails_match_accented_capitals(api):
    api.contact("No email")
    elodie = api.contact("Élodie", email="Élodie@x.example")
    for typed in ("Élodie@x.example", "élodie@X.example"):
        assert [c["id"] for c in api.get(f"/api/contacts/duplicates?email={typed}")] == [elodie["id"]]
