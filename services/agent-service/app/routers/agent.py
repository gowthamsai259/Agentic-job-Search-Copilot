import json
from typing import AsyncGenerator

from fastapi import APIRouter, Depends, Header
from fastapi.responses import StreamingResponse
from langchain_core.messages import HumanMessage, SystemMessage
from pydantic import BaseModel

from ..agent.graph import get_agent
from ..auth import bearer_from_header, get_current_user_id
from ..db import get_db
from ..llm import build_chat_model, fetch_model_config

router = APIRouter(prefix="/agent", tags=["agent"])


class SearchRequest(BaseModel):
    prompt: str


_SUMMARY_SYSTEM = (
    "You are a helpful job-search copilot. Given the user's request and a list of "
    "matched jobs (with match scores), write a short, friendly summary highlighting "
    "the best matches and why, and one tip to improve their chances. Be concise."
)


def _sse(event: str, data: dict | str) -> str:
    payload = data if isinstance(data, str) else json.dumps(data)
    return f"event: {event}\ndata: {payload}\n\n"


async def _load_resume(user_id: str) -> dict:
    db = get_db()
    doc = await db.resumes.find_one({"userId": user_id}, sort=[("createdAt", -1)])
    if not doc:
        return {"embedding": [], "skills": []}
    return {"embedding": doc.get("embedding", []), "skills": doc.get("skills", [])}


@router.post("/search")
async def agent_search(
    body: SearchRequest,
    authorization: str | None = Header(default=None),
    user_id: str = Depends(get_current_user_id),
):
    token = bearer_from_header(authorization)

    async def event_stream() -> AsyncGenerator[str, None]:
        yield _sse("status", {"message": "Understanding your request..."})

        # Build the user's runtime LLM (BYO key). Falls back to None if unset.
        llm = None
        llm_stream = None
        try:
            config = await fetch_model_config(user_id)
            llm = build_chat_model(config, streaming=False)
            llm_stream = build_chat_model(config, streaming=True)
        except Exception:
            yield _sse(
                "status",
                {"message": "No model configured - using keyword search without AI summary."},
            )

        resume = await _load_resume(user_id)

        yield _sse("status", {"message": "Searching jobs..."})
        agent = get_agent()
        state = {
            "prompt": body.prompt,
            "token": token,
            "resume_embedding": resume["embedding"],
            "resume_skills": resume["skills"],
            "llm": llm,
        }
        try:
            final_state = await agent.ainvoke(state)
        except Exception as exc:
            yield _sse("error", {"message": f"Search failed: {exc}"})
            return

        results = final_state.get("results", [])
        yield _sse("status", {"message": f"Found {len(results)} jobs. Ranking by fit..."})
        yield _sse("results", {"count": len(results), "jobs": results})

        # Stream a natural-language summary token-by-token if an LLM is available.
        if llm_stream is not None and results:
            top = [
                {
                    "title": j.get("title"),
                    "company": j.get("company"),
                    "matchScore": j.get("matchScore"),
                }
                for j in results[:8]
            ]
            prompt = (
                f"User request: {body.prompt}\n\nTop matches: {json.dumps(top)}"
            )
            try:
                async for chunk in llm_stream.astream(
                    [SystemMessage(content=_SUMMARY_SYSTEM), HumanMessage(content=prompt)]
                ):
                    text = chunk.content if hasattr(chunk, "content") else str(chunk)
                    if text:
                        yield _sse("summary", {"delta": text})
            except Exception:
                pass

        yield _sse("done", {"message": "complete"})

    return StreamingResponse(
        event_stream(),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
    )
