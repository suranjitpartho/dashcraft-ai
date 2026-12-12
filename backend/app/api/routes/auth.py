"""Authentication routes: register, login, refresh, logout, profile."""

import secrets
import uuid
from datetime import datetime, timezone
from urllib.parse import urlencode

import httpx
from fastapi import APIRouter, Depends, HTTPException, Request, Response, status
from fastapi.responses import RedirectResponse
from pydantic import BaseModel, EmailStr
from sqlmodel import Session, select

from app.api.deps import get_current_user
from app.core.auth import (
    TokenError,
    burn_password_check,
    create_access_token,
    create_oauth_state,
    hash_password,
    hash_token,
    is_expired,
    new_refresh_token,
    read_oauth_state,
    refresh_expiry,
    verify_password,
)
from app.core.config import get_settings
from app.core.db import get_session
from app.models.connection import Connection
from app.models.dashboard import Dashboard
from app.models.user import RefreshToken, User

router = APIRouter(prefix="/auth", tags=["auth"])

COOKIE_NAME = "refresh_token"
COOKIE_PATH = "/auth"
MIN_PASSWORD_LENGTH = 8

GOOGLE_AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth"
GOOGLE_TOKEN_URL = "https://oauth2.googleapis.com/token"
GOOGLE_USERINFO_URL = "https://www.googleapis.com/oauth2/v3/userinfo"


class RegisterPayload(BaseModel):
    email: EmailStr
    password: str
    full_name: str = ""


class LoginPayload(BaseModel):
    email: EmailStr
    password: str


class ChangePasswordPayload(BaseModel):
    current_password: str
    new_password: str


class ProfilePayload(BaseModel):
    full_name: str


class UserRead(BaseModel):
    id: int
    email: str
    full_name: str
    created_at: datetime


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserRead


def _to_read(user: User) -> UserRead:
    return UserRead(
        id=user.id,  # type: ignore[arg-type]
        email=user.email,
        full_name=user.full_name,
        created_at=user.created_at,
    )


def _set_refresh_cookie(response: Response, raw: str) -> None:
    settings = get_settings()
    response.set_cookie(
        COOKIE_NAME,
        raw,
        max_age=settings.REFRESH_TOKEN_DAYS * 86400,
        httponly=True,
        secure=settings.COOKIE_SECURE,
        samesite="lax",
        path=COOKIE_PATH,
    )


def _clear_refresh_cookie(response: Response) -> None:
    response.delete_cookie(COOKIE_NAME, path=COOKIE_PATH)


def _issue_tokens(
    session: Session, response: Response, user: User, family_id: str | None = None
) -> TokenResponse:
    raw, token_hash = new_refresh_token()
    session.add(
        RefreshToken(
            user_id=user.id,  # type: ignore[arg-type]
            token_hash=token_hash,
            family_id=family_id or uuid.uuid4().hex,
            expires_at=refresh_expiry(),
        )
    )
    session.commit()
    _set_refresh_cookie(response, raw)
    return TokenResponse(
        access_token=create_access_token(user.id),  # type: ignore[arg-type]
        user=_to_read(user),
    )


def _claim_orphans(session: Session, user: User) -> None:
    """Pre-auth rows (owner_id NULL) belong to the first account created."""
    for model in (Dashboard, Connection):
        rows = session.exec(
            select(model).where(model.owner_id == None)  # noqa: E711
        ).all()
        for row in rows:
            row.owner_id = user.id
            session.add(row)
    session.commit()


def _google_configured() -> bool:
    settings = get_settings()
    return bool(settings.GOOGLE_CLIENT_ID and settings.GOOGLE_CLIENT_SECRET)


async def _exchange_code(code: str) -> str:
    settings = get_settings()
    async with httpx.AsyncClient(timeout=10) as client:
        response = await client.post(
            GOOGLE_TOKEN_URL,
            data={
                "code": code,
                "client_id": settings.GOOGLE_CLIENT_ID,
                "client_secret": settings.GOOGLE_CLIENT_SECRET,
                "redirect_uri": settings.GOOGLE_REDIRECT_URI,
                "grant_type": "authorization_code",
            },
        )
        response.raise_for_status()
        return str(response.json()["access_token"])


