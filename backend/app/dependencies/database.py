from typing import Any

from fastapi import Request


def get_database(request: Request) -> Any:
    database = getattr(request.app.state, "database", None)
    if database is None:
        raise RuntimeError("Database was not initialized by the application lifespan.")
    return database
