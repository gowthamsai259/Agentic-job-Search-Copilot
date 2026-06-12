from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    # JWT
    jwt_secret: str = "change-me-super-secret-jwt-key"
    jwt_algorithm: str = "HS256"
    access_token_expire_minutes: int = 30
    refresh_token_expire_days: int = 7

    # Encryption for BYO LLM keys
    encryption_key: str = ""

    # Mongo
    mongo_uri: str = "mongodb://root:example@mongo:27017/?authSource=admin"
    mongo_db: str = "job_copilot"

    # Redis (token denylist)
    redis_url: str = "redis://redis:6379/0"

    port: int = 8001


@lru_cache
def get_settings() -> Settings:
    return Settings()
