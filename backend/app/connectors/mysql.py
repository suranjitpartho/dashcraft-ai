from typing import Any

import aiomysql

from app.connectors.base import BaseConnector, ensure_limit, validate_read_only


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
        self, query: str, limit: int = 100
    ) -> list[dict[str, Any]]:
        if self._conn is None:
            raise RuntimeError("Connector is not connected. Call connect().")
        safe_query = ensure_limit(validate_read_only(query), limit)
        async with self._conn.cursor(aiomysql.DictCursor) as cursor:
            await cursor.execute(safe_query)
            rows = await cursor.fetchall()
        return [dict(row) for row in rows]
