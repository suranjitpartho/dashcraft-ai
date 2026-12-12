"""Ownership helpers: every private resource belongs to exactly one user."""

from typing import TypeVar

from fastapi import HTTPException
from sqlmodel import Session

from app.models.user import User

T = TypeVar("T")


def owned_or_404(session: Session, model: type[T], obj_id: int, user: User) -> T:
    """Fetch a row only if it belongs to `user`; otherwise 404.

    Using 404 (not 403) avoids revealing that another user's row exists.
    """
    obj = session.get(model, obj_id)
    if obj is None or getattr(obj, "owner_id", None) != user.id:
        raise HTTPException(status_code=404, detail=f"{model.__name__} not found.")
    return obj
