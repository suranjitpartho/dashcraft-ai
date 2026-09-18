from typing import Any, Callable

import aiomysql

from app.connectors.base import BaseConnector, ensure_limit, validate_read_only


def bind_params(sql: str, params: tuple | list, escape: Callable[[Any], str]) -> str:
    """Splice escaped param literals into ``%s`` placeholders.

    Unlike driver-side ``query % args`` formatting, this never re-formats the
    whole SQL string, so literal ``%`` tokens in the query (e.g.
    ``DATE_FORMAT(d, '%Y-%m')``) survive untouched. Values are escaped by the
    provided ``escape`` callable (connection-aware, injection safe).
    """
    parts = sql.split("%s")
    if len(parts) - 1 != len(params):
        raise ValueError(
            f"Parameter count mismatch: {len(parts) - 1} placeholders "
            f"vs {len(params)} params"
        )
    out = parts[0]
    for param, rest in zip(params, parts[1:]):
        out += escape(param) + rest
    return out


class MySQLConnector(BaseConnector):
    """Async MySQL connector restricted to read-only queries."""

    def __init__(
        self,
        host: str,
        port: int,
        user: str,
        password: str,
        database: str,
    ) -> None:
        self._params = {
            "host": host,
            "port": port,
            "user": user,
            "password": password,
            "db": database,
        }
        self._conn: aiomysql.Connection | None = None

    async def connect(self) -> None:
        if self._conn is not None:
            return
        self._conn = await aiomysql.connect(**self._params)

    async def close(self) -> None:
        if self._conn is not None:
            self._conn.close()
            await self._conn.ensure_closed()
            self._conn = None

    async def execute_query(
        self, query: str, limit: int = 100, params: tuple | list = ()
    ) -> list[dict[str, Any]]:
        if self._conn is None:
            raise RuntimeError("Connector is not connected. Call connect().")
        sql = ensure_limit(validate_read_only(query), limit)
        async with self._conn.cursor(aiomysql.DictCursor) as cursor:
            if params:
                sql = bind_params(sql, params, self._conn.escape)
            await cursor.execute(sql)
            rows = await cursor.fetchall()
        return [dict(row) for row in rows]
