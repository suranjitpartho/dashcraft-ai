from app.connectors.base import BaseConnector
from app.connectors.mysql import MySQLConnector
from app.models.connection import Connection


def build_connector(connection: Connection, password: str) -> BaseConnector:
    """Instantiate the right driver for a stored connection."""
    if connection.db_type != "mysql":
        raise ValueError(f"Unsupported database type: {connection.db_type}")
    return MySQLConnector(
        host=connection.host,
        port=connection.port,
        user=connection.username,
        password=password,
        database=connection.database_name,
    )
