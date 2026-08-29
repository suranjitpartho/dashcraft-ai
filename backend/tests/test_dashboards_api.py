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
