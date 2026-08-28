from sqlalchemy.engine import URL
from sqlmodel import Session, create_engine

from app.core.config import get_settings

_settings = get_settings()

engine = create_engine(
    URL.create(
        "postgresql+psycopg",
        username=_settings.DB_USER,
        password=_settings.DB_PASSWORD,
        host=_settings.DB_HOST,
        port=_settings.DB_PORT,
        database=_settings.DB_NAME,
    ),
    echo=False,
)


def get_session():
    with Session(engine) as session:
        yield session
