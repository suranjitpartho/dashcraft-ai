import pytest

from app.api.routes import auth as auth_route
from app.core.auth import create_oauth_state
from app.core.config import get_settings

REGISTER = {
    "email": "user@example.com",
    "password": "password123",
    "full_name": "Test User",
}


def _auth_header(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


def _register(client, payload=None):
    return client.post("/auth/register", json=payload or REGISTER)


def test_register_returns_token_and_user(client) -> None:
    res = _register(client)
    assert res.status_code == 200
    body = res.json()
    assert body["user"]["email"] == "user@example.com"
    assert body["token_type"] == "bearer"
    assert body["access_token"]
    assert "refresh_token" in client.cookies


def test_duplicate_email_is_rejected(client) -> None:
    assert _register(client).status_code == 200
    res = _register(client)
    assert res.status_code == 409


def test_short_password_is_rejected(client) -> None:
    res = _register(client, {**REGISTER, "password": "short"})
    assert res.status_code == 400


def test_login_success_and_failure(client) -> None:
    _register(client)
    ok = client.post(
        "/auth/login", json={"email": REGISTER["email"], "password": REGISTER["password"]}
    )
    assert ok.status_code == 200
    bad = client.post(
        "/auth/login", json={"email": REGISTER["email"], "password": "wrong-password"}
    )
    assert bad.status_code == 401
    unknown = client.post(
        "/auth/login", json={"email": "nobody@example.com", "password": "whatever"}
    )
    assert unknown.status_code == 401


def test_me_requires_token(client) -> None:
    assert client.get("/auth/me").status_code == 401
    token = _register(client).json()["access_token"]
    me = client.get("/auth/me", headers=_auth_header(token))
    assert me.status_code == 200
    assert me.json()["email"] == REGISTER["email"]


def test_token_with_garbage_is_rejected(client) -> None:
    _register(client)
    res = client.get("/auth/me", headers={"Authorization": "Bearer not-a-jwt"})
    assert res.status_code == 401


def test_refresh_rotates_and_detects_reuse(client) -> None:
    _register(client)
    first = client.cookies.get("refresh_token")
    assert first

    rotated = client.post("/auth/refresh")
    assert rotated.status_code == 200
    second = client.cookies.get("refresh_token")
    assert second and second != first

    # Replaying the old (now revoked) token means it may be stolen: the whole
    # family is revoked, so even the newest token stops working.
    client.cookies.set("refresh_token", first, path="/auth")
    assert client.post("/auth/refresh").status_code == 401

    client.cookies.set("refresh_token", second, path="/auth")
    assert client.post("/auth/refresh").status_code == 401


def test_logout_revokes_refresh_token(client) -> None:
    _register(client)
    token = client.cookies.get("refresh_token")
    assert client.post("/auth/logout").status_code == 200
    client.cookies.set("refresh_token", token, path="/auth")
    assert client.post("/auth/refresh").status_code == 401


def test_change_password_requires_current_and_revokes_sessions(client) -> None:
    token = _register(client).json()["access_token"]

    wrong = client.post(
        "/auth/change-password",
        json={"current_password": "nope", "new_password": "newpassword123"},
        headers=_auth_header(token),
    )
    assert wrong.status_code == 400

    changed = client.post(
        "/auth/change-password",
        json={"current_password": REGISTER["password"], "new_password": "newpassword123"},
        headers=_auth_header(token),
    )
    assert changed.status_code == 200

    # Existing refresh session is gone.
    assert client.post("/auth/refresh").status_code == 401

    # New password works, old one does not.
    assert (
        client.post(
            "/auth/login",
            json={"email": REGISTER["email"], "password": REGISTER["password"]},
        ).status_code
        == 401
    )
    assert (
        client.post(
            "/auth/login",
            json={"email": REGISTER["email"], "password": "newpassword123"},
        ).status_code
        == 200
    )


def test_update_profile(client) -> None:
    token = _register(client).json()["access_token"]
    res = client.patch(
        "/auth/me", json={"full_name": "Renamed"}, headers=_auth_header(token)
    )
    assert res.status_code == 200
    assert res.json()["full_name"] == "Renamed"


@pytest.mark.parametrize("email", ["not-an-email", "a@", ""])
def test_register_rejects_bad_email(client, email: str) -> None:
    res = _register(client, {**REGISTER, "email": email})
    assert res.status_code == 422


@pytest.fixture(name="google_enabled")
def google_enabled_fixture(monkeypatch):
    monkeypatch.setenv("GOOGLE_CLIENT_ID", "test-client-id")
    monkeypatch.setenv("GOOGLE_CLIENT_SECRET", "test-client-secret")
    get_settings.cache_clear()
    yield
    get_settings.cache_clear()


def test_providers_reports_google_disabled(client) -> None:
    assert client.get("/auth/providers").json() == {"google": False}


def test_google_start_requires_configuration(client) -> None:
    assert client.get("/auth/google/start").status_code == 400


def test_google_start_redirects_to_google(client, google_enabled) -> None:
    response = client.get("/auth/google/start", follow_redirects=False)
    assert response.status_code == 307
    location = response.headers["location"]
    assert location.startswith("https://accounts.google.com/o/oauth2/v2/auth?")
    assert "client_id=test-client-id" in location
    assert "state=" in location


def test_google_callback_creates_user_and_session(client, google_enabled, monkeypatch) -> None:
    async def fake_exchange(code: str) -> str:
        assert code == "good-code"
        return "access-token"

    async def fake_profile(token: str) -> dict:
        assert token == "access-token"
        return {"email": "g@example.com", "email_verified": True, "name": "G User"}

    monkeypatch.setattr(auth_route, "_exchange_code", fake_exchange)
    monkeypatch.setattr(auth_route, "_fetch_profile", fake_profile)

    state = create_oauth_state("/")
    response = client.get(
        f"/auth/google/callback?code=good-code&state={state}",
        follow_redirects=False,
    )
    assert response.status_code == 307
    assert response.headers["location"].endswith("/")
    assert "refresh_token" in client.cookies

    refreshed = client.post("/auth/refresh")
    assert refreshed.status_code == 200
    assert refreshed.json()["user"]["email"] == "g@example.com"


def test_google_callback_rejects_unverified_email(client, google_enabled, monkeypatch) -> None:
    async def fake_exchange(code: str) -> str:
        return "access-token"

    async def fake_profile(token: str) -> dict:
        return {"email": "g@example.com", "email_verified": False}

    monkeypatch.setattr(auth_route, "_exchange_code", fake_exchange)
    monkeypatch.setattr(auth_route, "_fetch_profile", fake_profile)

    state = create_oauth_state("/")
    response = client.get(
        f"/auth/google/callback?code=x&state={state}",
        follow_redirects=False,
    )
    assert response.status_code == 307
    assert "auth=error" in response.headers["location"]
    assert "refresh_token" not in client.cookies


def test_google_callback_rejects_forged_state(client, google_enabled) -> None:
    response = client.get(
        "/auth/google/callback?code=x&state=not-a-real-state",
        follow_redirects=False,
    )
    assert response.status_code == 307
    assert "auth=error" in response.headers["location"]