async def _fetch_profile(access_token: str) -> dict:
    async with httpx.AsyncClient(timeout=10) as client:
        response = await client.get(
            GOOGLE_USERINFO_URL,
            headers={"Authorization": f"Bearer {access_token}"},
        )
        response.raise_for_status()
        return response.json()


def _revoke_family(session: Session, family_id: str) -> None:
    now = datetime.now(timezone.utc)
    tokens = session.exec(
        select(RefreshToken).where(RefreshToken.family_id == family_id)
    ).all()
    for token in tokens:
        if token.revoked_at is None:
            token.revoked_at = now
            session.add(token)
    session.commit()


def _revoke_all(session: Session, user_id: int) -> None:
    now = datetime.now(timezone.utc)
    tokens = session.exec(
        select(RefreshToken).where(RefreshToken.user_id == user_id)
    ).all()
    for token in tokens:
        if token.revoked_at is None:
            token.revoked_at = now
            session.add(token)
    session.commit()


@router.post("/register", response_model=TokenResponse)
def register(
    payload: RegisterPayload,
    response: Response,
    session: Session = Depends(get_session),
) -> TokenResponse:
    if not get_settings().ALLOW_REGISTRATION:
        raise HTTPException(status_code=403, detail="Registration is disabled.")
    if len(payload.password) < MIN_PASSWORD_LENGTH:
        raise HTTPException(
            status_code=400,
            detail=f"Password must be at least {MIN_PASSWORD_LENGTH} characters.",
        )
    email = payload.email.lower()
    existing = session.exec(select(User).where(User.email == email)).first()
    if existing is not None:
        raise HTTPException(status_code=409, detail="Email is already registered.")

    is_first_user = session.exec(select(User)).first() is None
    user = User(
        email=email,
        password_hash=hash_password(payload.password),
        full_name=payload.full_name.strip(),
    )
    session.add(user)
    session.commit()
    session.refresh(user)

    if is_first_user:
        _claim_orphans(session, user)

    return _issue_tokens(session, response, user)


@router.post("/login", response_model=TokenResponse)
def login(
    payload: LoginPayload,
    response: Response,
    session: Session = Depends(get_session),
) -> TokenResponse:
    user = session.exec(
        select(User).where(User.email == payload.email.lower())
    ).first()
    if user is None:
        burn_password_check(payload.password)
    if user is None or not verify_password(payload.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
        )
    if not user.is_active:
        raise HTTPException(status_code=403, detail="Account is disabled.")

    user.last_login_at = datetime.now(timezone.utc)
    session.add(user)
    session.commit()
    return _issue_tokens(session, response, user)


@router.post("/refresh", response_model=TokenResponse)
def refresh(
    request: Request,
    response: Response,
    session: Session = Depends(get_session),
) -> TokenResponse:
    raw = request.cookies.get(COOKIE_NAME)
    if not raw:
        raise HTTPException(status_code=401, detail="Missing refresh token.")

    token = session.exec(
        select(RefreshToken).where(RefreshToken.token_hash == hash_token(raw))
    ).first()
    if token is None:
        _clear_refresh_cookie(response)
        raise HTTPException(status_code=401, detail="Invalid refresh token.")

    # A reused, already-revoked token means it may have been stolen: drop the
    # whole family and force a fresh login.
    if token.revoked_at is not None or is_expired(token.expires_at):
        _revoke_family(session, token.family_id)
        _clear_refresh_cookie(response)
        raise HTTPException(status_code=401, detail="Refresh token is no longer valid.")

    user = session.get(User, token.user_id)
    if user is None or not user.is_active:
        _clear_refresh_cookie(response)
        raise HTTPException(status_code=401, detail="Account is not available.")

    token.revoked_at = datetime.now(timezone.utc)
    session.add(token)
    session.commit()
    return _issue_tokens(session, response, user, family_id=token.family_id)


