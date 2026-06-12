"""HTTP client for the Job Service (used as the agent's search tool)."""
from __future__ import annotations

import httpx

from .config import get_settings


async def search_jobs(token: str, params: dict) -> list[dict]:
    settings = get_settings()
    url = f"{settings.job_service_url}/jobs/search"
    headers = {"Authorization": f"Bearer {token}"}
    clean = {k: v for k, v in params.items() if v not in (None, "", [])}
    if isinstance(clean.get("tags"), list):
        clean["tags"] = ",".join(clean["tags"])
    async with httpx.AsyncClient(timeout=30) as client:
        resp = await client.get(url, params=clean, headers=headers)
        resp.raise_for_status()
        data = resp.json()
    return data.get("results", [])
