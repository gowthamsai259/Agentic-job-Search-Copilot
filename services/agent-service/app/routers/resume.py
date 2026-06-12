from datetime import datetime, timezone

from fastapi import APIRouter, Depends, File, Form, Header, HTTPException, UploadFile, status

from ..auth import get_current_user_id
from ..db import get_db
from ..embeddings import embed_text
from ..llm import build_chat_model, fetch_model_config
from ..rabbit import publish_task
from ..resume import parse_resume
from ..scoring import llm_ats, score_resume_against_job
from ..skills import extract_skills

router = APIRouter(prefix="/resume", tags=["resume"])

MAX_BYTES = 5 * 1024 * 1024  # 5 MB


async def _maybe_llm(user_id: str, streaming: bool = False):
    try:
        config = await fetch_model_config(user_id)
        return build_chat_model(config, streaming=streaming)
    except HTTPException:
        return None
    except Exception:
        return None


@router.post("/upload")
async def upload_resume(
    file: UploadFile = File(...),
    job_description: str | None = Form(default=None),
    user_id: str = Depends(get_current_user_id),
):
    content = await file.read()
    if len(content) > MAX_BYTES:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail="Resume exceeds 5MB limit",
        )
    text = parse_resume(file.filename or "resume", content)
    if not text.strip():
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Could not extract text from the uploaded file",
        )

    skills = extract_skills(text)
    embedding = embed_text(text)
    llm = await _maybe_llm(user_id)

    if job_description:
        ats = await score_resume_against_job(text, embedding, skills, job_description, llm)
    else:
        ats = await _standalone_ats(text, skills, llm)

    db = get_db()
    doc = {
        "userId": user_id,
        "fileName": file.filename,
        "rawText": text,
        "skills": skills,
        "embedding": embedding,
        "atsScore": ats["score"],
        "atsFeedback": ats.get("feedback"),
        "createdAt": datetime.now(timezone.utc),
    }
    result = await db.resumes.insert_one(doc)

    # Recompute saved-job match scores against the new resume.
    publish_task("recompute_matches", {"userId": user_id})

    return {
        "resumeId": str(result.inserted_id),
        "fileName": file.filename,
        "skills": skills,
        "ats": ats,
    }


async def _standalone_ats(text: str, skills: list[str], llm) -> dict:
    if llm is not None:
        result = await llm_ats(
            llm,
            text,
            "General software/tech role. Evaluate ATS-friendliness, keyword "
            "richness, quantified impact, and clarity of this resume.",
        )
        if result and isinstance(result.get("score"), (int, float)):
            return {
                "score": float(result["score"]),
                "feedback": result.get("feedback"),
                "missing_skills": result.get("missing_keywords", []),
                "matched_skills": skills,
                "breakdown": {"llm": float(result["score"])},
            }
    # Heuristic fallback (no LLM key): reward breadth of recognized skills + length.
    skill_score = min(len(skills) / 15.0, 1.0)
    length_score = min(len(text) / 3500.0, 1.0)
    score = round((0.7 * skill_score + 0.3 * length_score) * 100, 1)
    return {
        "score": score,
        "feedback": (
            "Heuristic score (no LLM key configured). Add a model + API key on the "
            "Model Selection page for detailed, LLM-based ATS feedback."
        ),
        "missing_skills": [],
        "matched_skills": skills,
        "breakdown": {"skills": round(skill_score * 100, 1)},
    }


@router.get("")
async def get_latest_resume(user_id: str = Depends(get_current_user_id)):
    db = get_db()
    doc = await db.resumes.find_one(
        {"userId": user_id},
        sort=[("createdAt", -1)],
        projection={"rawText": 0, "embedding": 0},
    )
    if not doc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="No resume found")
    doc["resumeId"] = str(doc.pop("_id"))
    return doc
