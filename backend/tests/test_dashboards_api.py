from app.api.routes.agent import DEFAULT_DASHBOARD_ID


def test_get_default_dashboard_creates_empty(client) -> None:
    response = client.get(f"/dashboards/{DEFAULT_DASHBOARD_ID}")
    assert response.status_code == 200
    body = response.json()
    assert body["id"] == DEFAULT_DASHBOARD_ID
    assert body["widgets"] == []


def test_update_and_reload_dashboard_widgets(client) -> None:
    widget = {
        "id": "w-1",
        "type": "bar",
        "title": "Monthly Revenue",
        "sql": "SELECT month, revenue FROM sales",
        "layout": {"x": 0, "y": 0, "w": 6, "h": 4},
        "recharts_config": {
            "type": "bar",
            "xAxisKey": "month",
            "series": [{"dataKey": "revenue", "color": "#8884d8"}],
        },
    }
    response = client.put(
        f"/dashboards/{DEFAULT_DASHBOARD_ID}", json={"widgets": [widget]}
    )
    assert response.status_code == 200
    assert response.json()["widgets"] == [widget]

    reloaded = client.get(f"/dashboards/{DEFAULT_DASHBOARD_ID}")
    assert reloaded.status_code == 200
    assert reloaded.json()["widgets"] == [widget]


def test_list_and_create_and_delete_dashboards(client) -> None:
    empty = client.get("/dashboards")
    assert empty.status_code == 200
    assert empty.json() == []

    created = client.post("/dashboards", json={"name": "Board A"})
    assert created.status_code == 200
    body = created.json()
    assert body["name"] == "Board A"
    assert body["widgets"] == []
    assert body["connection_id"] is None
    assert "updated_at" in body
    board_id = body["id"]

    with_conn = client.post("/dashboards", json={"name": "Board B", "connection_id": 7})
    assert with_conn.status_code == 200
    assert with_conn.json()["connection_id"] == 7
    other_id = with_conn.json()["id"]

    listed = client.get("/dashboards")
    assert listed.status_code == 200
    names = {d["name"] for d in listed.json()}
    assert names == {"Board A", "Board B"}

    deleted = client.delete(f"/dashboards/{other_id}")
    assert deleted.status_code == 200

    listed_after = client.get("/dashboards").json()
    assert [d["name"] for d in listed_after] == ["Board A"]

    assert client.delete("/dashboards/999").status_code == 404
    assert board_id in {d["id"] for d in listed_after}


def test_partial_theme_update_preserves_connection_and_widgets(client) -> None:
    created = client.post("/dashboards", json={"name": "Board"}).json()
    board_id = created["id"]

    widget = {
        "id": "w-1",
        "type": "table",
        "title": "Sales",
        "sql": "SELECT 1",
        "layout": {"x": 0, "y": 0, "w": 6, "h": 4},
        "recharts_config": {"type": "table"},
    }
    client.put(f"/dashboards/{board_id}", json={"widgets": [widget], "connection_id": 9})

    theme_only = client.put(f"/dashboards/{board_id}", json={"theme": "rose"})
    assert theme_only.status_code == 200
    assert theme_only.json()["theme"] == "rose"
    assert theme_only.json()["widgets"] == [widget]
    assert theme_only.json()["connection_id"] == 9


def test_missing_dashboard_404(client) -> None:
    response = client.get("/dashboards/999")
    assert response.status_code == 404


def test_partial_update_does_not_wipe_widgets(client) -> None:
    widget = {"id": "w-1", "type": "table", "title": "Sales", "sql": "SELECT 1", "layout": {"x": 0, "y": 0, "w": 6, "h": 4}, "recharts_config": {"type": "table"}}
    put = client.put(f"/dashboards/{DEFAULT_DASHBOARD_ID}", json={"widgets": [widget]})
    assert put.status_code == 200
    assert put.json()["widgets"] == [widget]

    theme_only = client.put(
        f"/dashboards/{DEFAULT_DASHBOARD_ID}", json={"theme": "rose"}
    )
    assert theme_only.status_code == 200
    assert theme_only.json()["theme"] == "rose"

    reloaded = client.get(f"/dashboards/{DEFAULT_DASHBOARD_ID}")
    assert reloaded.status_code == 200
    assert reloaded.json()["widgets"] == [widget]


def test_filters_persist_and_reload(client) -> None:
    board = client.post("/dashboards", json={"name": "Filtered"}).json()
    board_id = board["id"]
    assert board["filters"] == []

    filters = [
        {
            "id": "f-1",
            "column": "sales.region",
            "label": "Region",
            "type": "multi",
            "values": ["US"],
        }
    ]
    put = client.put(f"/dashboards/{board_id}", json={"filters": filters})
    assert put.status_code == 200
    assert put.json()["filters"] == filters

    reloaded = client.get(f"/dashboards/{board_id}")
    assert reloaded.status_code == 200
    assert reloaded.json()["filters"] == filters


def test_partial_theme_update_preserves_filters(client) -> None:
    board = client.post("/dashboards", json={"name": "Preserve"}).json()
    board_id = board["id"]
    filters = [{"id": "f-1", "column": "sales.region", "label": "Region", "type": "multi", "values": []}]
    client.put(f"/dashboards/{board_id}", json={"filters": filters})
    theme_only = client.put(f"/dashboards/{board_id}", json={"theme": "rose"})
    assert theme_only.status_code == 200
    assert theme_only.json()["filters"] == filters
