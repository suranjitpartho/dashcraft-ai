"""Symmetric encryption for target-database credentials.

Credentials are encrypted at rest with Fernet (AES-128-CBC + HMAC-SHA256).
The key never leaves the environment: it is loaded from ENCRYPTION_KEY and
is never logged, returned by an API, or written to the database.
"""

from cryptography.fernet import Fernet

from app.core.config import get_settings


def generate_key() -> str:
    """Generate a new Fernet key suitable for ENCRYPTION_KEY."""
    return Fernet.generate_key().decode()


def _fernet() -> Fernet:
    key = get_settings().ENCRYPTION_KEY
    if not key:
        raise RuntimeError(
            "ENCRYPTION_KEY is not set. Generate one with: "
            'python -c "from app.core.security import generate_key; '
            'print(generate_key())"'
        )
    return Fernet(key.encode())


def encrypt_secret(plaintext: str) -> str:
    return _fernet().encrypt(plaintext.encode()).decode()


def decrypt_secret(ciphertext: str) -> str:
    return _fernet().decrypt(ciphertext.encode()).decode()
