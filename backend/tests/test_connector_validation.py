import pytest

from app.connectors.base import QueryRejectedError, ensure_limit, validate_read_only
from app.connectors.mysql import bind_params


def _escape(value):
    if isinstance(value, str):
        return "'" + value.replace("'", "''") + "'"
    return repr(value)


def test_accepts_plain_select() -> None:
    assert validate_read_only("SELECT * FROM orders") == "SELECT * FROM orders"


def test_accepts_cte_select() -> None:
    query = "WITH t AS (SELECT 1 AS n) SELECT n FROM t"
    assert validate_read_only(query) == query


def test_strips_comments_before_checking() -> None:
    query = "-- drop table users\nSELECT 1 /* delete me */ FROM dual"
    assert validate_read_only(query) == "SELECT 1   FROM dual"


def test_trailing_semicolon_is_removed() -> None:
    assert validate_read_only("SELECT 1;") == "SELECT 1"


@pytest.mark.parametrize(
    "query",
    [
        "INSERT INTO users VALUES (1)",
        "UPDATE users SET name = 'x'",
        "DELETE FROM users",
        "DROP TABLE users",
        "TRUNCATE TABLE users",
        "SET @x = 1",
        "USE other_db",
        "CALL some_proc()",
        "LOCK TABLES users READ",
        "",
        "   ",
    ],
)
def test_rejects_non_reads(query: str) -> None:
    with pytest.raises(QueryRejectedError):
        validate_read_only(query)


def test_rejects_write_hidden_in_comment_free_query() -> None:
    with pytest.raises(QueryRejectedError):
        validate_read_only("SELECT 1; DROP TABLE users")


def test_column_names_with_keyword_prefixes_are_safe() -> None:
    # \b boundaries must not fire inside identifiers like created_at.
    query = "SELECT created_at, deleted_flag FROM orders"
    assert validate_read_only(query) == query


def test_ensure_limit_appends_when_missing() -> None:
    assert ensure_limit("SELECT * FROM orders", 25) == (
        "SELECT * FROM orders LIMIT 25"
    )


def test_ensure_limit_respects_existing_limit() -> None:
    query = "SELECT * FROM orders LIMIT 10"
    assert ensure_limit(query, 25) == query


def test_ensure_limit_is_case_insensitive() -> None:
    query = "SELECT * FROM orders limit 5"
    assert ensure_limit(query, 25) == query


def test_bind_params_preserves_literal_percent() -> None:
    # DATE_FORMAT-style literal % must survive binding (regression: driver-side
    # `query % args` formatting used to raise ValueError on the '%Y-%m' token).
    sql = "SELECT DATE_FORMAT(d, '%Y-%m') AS m, COUNT(*) AS c FROM appointments WHERE status IN (%s) GROUP BY m LIMIT 100"
    bound = bind_params(sql, ("Completed",), _escape)
    assert "'%Y-%m'" in bound
    assert "status IN ('Completed')" in bound


def test_bind_params_escapes_values() -> None:
    sql = "SELECT 1 FROM t WHERE name = %s"
    assert bind_params(sql, ("O'Brien",), _escape) == (
        "SELECT 1 FROM t WHERE name = 'O''Brien'"
    )


def test_bind_params_raises_on_count_mismatch() -> None:
    with pytest.raises(ValueError):
        bind_params("SELECT 1 FROM t WHERE a = %s AND b = %s", ("only-one",), _escape)
