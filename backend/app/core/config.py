from typing import Literal

from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    APP_NAME: str = "Expert Assistant API"
    MONGODB_URI: str
    MONGODB_DB_NAME: str = "expert_assistant"
    JWT_SECRET_KEY: str
    JWT_ALGORITHM: Literal["HS256"] = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 720
    FRONTEND_ORIGIN: str = "http://localhost:3000"
    UPLOAD_DIR: str = "uploads"
    COOKIE_SECURE: bool = False

    @field_validator("JWT_SECRET_KEY")
    @classmethod
    def validate_jwt_secret(cls, value: str) -> str:
        normalized = value.strip()
        if (
            len(normalized) < 32
            or normalized.lower() == "replace-with-32-byte-random-hex-string"
        ):
            raise ValueError(
                "JWT_SECRET_KEY must be a private random value of at least 32 characters."
            )
        return normalized

    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8")


settings = Settings()