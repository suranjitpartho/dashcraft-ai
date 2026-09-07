def test_publish_then_public_read_and_unpublish(client) -> None:
    dashboard = client.post("/dashboards", json={"name": "Board"}).json()
    board_id = dashboard["id"]

    widget = {
        "id": "w-1",
        "type": "bar",
        "title": "Revenue",
        "sql": "SELECT month, revenue FROM sales",
        "layout": {"x": 0, "y": 0, "w": 6, "h": 4},
        "recharts_config": {
            "type": "bar",
            "xAxisKey": "month",
            "series": [{"dataKey": "revenue", "color": "#8884d8"}],
        },
        "data": [{"month": "Jan", "revenue": 100}],
    }
    client.put(f"/dashboards/{board_id}", json={"widgets": [widget], "connection_id": 3})

    published = client.post(f"/dashboards/{board_id}/publish")
    assert published.status_code == 200
    pub_body = published.json()
    assert pub_body["slug"]
    slug = pub_body["slug"]

    listed = client.get(f"/dashboards/{board_id}").json()
    assert listed["is_published"] is True
    assert listed["slug"] == slug

    public = client.get(f"/public/{slug}")
    assert public.status_code == 200
    body = public.json()
    assert body["name"] == "Board"
    assert body["connection_id"] == 3
    assert body["widgets"] == [widget]

    unpublished = client.post(f"/dashboards/{board_id}/unpublish")
    assert unpublished.status_code == 200
    assert unpublished.json()["is_published"] is False
    assert unpublished.json()["slug"] is None


def test_public_read_denied_when_unpublished_unknown(client) -> None:
    assert client.get("/public/does-not-exist").status_code == 404
    dashboard = client.post("/dashboards", json={"name": "Board"}).json()
    assert client.get(f"/public/{dashboard['id']}").status_code == 404


def test_publish_is_idempotent_and_stable_slug(client) -> None:
    dashboard = client.post("/dashboards", json={"name": "Board"}).json()
    board_id = dashboard["id"]

    first = client.post(f"/dashboards/{board_id}/publish").json()["slug"]
    second = client.post(f"/dashboards/{board_id}/publish").json()["slug"]
    assert first == second
    assert client.get(f"/public/{first}").status_code == 200
