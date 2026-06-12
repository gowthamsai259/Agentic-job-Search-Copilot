from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    jwt_secret: str = "change-me-super-secret-jwt-key"
    jwt_algorithm: str = "HS256"

    mongo_uri: str = "mongodb://root:example@mongo:27017/?authSource=admin"
    mongo_db: str = "job_copilot"
    redis_url: str = "redis://redis:6379/0"
    rabbitmq_url: str = "amqp://guest:guest@rabbitmq:5672/"

    auth_service_url: str = "http://auth-service:8001"
    job_service_url: str = "http://job-service:3001"

    embeddings_provider: str = "openai"
    embeddings_model: str = "text-embedding-3-small"
    embeddings_api_key: str = ""

    port: int = 8002


@lru_cache
def get_settings() -> Settings:
    return Settings()
