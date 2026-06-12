from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    mongo_uri: str = "mongodb://root:example@mongo:27017/?authSource=admin"
    mongo_db: str = "job_copilot"
    redis_url: str = "redis://redis:6379/0"
    rabbitmq_url: str = "amqp://guest:guest@rabbitmq:5672/"

    # Embeddings
    embeddings_provider: str = "openai"
    embeddings_model: str = "text-embedding-3-small"
    embeddings_api_key: str = ""

    # How often (seconds) to enqueue a scheduled full ingestion
    ingestion_interval_seconds: int = 1800


@lru_cache
def get_settings() -> Settings:
    return Settings()
