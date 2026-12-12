import os

# A deterministic valid Fernet key so security code works in every test.
os.environ.setdefault(
    "ENCRYPTION_KEY", "MDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDA="
)
os.environ.setdefault("JWT_SECRET", "test-jwt-secret-not-for-production")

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


class AuthedClient:
    """TestClient wrapper that adds a Bearer token to every request."""

    def __init__(self, client: TestClient, headers: dict[str, str]) -> None:
        self._client = client
        self._headers = headers

    def __getattr__(self, name):
        attr = getattr(self._client, name)
        if not callable(attr):
            return attr

        def wrapper(*args, **kwargs):
            merged = {**self._headers, **(kwargs.pop("headers", None) or {})}
            kwargs["headers"] = merged
            return attr(*args, **kwargs)

        return wrapper


@pytest.fixture(name="authed_client")
def authed_client_fixture(client):
    response = client.post(
        "/auth/register",
        json={"email": "tester@example.com", "password": "password123"},
    )
    assert response.status_code == 200, response.text
    token = response.json()["access_token"]
    return AuthedClient(client, {"Authorization": f"Bearer {token}"})
