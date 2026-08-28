import os

# A deterministic valid Fernet key so security code works in every test.
os.environ.setdefault(
    "ENCRYPTION_KEY", "MDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDA="
)

import pytest
import app.main as main_module
from fastapi.testclient import TestClient
from sqlalchemy.pool import StaticPool
from sqlmodel import Session, SQLModel, create_engine

from app.core.db import get_session


@pytest.fixture(name="client")
def client_fixture(monkeypatch: pytest.MonkeyPatch):
    engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    SQLModel.metadata.create_all(engine)

    # Point the app's startup hook at the in-memory database instead of
    # whatever the settings resolve to on this machine.
    monkeypatch.setattr(main_module, "engine", engine)

    def override_session():
        with Session(engine) as session:
            yield session

    app_dependency = get_session
    main_module.app.dependency_overrides[app_dependency] = override_session
    with TestClient(main_module.app) as test_client:
        yield test_client
    main_module.app.dependency_overrides.clear()
