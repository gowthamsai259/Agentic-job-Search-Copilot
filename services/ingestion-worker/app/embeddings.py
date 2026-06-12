"""Embedding helper shared concept with the agent service.

Uses the configured provider when an API key is present; otherwise falls back to
a deterministic hash-based pseudo-embedding so local development works offline.
"""
from __future__ import annotations

import hashlib
import math
from typing import List

from .config import get_settings

EMBED_DIM = 256


def _hash_embedding(text: str, dim: int = EMBED_DIM) -> List[float]:
    vec = [0.0] * dim
    tokens = text.lower().split()
    for tok in tokens:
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
