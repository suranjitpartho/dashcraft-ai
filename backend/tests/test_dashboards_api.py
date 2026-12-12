from app.api.routes.agent import DEFAULT_DASHBOARD_ID


def test_get_default_dashboard_creates_empty(authed_client) -> None:
    response = authed_client.get(f"/dashboards/{DEFAULT_DASHBOARD_ID}")
    assert response.status_code == 200
    body = response.json()
    assert body["id"] == DEFAULT_DASHBOARD_ID
    assert body["widgets"] == []


def test_update_and_reload_dashboard_widgets(authed_client) -> None:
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
    response = authed_client.put(
        f"/dashboards/{DEFAULT_DASHBOARD_ID}", json={"widgets": [widget]}
    )
    assert response.status_code == 200
    assert response.json()["widgets"] == [widget]

    reloaded = authed_client.get(f"/dashboards/{DEFAULT_DASHBOARD_ID}")
    assert reloaded.status_code == 200
    assert reloaded.json()["widgets"] == [widget]


def test_list_and_create_and_delete_dashboards(authed_client) -> None:
    empty = authed_client.get("/dashboards")
    assert empty.status_code == 200
    assert empty.json() == []

    created = authed_client.post("/dashboards", json={"name": "Board A"})
    assert created.status_code == 200
    body = created.json()
    assert body["name"] == "Board A"
    assert body["widgets"] == []
    assert body["connection_id"] is None
    assert "updated_at" in body
    board_id = body["id"]

    with_conn = authed_client.post("/dashboards", json={"name": "Board B", "connection_id": 7})
    assert with_conn.status_code == 200
    assert with_conn.json()["connection_id"] == 7
    other_id = with_conn.json()["id"]

    listed = authed_client.get("/dashboards")
    assert listed.status_code == 200
    names = {d["name"] for d in listed.json()}
    assert names == {"Board A", "Board B"}

    deleted = authed_client.delete(f"/dashboards/{other_id}")
    assert deleted.status_code == 200

    listed_after = authed_client.get("/dashboards").json()
    assert [d["name"] for d in listed_after] == ["Board A"]

    assert authed_client.delete("/dashboards/999").status_code == 404
    assert board_id in {d["id"] for d in listed_after}


def test_partial_theme_update_preserves_connection_and_widgets(authed_client) -> None:
    created = authed_client.post("/dashboards", json={"name": "Board"}).json()
    board_id = created["id"]

    widget = {
        "id": "w-1",
        "type": "table",
        "title": "Sales",
        "sql": "SELECT 1",
        "layout": {"x": 0, "y": 0, "w": 6, "h": 4},
        "recharts_config": {"type": "table"},
    }
    authed_client.put(f"/dashboards/{board_id}", json={"widgets": [widget], "connection_id": 9})

    theme_only = authed_client.put(f"/dashboards/{board_id}", json={"theme": "rose"})
    assert theme_only.status_code == 200
    assert theme_only.json()["theme"] == "rose"
    assert theme_only.json()["widgets"] == [widget]
    assert theme_only.json()["connection_id"] == 9


def test_missing_dashboard_404(authed_client) -> None:
    response = authed_client.get("/dashboards/999")
    assert response.status_code == 404


def test_partial_update_does_not_wipe_widgets(authed_client) -> None:
    widget = {"id": "w-1", "type": "table", "title": "Sales", "sql": "SELECT 1", "layout": {"x": 0, "y": 0, "w": 6, "h": 4}, "recharts_config": {"type": "table"}}
    put = authed_client.put(f"/dashboards/{DEFAULT_DASHBOARD_ID}", json={"widgets": [widget]})
    assert put.status_code == 200
    assert put.json()["widgets"] == [widget]

    theme_only = authed_client.put(
        f"/dashboards/{DEFAULT_DASHBOARD_ID}", json={"theme": "rose"}
    )
    assert theme_only.status_code == 200
    assert theme_only.json()["theme"] == "rose"

    reloaded = authed_client.get(f"/dashboards/{DEFAULT_DASHBOARD_ID}")
    assert reloaded.status_code == 200
    assert reloaded.json()["widgets"] == [widget]


def test_filters_persist_and_reload(authed_client) -> None:
    board = authed_client.post("/dashboards", json={"name": "Filtered"}).json()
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
    put = authed_client.put(f"/dashboards/{board_id}", json={"filters": filters})
    assert put.status_code == 200
    assert put.json()["filters"] == filters

    reloaded = authed_client.get(f"/dashboards/{board_id}")
    assert reloaded.status_code == 200
    assert reloaded.json()["filters"] == filters


def test_partial_theme_update_preserves_filters(authed_client) -> None:
    board = authed_client.post("/dashboards", json={"name": "Preserve"}).json()
    board_id = board["id"]
    filters = [{"id": "f-1", "column": "sales.region", "label": "Region", "type": "multi", "values": []}]
    authed_client.put(f"/dashboards/{board_id}", json={"filters": filters})
    theme_only = authed_client.put(f"/dashboards/{board_id}", json={"theme": "rose"})
    assert theme_only.status_code == 200
    assert theme_only.json()["filters"] == filters
