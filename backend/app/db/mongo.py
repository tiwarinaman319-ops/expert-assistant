from collections.abc import AsyncGenerator
from contextlib import asynccontextmanager
from typing import Any

from fastapi import FastAPI
from pymongo import AsyncMongoClient
from pymongo.asynchronous.database import AsyncDatabase
from pymongo.errors import PyMongoError

from app.core.config import settings


class MongoManager:
    client: AsyncMongoClient | None = None
    db: AsyncDatabase[dict[str, Any]] | None = None
    last_error: str | None = None


mongo = MongoManager()


async def connect_to_mongo() -> None:
    if any(marker in settings.MONGODB_URI for marker in ("<", ">")):
        mongo.last_error = "MONGODB_URI still contains template values."
        print(f"[ERROR] {mongo.last_error}")
        return

    client: AsyncMongoClient | None = None
    try:
        client = AsyncMongoClient(
            settings.MONGODB_URI,
            serverSelectionTimeoutMS=5000,
        )
        await client.admin.command("ping")
        database = client[settings.MONGODB_DB_NAME]
        await database["users"].create_index(
            "email",
            unique=True,
            name="users_email_unique",
        )
    except PyMongoError as exc:
        if client is not None:
            await client.close()
        mongo.client = None
        mongo.db = None
        mongo.last_error = (
            f"MongoDB connection failed ({type(exc).__name__}). "
            "Check the Atlas URI, database user, and IP access list."
        )
        print(f"[ERROR] {mongo.last_error}")
        return

    mongo.client = client
    mongo.db = database
    mongo.last_error = None
    print("[OK] Connected to MongoDB Atlas!")


async def close_mongo_connection() -> None:
    if mongo.client is not None:
        await mongo.client.close()
    mongo.client = None
    mongo.db = None


def get_db() -> AsyncDatabase[dict[str, Any]]:
    if mongo.db is None:
        raise RuntimeError(
            mongo.last_error or "MongoDB was not initialized by the application lifespan."
        )
    return mongo.db


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncGenerator[None, None]:
    await connect_to_mongo()
    if mongo.db is None:
        raise RuntimeError(mongo.last_error or "MongoDB connection failed.")

    app.state.mongodb_client = mongo.client
    app.state.database = mongo.db
    try:
        yield
    finally:
        await close_mongo_connection()
