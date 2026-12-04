from typing import Annotated, Any

from fastapi import Depends, FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pymongo.asynchronous.database import AsyncDatabase

from app.core.config import settings
from app.db.mongo import lifespan
from app.dependencies.database import get_database
from app.routers.events import router as events_router
from app.routers.notes import router as notes_router
from app.routers.preferences import router as preferences_router
from app.routers.tasks import router as tasks_router
from app.routers.auth import router as auth_router


app = FastAPI(title=settings.APP_NAME, version="1.0.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[settings.FRONTEND_ORIGIN],
    allow_credentials=True,
    allow_methods=["GET", "POST", "PATCH", "PUT", "DELETE", "OPTIONS"],
    allow_headers=["Content-Type", "Authorization"],
)

app.include_router(tasks_router)
app.include_router(notes_router)
app.include_router(events_router)
app.include_router(preferences_router)
app.include_router(auth_router)


@app.get("/api/health", tags=["Health"])
async def health_check(
    database: Annotated[AsyncDatabase[dict[str, Any]], Depends(get_database)],
) -> dict[str, str]:
    await database.command("ping")
    return {"status": "ok", "database": "connected"}