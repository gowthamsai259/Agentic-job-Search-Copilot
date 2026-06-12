from __future__ import annotations

import logging
from datetime import datetime, timezone

from bson import ObjectId

from .db import get_db
from .embeddings import embed_text
from .providers import ALL_PROVIDERS

logger = logging.getLogger("tasks")


def ingest_jobs(payload: dict | None = None) -> int:
    """Pull from all providers, embed, and upsert into jobs_cache."""
    db = get_db()
    col = db.jobs_cache
    total = 0
    for fetch in ALL_PROVIDERS:
        jobs = fetch()
        for job in jobs:
            text = f"{job['title']} {job['company']} {' '.join(job.get('tags', []))} {job['description']}"
            job["embedding"] = embed_text(text)
            job["ingestedAt"] = datetime.now(timezone.utc)
            col.update_one(
                {"source": job["source"], "externalId": job["externalId"]},
                {"$set": job},
                upsert=True,
            )
            total += 1
        logger.info("Ingested %d jobs from %s", len(jobs), getattr(fetch, "__name__", "?"))
    logger.info("Total ingested/updated: %d", total)
    return total


def process_resume(payload: dict) -> None:
    """Compute and store an embedding for a resume document."""
    resume_id = payload.get("resumeId")
    if not resume_id:
        logger.warning("process_resume called without resumeId")
        return
    db = get_db()
    doc = db.resumes.find_one({"_id": ObjectId(resume_id)})
    if not doc:
        logger.warning("Resume %s not found", resume_id)
        return
    text = doc.get("rawText", "")
    db.resumes.update_one(
        {"_id": doc["_id"]},
        {"$set": {"embedding": embed_text(text), "embeddedAt": datetime.now(timezone.utc)}},
    )
    logger.info("Embedded resume %s", resume_id)


def recompute_matches(payload: dict) -> None:
    """Recompute match scores for a user's saved jobs against their resume."""
    user_id = payload.get("userId")
    if not user_id:
        return
    db = get_db()
    resume = db.resumes.find_one({"userId": user_id}, sort=[("createdAt", -1)])
    if not resume or "embedding" not in resume:
        logger.info("No embedded resume for user %s; skipping recompute", user_id)
        return
    r_emb = resume["embedding"]
    count = 0
    for uj in db.user_jobs.find({"userId": user_id}):
        snap = uj.get("jobSnapshot") or {}
        job = db.jobs_cache.find_one(
            {"source": snap.get("source"), "externalId": snap.get("externalId")}
        )
        if not job or "embedding" not in job:
            continue
        score = _cosine(r_emb, job["embedding"])
        db.user_jobs.update_one(
            {"_id": uj["_id"]}, {"$set": {"matchScore": round(score * 100, 1)}}
        )
        count += 1
    logger.info("Recomputed %d match scores for user %s", count, user_id)


def _cosine(a: list[float], b: list[float]) -> float:
    if not a or not b or len(a) != len(b):
        return 0.0
    dot = sum(x * y for x, y in zip(a, b))
    na = sum(x * x for x in a) ** 0.5
    nb = sum(y * y for y in b) ** 0.5
    if na == 0 or nb == 0:
        return 0.0
    return dot / (na * nb)


HANDLERS = {
    "ingest": ingest_jobs,
    "process_resume": process_resume,
    "recompute_matches": recompute_matches,
}
