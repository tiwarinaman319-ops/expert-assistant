from datetime import datetime, timezone
from typing import Annotated

from bson import ObjectId
from fastapi import APIRouter, Depends, HTTPException, Response, status
from pydantic import BaseModel, ConfigDict, EmailStr, Field, StringConstraints
from pymongo.errors import DuplicateKeyError

from app.core.security import (
    clear_access_token_cookie,
    create_access_token,
    hash_password,
    set_access_token_cookie,
    verify_password,
)
from app.db.mongo import get_db
from app.dependencies import get_current_user

router = APIRouter(prefix="/api/auth", tags=["Authentication"])

FullName = Annotated[
    str,
    StringConstraints(strip_whitespace=True, min_length=1, max_length=100),
]


class RegisterRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    full_name: FullName
    email: EmailStr
    password: str = Field(..., min_length=8, max_length=128)


class LoginRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    email: EmailStr
    password: str = Field(..., min_length=1, max_length=128)


class UserResponse(BaseModel):
    id: str
    full_name: str
    email: EmailStr
    created_at: datetime


def serialize_user(user: dict) -> UserResponse:
    return UserResponse(
        id=str(user["_id"]),
        full_name=user["full_name"],
        email=user["email"],
        created_at=user["created_at"],
    )


def set_user_cookie(response: Response, user_id: str) -> None:
    set_access_token_cookie(response, create_access_token(user_id))


@router.post(
    "/register",
    response_model=UserResponse,
    status_code=status.HTTP_201_CREATED,
)
async def register(payload: RegisterRequest, response: Response) -> UserResponse:
    db = get_db()
    email = str(payload.email).strip().lower()
    if await db.users.find_one({"email": email}, {"_id": 1}):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email already exists.",
        )

    user = {
        "full_name": payload.full_name,
        "email": email,
        "password_hash": hash_password(payload.password),
        "created_at": datetime.now(timezone.utc),
    }
    try:
        result = await db.users.insert_one(user)
    except DuplicateKeyError as exc:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email already exists.",
        ) from exc

    user["_id"] = result.inserted_id
    set_user_cookie(response, str(result.inserted_id))
    return serialize_user(user)


@router.post("/login", response_model=UserResponse)
async def login(payload: LoginRequest, response: Response) -> UserResponse:
    db = get_db()
    email = str(payload.email).strip().lower()
    user = await db.users.find_one({"email": email})
    if user is None or not verify_password(
        payload.password,
        user.get("password_hash", ""),
    ):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
        )

    set_user_cookie(response, str(user["_id"]))
    return serialize_user(user)


@router.get("/me", response_model=UserResponse)
async def me(
    current_user: Annotated[dict, Depends(get_current_user)],
) -> UserResponse:
    return UserResponse(**current_user)


@router.post("/logout")
async def logout(response: Response) -> dict[str, bool]:
    clear_access_token_cookie(response)
    return {"success": True}
