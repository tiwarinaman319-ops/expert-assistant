from typing import Annotated

from bson import ObjectId
from fastapi import Cookie, HTTPException, status

from app.core.security import ACCESS_TOKEN_COOKIE, decode_access_token
from app.db.mongo import get_db


async def get_current_user(
    access_token: Annotated[str | None, Cookie(alias=ACCESS_TOKEN_COOKIE)] = None,
) -> dict:
    unauthorized = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Authentication required.",
    )
    if not access_token:
        raise unauthorized

    payload = decode_access_token(access_token)
    subject = payload.get("sub") if payload else None
    if not isinstance(subject, str) or not ObjectId.is_valid(subject):
        raise unauthorized

    user = await get_db().users.find_one(
        {"_id": ObjectId(subject)},
        {"password_hash": 0},
    )
    if user is None:
        raise unauthorized

    return {
        "id": str(user["_id"]),
        "full_name": user["full_name"],
        "email": user["email"],
        "created_at": user["created_at"],
    }