@router.post("/logout")
def logout(
    request: Request,
    response: Response,
    session: Session = Depends(get_session),
) -> dict[str, str]:
    raw = request.cookies.get(COOKIE_NAME)
    if raw:
        token = session.exec(
            select(RefreshToken).where(RefreshToken.token_hash == hash_token(raw))
        ).first()
        if token is not None:
            _revoke_family(session, token.family_id)
    _clear_refresh_cookie(response)
    return {"status": "logged out"}


@router.get("/me", response_model=UserRead)
def me(user: User = Depends(get_current_user)) -> UserRead:
    return _to_read(user)


@router.patch("/me", response_model=UserRead)
def update_me(
    payload: ProfilePayload,
    user: User = Depends(get_current_user),
    session: Session = Depends(get_session),
) -> UserRead:
    user.full_name = payload.full_name.strip()
    session.add(user)
    session.commit()
    session.refresh(user)
    return _to_read(user)


@router.post("/change-password")
def change_password(
    payload: ChangePasswordPayload,
    user: User = Depends(get_current_user),
    session: Session = Depends(get_session),
) -> dict[str, str]:
    if not verify_password(payload.current_password, user.password_hash):
        raise HTTPException(status_code=400, detail="Current password is incorrect.")
    if len(payload.new_password) < MIN_PASSWORD_LENGTH:
        raise HTTPException(
            status_code=400,
            detail=f"Password must be at least {MIN_PASSWORD_LENGTH} characters.",
        )
    user.password_hash = hash_password(payload.new_password)
    session.add(user)
    session.commit()
    # Force every device to log in again with the new password.
    _revoke_all(session, user.id)  # type: ignore[arg-type]
    return {"status": "password changed"}


# --- optional Google sign-in ------------------------------------------------


@router.get("/providers")
def providers() -> dict[str, bool]:
    return {"google": _google_configured()}


@router.get("/google/start")
def google_start(redirect: str = "/") -> RedirectResponse:
    settings = get_settings()
    if not _google_configured():
        raise HTTPException(status_code=400, detail="Google sign-in is not configured.")
    query = urlencode(
        {
            "client_id": settings.GOOGLE_CLIENT_ID,
            "redirect_uri": settings.GOOGLE_REDIRECT_URI,
            "response_type": "code",
            "scope": "openid email profile",
            "state": create_oauth_state(redirect),
            "prompt": "select_account",
        }
    )
    return RedirectResponse(f"{GOOGLE_AUTH_URL}?{query}")


@router.get("/google/callback")
async def google_callback(
    code: str | None = None,
    state: str | None = None,
    error: str | None = None,
    session: Session = Depends(get_session),
) -> RedirectResponse:
    settings = get_settings()
    if not _google_configured():
        raise HTTPException(status_code=400, detail="Google sign-in is not configured.")

    def fail() -> RedirectResponse:
        return RedirectResponse(f"{settings.FRONTEND_URL}/?auth=error")

    if error or not code or not state:
        return fail()
    try:
        redirect_to = read_oauth_state(state)
    except TokenError:
        return fail()

    try:
        access_token = await _exchange_code(code)
        profile = await _fetch_profile(access_token)
    except Exception:
        return fail()

    email = str(profile.get("email") or "").lower()
    if not email or not profile.get("email_verified"):
        return fail()

    user = session.exec(select(User).where(User.email == email)).first()
    if user is None:
        is_first_user = session.exec(select(User)).first() is None
        user = User(
            email=email,
            # Random password: Google users sign in via Google, never password.
            password_hash=hash_password(secrets.token_urlsafe(32)),
            full_name=str(profile.get("name") or ""),
        )
        session.add(user)
        session.commit()
        session.refresh(user)
        if is_first_user:
            _claim_orphans(session, user)

    if not user.is_active:
        return fail()

    response = RedirectResponse(f"{settings.FRONTEND_URL}{redirect_to}")
    _issue_tokens(session, response, user)
    return response
