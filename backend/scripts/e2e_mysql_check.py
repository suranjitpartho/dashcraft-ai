"""Manual end-to-end check against a real MySQL container.

Run with the backend venv while dashcraft-mysql-e2e is up:
    .venv/bin/python scripts/e2e_mysql_check.py
"""

import asyncio

from app.connectors.base import QueryRejectedError
from app.connectors.mysql import MySQLConnector


async def main() -> None:
    connector = MySQLConnector(
        host="127.0.0.1",
        port=3307,
        user="reader",
        password="readerpass",
        database="shop",
    )

    async with connector:
        rows = await connector.execute_query(
            "SELECT month, SUM(amount) AS revenue FROM sales GROUP BY month"
        )
        print("aggregate:", rows)
        assert len(rows) == 3, rows
        assert rows[0]["revenue"] == 100.5, rows[0]

        limited = await connector.execute_query("SELECT * FROM sales", limit=2)
        print("limit-2 rows:", len(limited))
        assert len(limited) == 2

        try:
            await connector.execute_query("DELETE FROM sales")
        except QueryRejectedError as exc:
            print("write rejected as expected:", exc)
        else:
            raise AssertionError("DELETE was not rejected")

        remaining = await connector.execute_query("SELECT COUNT(*) AS n FROM sales")
        assert remaining[0]["n"] == 3, "data was mutated!"
        print("data intact after rejected write")

    print("E2E OK")


if __name__ == "__main__":
    asyncio.run(main())
