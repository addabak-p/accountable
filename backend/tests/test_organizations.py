"""Organizations: CRUD and duplicate warnings (R10, concern 6)."""


def test_crud(client, api):
    org = api.org("Northwind", website="https://northwind.example", industry="Retail", notes="Met at the fair")
    assert org["name"] == "Northwind" and org["industry"] == "Retail"
    assert "deleted_at" not in org
    listed = api.get("/api/organizations")
    assert [o["name"] for o in listed] == ["Northwind"]
    assert listed[0]["contact_count"] == 0 and listed[0]["open_deal_count"] == 0

    updated = api.put(f"/api/organizations/{org['id']}", {"name": "Northwind Traders", "industry": "Wholesale"})
    assert updated["name"] == "Northwind Traders"
    assert updated["website"] is None  # PUT replaces the record
    assert api.get(f"/api/organizations/{org['id']}")["industry"] == "Wholesale"

    api.delete(f"/api/organizations/{org['id']}")
    assert api.get("/api/organizations") == []
    assert client.get(f"/api/organizations/{org['id']}").status_code == 404
    assert client.put(f"/api/organizations/{org['id']}", json={"name": "X"}).status_code == 404
    assert client.delete(f"/api/organizations/{org['id']}").status_code == 404


def test_missing_record_is_404_with_the_error_shape(client):
    response = client.get("/api/organizations/999")
    assert response.status_code == 404
    assert response.json() == {"error": "This record no longer exists"}


def test_counts_in_the_list(api):
    org = api.org("Northwind")
    api.contact("Jane", organization_id=org["id"])
    api.contact("Ali", organization_id=org["id"])
    api.deal("Open", organization_id=org["id"])
    api.deal("Won", organization_id=org["id"], stage="won")
    gone = api.contact("Gone", organization_id=org["id"])
    api.delete(f"/api/contacts/{gone['id']}")
    row = next(o for o in api.get("/api/organizations") if o["name"] == "Northwind")
    assert row["contact_count"] == 2
    assert row["open_deal_count"] == 1


def test_page_includes_contacts_and_deals(api):
    org = api.org("Northwind")
    api.contact("Jane", organization_id=org["id"])
    api.deal("Renewal", organization_id=org["id"], value_cents=150000)
    page = api.get(f"/api/organizations/{org['id']}")
    assert [c["name"] for c in page["contacts"]] == ["Jane"]
    assert [(d["name"], d["stage"], d["value_cents"]) for d in page["deals"]] == [("Renewal", "new", 150000)]


def test_duplicates_ignore_case_and_spaces(api):
    org = api.org("Northwind")
    assert api.get("/api/organizations/duplicates?name=%20NORTHWIND%20") == [{"id": org["id"], "name": "Northwind"}]
    assert api.get("/api/organizations/duplicates?name=Northwinds") == []
    assert api.get("/api/organizations/duplicates?name=") == []


def test_duplicates_ignore_the_record_itself_and_deleted_ones(api):
    org = api.org("Northwind")
    assert api.get(f"/api/organizations/duplicates?name=Northwind&exclude_id={org['id']}") == []
    api.delete(f"/api/organizations/{org['id']}")
    assert api.get("/api/organizations/duplicates?name=Northwind") == []


def test_a_duplicate_can_still_be_saved(api):
    api.org("Northwind")
    api.org("northwind")
    assert len(api.get("/api/organizations/duplicates?name=Northwind")) == 2


def test_duplicates_match_accented_capitals(api):
    org = api.org("Ünal Foods")
    for typed in ("Ünal Foods", "ünal foods", "ÜNAL FOODS"):
        assert api.get(f"/api/organizations/duplicates?name={typed}") == [{"id": org["id"], "name": "Ünal Foods"}]
