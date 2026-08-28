"""Live end-to-end check of the full agent against a real MySQL container.

Requires:
  - dashcraft-mysql-e2e container running with a seeded 'shop' DB
  - GROQ_API_KEY in backend/.env

Run from backend/:
  .venv/bin/python scripts/e2e_agent_check.py
"""

import asyncio

from app.agents.client import run_agent
from app.connectors.mysql import MySQLConnector
from app.models.connection import Connection


def build_connector(connection: Connection, password: str) -> MySQLConnector:
    return MySQLConnector(
        host="127.0.0.1",
        port=3307,
        user="reader",
        password="readerpass",
        database="shop",
    )


async def main() -> None:
    import app.agents.client as client_module

    client_module.build_connector = build_connector

    connection = Connection(
        name="e2e",
        db_type="mysql",
        host="127.0.0.1",
        port=3307,
        database_name="shop",
        username="reader",
        encrypted_password="unused",
    )

    result = await client_module.run_agent(
        connection=connection,
        password="",
        user_input="Total revenue per month as a bar chart",
        data_dictionary="amount is revenue in USD; month is the sale month",
    )
    print("intent:", result["intent"])
    print("reply:", result["reply"])
    if result["widget"]:
        print("widget spec:", result["widget"]["recharts_config"])
    print("E2E OK")


if __name__ == "__main__":
    asyncio.run(main())
