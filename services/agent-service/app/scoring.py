"""Hybrid ATS + resume-to-job match scoring.

Final score = 0.4 * semantic + 0.3 * skill overlap + 0.3 * LLM judgment.
LLM component is optional; when unavailable we renormalize over the other two.
"""
from __future__ import annotations

import json
from typing import Optional

from langchain_core.messages import HumanMessage, SystemMessage

from .embeddings import cosine, embed_text
from .skills import extract_skills, overlap_score

W_SEMANTIC = 0.4
W_OVERLAP = 0.3
W_LLM = 0.3

_ATS_SYSTEM = (
    "You are an ATS (Applicant Tracking System) evaluator. Given a resume and a "
    "job description, return a strict JSON object with keys: "
    '"score" (integer 0-100 how well the resume matches), '
    '"feedback" (a concise paragraph of actionable advice), and '
    '"missing_keywords" (array of important keywords absent from the resume). '
    "Respond with JSON only, no markdown."
)


async def llm_ats(llm, resume_text: str, jd_text: str) -> Optional[dict]:
    if llm is None:
        return None
    try:
        prompt = (
            f"RESUME:\n{resume_text[:6000]}\n\n"
            f"JOB DESCRIPTION:\n{jd_text[:4000]}"
        )
        resp = await llm.ainvoke(
            [SystemMessage(content=_ATS_SYSTEM), HumanMessage(content=prompt)]
        )
        content = resp.content if hasattr(resp, "content") else str(resp)
        content = _strip_code_fences(content)
        return json.loads(content)
    except Exception:
        return None


def _strip_code_fences(text: str) -> str:
    text = text.strip()
    if text.startswith("```"):
        text = text.split("\n", 1)[-1]
        if text.endswith("```"):
            text = text.rsplit("```", 1)[0]
    return text.strip()


async def score_resume_against_job(
    resume_text: str,
    resume_embedding: list[float],
    resume_skills: list[str],
    jd_text: str,
    llm=None,
) -> dict:
    # Semantic
    jd_embedding = embed_text(jd_text)
    semantic = cosine(resume_embedding, jd_embedding)

    # Overlap
    overlap, matched, missing = overlap_score(resume_skills, jd_text)

    # LLM
    llm_result = await llm_ats(llm, resume_text, jd_text)
    llm_score = None
    feedback = None
    if llm_result and isinstance(llm_result.get("score"), (int, float)):
        llm_score = max(0.0, min(1.0, float(llm_result["score"]) / 100.0))
        feedback = llm_result.get("feedback")
        if llm_result.get("missing_keywords"):
            missing = list({*missing, *llm_result["missing_keywords"]})

    if llm_score is not None:
        final = W_SEMANTIC * semantic + W_OVERLAP * overlap + W_LLM * llm_score
    else:
        total = W_SEMANTIC + W_OVERLAP
        final = (W_SEMANTIC * semantic + W_OVERLAP * overlap) / total

    return {
        "score": round(final * 100, 1),
        "breakdown": {
            "semantic": round(semantic * 100, 1),
            "skill_overlap": round(overlap * 100, 1),
            "llm": round(llm_score * 100, 1) if llm_score is not None else None,
        },
        "matched_skills": matched,
        "missing_skills": missing,
        "feedback": feedback,
    }


def quick_match(resume_embedding: list[float], resume_skills: list[str], jd_text: str) -> dict:
    """Fast, non-LLM match score used for ranking many jobs."""
    jd_embedding = embed_text(jd_text)
    semantic = cosine(resume_embedding, jd_embedding)
    overlap, matched, missing = overlap_score(resume_skills, jd_text)
    total = W_SEMANTIC + W_OVERLAP
    final = (W_SEMANTIC * semantic + W_OVERLAP * overlap) / total
    return {
        "score": round(final * 100, 1),
        "matched_skills": matched,
        "missing_skills": missing[:10],
    }
