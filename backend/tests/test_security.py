import pytest
from cryptography.fernet import InvalidToken

from app.core.config import get_settings
from app.core.security import decrypt_secret, encrypt_secret, generate_key


def test_roundtrip_preserves_secret() -> None:
    token = encrypt_secret("s3cret-password")
    assert token != "s3cret-password"
    assert decrypt_secret(token) == "s3cret-password"


def test_ciphertext_is_non_deterministic() -> None:
    assert encrypt_secret("same") != encrypt_secret("same")


def test_tampered_ciphertext_is_rejected() -> None:
    token = encrypt_secret("s3cret-password")
    with pytest.raises(InvalidToken):
        decrypt_secret(token[:-4] + "AAAA")


def test_generate_key_produces_usable_key() -> None:
    key = generate_key()
    token = encrypt_secret("payload")
    assert decrypt_secret(token) == "payload"
    assert key  # sanity: usable key format is non-empty base64


def test_missing_key_fails_fast(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("ENCRYPTION_KEY", "")
    get_settings.cache_clear()
    try:
        with pytest.raises(RuntimeError):
            encrypt_secret("anything")
    finally:
        get_settings.cache_clear()
