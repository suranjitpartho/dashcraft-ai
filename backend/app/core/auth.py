"""Password hashing and token helpers for authentication."""

import hashlib
import secrets
from datetime import datetime, timedelta, timezone

import jwt
from argon2 import PasswordHasher
from argon2.exceptions import VerificationError, VerifyMismatchError

from app.core.config import get_settings

_hasher = PasswordHasher()
JWT_ALGORITHM = "HS256"


class TokenError(Exception):
    """Raised when a token is missing, malformed, expired, or of wrong type."""


# --- passwords --------------------------------------------------------------


def hash_password(password: str) -> str:
    return _hasher.hash(password)


def verify_password(password: str, password_hash: str) -> bool:
    try:
        return _hasher.verify(password_hash, password)
    except (VerifyMismatchError, VerificationError):
        return False


# A hash used to keep login timing similar when the email does not exist.
DUMMY_HASH = _hasher.hash("timing-equalizer-not-a-real-password")


def burn_password_check(password: str) -> None:
    try:
        _hasher.verify(DUMMY_HASH, password)
    except (VerifyMismatchError, VerificationError):
        pass


# --- JWT access tokens ------------------------------------------------------


def _secret() -> str:
    settings = get_settings()
    if settings.JWT_SECRET:
        return settings.JWT_SECRET
    if not settings.ENCRYPTION_KEY:
        raise RuntimeError(
            "Set JWT_SECRET (or ENCRYPTION_KEY) before using authentication."
        )
    # One generated secret is enough for a fresh install.
    return hashlib.sha256(f"jwt:{settings.ENCRYPTION_KEY}".encode()).hexdigest()


def create_access_token(user_id: int) -> str:
    now = datetime.now(timezone.utc)
    payload = {
        "sub": str(user_id),
        "type": "access",
        "iat": now,
        "exp": now + timedelta(minutes=get_settings().ACCESS_TOKEN_MINUTES),
    }
    return jwt.encode(payload, _secret(), algorithm=JWT_ALGORITHM)


def decode_access_token(token: str) -> int:
    try:
        payload = jwt.decode(token, _secret(), algorithms=[JWT_ALGORITHM])
    except jwt.PyJWTError as exc:
        raise TokenError("Invalid or expired token.") from exc
    if payload.get("type") != "access":
        raise TokenError("Wrong token type.")
    try:
        return int(payload["sub"])
    except (KeyError, ValueError) as exc:
        raise TokenError("Malformed token subject.") from exc


# --- refresh tokens ---------------------------------------------------------


def new_refresh_token() -> tuple[str, str]:
    """Return (raw token, sha256 hash). Only the hash is stored."""
    raw = secrets.token_urlsafe(48)
    return raw, hash_token(raw)


def hash_token(raw: str) -> str:
    return hashlib.sha256(raw.encode()).hexdigest()


def create_oauth_state(redirect: str) -> str:
    """Signed, short-lived state so the OAuth callback can't be forged."""
    now = datetime.now(timezone.utc)
    payload = {
        "type": "oauth_state",
        "redirect": redirect,
        "iat": now,
        "exp": now + timedelta(minutes=10),
    }
    return jwt.encode(payload, _secret(), algorithm=JWT_ALGORITHM)


def read_oauth_state(state: str) -> str:
    try:
        payload = jwt.decode(state, _secret(), algorithms=[JWT_ALGORITHM])
    except jwt.PyJWTError as exc:
        raise TokenError("Invalid OAuth state.") from exc
    if payload.get("type") != "oauth_state":
        raise TokenError("Wrong state type.")
    redirect = payload.get("redirect", "/")
    # Only same-app relative paths, to avoid an open redirect.
    if not isinstance(redirect, str) or not redirect.startswith("/"):
        return "/"
    return redirect


def refresh_expiry() -> datetime:
    return datetime.now(timezone.utc) + timedelta(
        days=get_settings().REFRESH_TOKEN_DAYS
    )


def is_expired(when: datetime) -> bool:
    # SQLite may hand back naive datetimes; treat them as UTC.
    if when.tzinfo is None:
        when = when.replace(tzinfo=timezone.utc)
    return when <= datetime.now(timezone.utc)
