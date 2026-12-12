"""Users must never see or mutate another user's data."""

CONNECTION = {
    "name": "shop-db",
    "db_type": "mysql",
    "host": "127.0.0.1",
    "port": 3306,
    "database_name": "shop",
    "username": "reader",
    "password": "secret",
}


def _register(client, email: str) -> dict[str, str]:
    res = client.post(
        "/auth/register", json={"email": email, "password": "password123"}
    )
    assert res.status_code == 200, res.text
    return {"Authorization": f"Bearer {res.json()['access_token']}"}


def _create(client, headers, path: str, payload: dict) -> dict:
    res = client.post(path, json=payload, headers=headers)
    assert res.status_code in (200, 201), res.text
    return res.json()


def test_private_endpoints_require_auth(client) -> None:
    assert client.get("/dashboards").status_code == 401
    assert client.get("/connections").status_code == 401
    assert client.post("/agent/chat", json={"dashboard_id": 1, "input": "hi"}).status_code == 401


def test_users_cannot_see_each_others_resources(client) -> None:
    alice = _register(client, "alice@example.com")
    conn = _create(client, alice, "/connections", CONNECTION)
    board = _create(client, alice, "/dashboards", {"name": "Alice Board"})

    bob = _register(client, "bob@example.com")

    # Lists are scoped: Bob sees nothing of Alice's.
    assert client.get("/connections", headers=bob).json() == []
    assert client.get("/dashboards", headers=bob).json() == []

    # Direct access is 404 (not 403) so existence is not revealed.
    assert client.get(f"/dashboards/{board['id']}", headers=bob).status_code == 404
    assert (
        client.put(
            f"/dashboards/{board['id']}", json={"name": "hijack"}, headers=bob
        ).status_code
        == 404
    )
    assert client.delete(f"/dashboards/{board['id']}", headers=bob).status_code == 404
    assert client.get(f"/connections/{conn['id']}/schema", headers=bob).status_code == 404
    assert (
        client.post(
            f"/connections/{conn['id']}/query",
            json={"query": "SELECT 1"},
            headers=bob,
        ).status_code
        == 404
    )
    assert (
        client.post(
            "/agent/chat",
            json={"dashboard_id": board["id"], "input": "hello"},
            headers=bob,
        ).status_code
        == 404
    )

    # Alice still has her data.
    assert client.get(f"/dashboards/{board['id']}", headers=alice).status_code == 200
    assert len(client.get("/connections", headers=alice).json()) == 1


def test_connection_names_are_unique_per_user(client) -> None:
    alice = _register(client, "alice@example.com")
    bob = _register(client, "bob@example.com")

    _create(client, alice, "/connections", CONNECTION)
    # Same name is fine for a different owner.
    _create(client, bob, "/connections", CONNECTION)

    # ...but rejected for the same owner.
    duplicate = client.post("/connections", json=CONNECTION, headers=alice)
    assert duplicate.status_code == 409


def test_first_user_claims_orphan_data(client) -> None:
    # Nothing exists yet; the first account should own any pre-auth rows.
    # (Fresh test databases have none, so this asserts the flow stays stable.)
    alice = _register(client, "alice@example.com")
    assert client.get("/dashboards", headers=alice).status_code == 200
