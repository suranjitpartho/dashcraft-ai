from sqlmodel import Session, create_engine

from app.core.config import get_settings

engine = create_engine(get_settings().DATABASE_URL, echo=False)


def get_session():
    with Session(engine) as session:
        yield session
