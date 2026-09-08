"""Unit tests for dashboard filter injection into widget SQL."""

from app.connectors.query_inject import FilterCondition, build_filtered_query


def F(column, op="in", values=None):
    return FilterCondition(column=column, op=op, values=values or [])


def test_no_filters_returns_query_untouched():
    sql = (
        "SELECT month, COUNT(*) AS c FROM appointments "
        "GROUP BY month LIMIT 100"
    )
    out, params = build_filtered_query(sql, [])
    assert out == sql.rstrip(";")
    assert params == []


def test_empty_values_are_skipped():
    sql = "SELECT COUNT(*) AS n FROM appointments"
    out, params = build_filtered_query(sql, [F("appointments.status")])
    assert out == sql.rstrip(";")
    assert params == []


def test_inject_where_before_group_by():
    sql = (
        "SELECT DATE_FORMAT(appointment_date, '%Y') AS year, "
        "COUNT(*) AS c FROM appointments GROUP BY year ORDER BY year"
    )
    out, params = build_filtered_query(sql, [F("appointments.status", values=["Cancelled"])])
    assert "appointments.status IN (%s)" in out
    assert out.index("WHERE") < out.index("GROUP BY")
    assert params == ["Cancelled"]


def test_inject_into_existing_where():
    sql = (
        "SELECT YEAR(appointment_date) AS y, COUNT(*) AS c "
        "FROM appointments WHERE appt_type = 'followup' "
        "GROUP BY y LIMIT 50"
    )
    out, params = build_filtered_query(
        sql, [F("appointments.status", values=["Done", "Cancelled"])]
    )
    assert "appt_type = 'followup'" in out
    assert "appointments.status IN (%s, %s)" in out
    assert out.rstrip().endswith("LIMIT 50")
    assert params == ["Done", "Cancelled"]


def test_inject_into_stat_query_no_group_by():
    sql = "SELECT COUNT(*) AS total FROM appointments"
    out, params = build_filtered_query(sql, [F("appointments.status", values=["Cancelled"])])
    assert out == (
        "SELECT COUNT(*) AS total FROM appointments WHERE (appointments.status IN (%s))"
    )
    assert params == ["Cancelled"]


def test_respects_alias_from_join():
    sql = (
        "SELECT DATE_FORMAT(a.appointment_date, '%Y') AS y, COUNT(*) AS c "
        "FROM appointments AS a JOIN patients AS p ON p.id = a.patient_id "
        "GROUP BY y"
    )
    out, params = build_filtered_query(sql, [F("appointments.status", values=["Cancelled"])])
    assert "a.status IN (%s)" in out
    assert "appointments.status IN" not in out
    assert params == ["Cancelled"]


def test_table_not_referenced_is_skipped():
    sql = "SELECT gender, COUNT(*) AS c FROM patients GROUP BY gender"
    out, params = build_filtered_query(sql, [F("appointments.status", values=["Cancelled"])])
    assert out == sql.rstrip(";")
    assert params == []


def test_range_uses_between_bound_params():
    sql = (
        "SELECT WEEK(appointment_date) AS w, COUNT(*) AS c "
        "FROM appointments GROUP BY w"
    )
    out, params = build_filtered_query(
        sql, [F("appointments.appointment_date", "date", ["2024-01-01", "2024-12-31"])]
    )
    assert "appointments.appointment_date >= %s" in out
    assert "appointments.appointment_date <= %s" in out
    assert params == ["2024-01-01", "2024-12-31"]


def test_injects_into_nested_subquery_scope():
    """A binned histogram over `patients` must filter inside the subquery."""
    sql = (
        "SELECT CONCAT(bin_start, '-', bin_start + 19) AS bin_range, "
        "COUNT(*) AS patient_count "
        "FROM (SELECT FLOOR(risk_profile / 20) * 20 AS bin_start "
        "FROM patients) AS t GROUP BY bin_start ORDER BY bin_start LIMIT 100"
    )
    out, params = build_filtered_query(
        sql, [F("patients.risk_profile", values=["0", "20"])]
    )
    assert "risk_profile IN (%s, %s)" in out
    # predicate must live inside the derived table, before its closing paren
    closing = out.index(") AS t")
    pred_pos = out.index("risk_profile IN")
    assert pred_pos < closing
    assert out.rstrip().endswith("LIMIT 100")
    assert params == ["0", "20"]


def test_no_outer_table_reference_still_filters_nested():
    """A chart that only touches `patients` inside a subquery still filters."""
    sql = (
        "SELECT COUNT(*) AS total FROM "
        "(SELECT * FROM patients WHERE active = 1) AS p"
    )
    out, params = build_filtered_query(
        sql, [F("patients.status", values=["Active"])]
    )
    assert "status IN (%s)" in out
    assert params == ["Active"]