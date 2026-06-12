"""Embedding helper. Uses configured provider when a key is available, else a
deterministic hash-based fallback so dev works offline."""
from __future__ import annotations

import hashlib
import math
from typing import List

from .config import get_settings

EMBED_DIM = 256


def _hash_embedding(text: str, dim: int = EMBED_DIM) -> List[float]:
    vec = [0.0] * dim
    for tok in text.lower().split():
        h = int(hashlib.md5(tok.encode()).hexdigest(), 16)
        vec[h % dim] += 1.0
    norm = math.sqrt(sum(v * v for v in vec)) or 1.0
    return [v / norm for v in vec]


def embed_text(text: str) -> List[float]:
    settings = get_settings()
    text = (text or "").strip()
    if not text:
        return [0.0] * EMBED_DIM
    if settings.embeddings_provider == "openai" and settings.embeddings_api_key:
        try:
            from openai import OpenAI

            client = OpenAI(api_key=settings.embeddings_api_key)
            resp = client.embeddings.create(
                model=settings.embeddings_model, input=text[:8000]
            )
            return resp.data[0].embedding
        except Exception:
            return _hash_embedding(text)
    return _hash_embedding(text)


def cosine(a: List[float], b: List[float]) -> float:
    if not a or not b or len(a) != len(b):
        return 0.0
    dot = sum(x * y for x, y in zip(a, b))
    na = math.sqrt(sum(x * x for x in a))
    nb = math.sqrt(sum(y * y for y in b))
    if na == 0 or nb == 0:
        return 0.0
    return dot / (na * nb)
