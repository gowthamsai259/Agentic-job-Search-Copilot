from functools import lru_cache

from pymongo import MongoClient
from pymongo.database import Database

from .config import get_settings


@lru_cache
def get_db() -> Database:
    settings = get_settings()
    client = MongoClient(settings.mongo_uri)
    return client[settings.mongo_db]
