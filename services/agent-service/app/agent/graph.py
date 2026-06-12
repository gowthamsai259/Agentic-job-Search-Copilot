"""LangGraph job-search agent.

Pipeline: parse_intent -> search_jobs -> score_jobs -> rank.
The final natural-language summary is streamed separately by the SSE endpoint
using the same runtime LLM, so tokens reach the UI as they are produced.
"""
from __future__ import annotations

import json
from typing import Any, List, Optional, TypedDict

from langchain_core.messages import HumanMessage, SystemMessage
from langgraph.graph import END, START, StateGraph

from ..job_client import search_jobs
from ..scoring import quick_match

_INTENT_SYSTEM = (
    "Extract job-search parameters from the user's request. Return strict JSON "
    'with keys: "query" (string of role/keywords), "location" (string or null), '
    '"remote" (boolean or null), "tags" (array of strings). JSON only.'
)


class AgentState(TypedDict, total=False):
    prompt: str
    token: str
    resume_embedding: List[float]
    resume_skills: List[str]
    llm: Any
    search_params: dict
    jobs: List[dict]
    results: List[dict]


def _strip_fences(text: str) -> str:
    text = text.strip()
    if text.startswith("```"):
        text = text.split("\n", 1)[-1]
        if text.endswith("```"):
            text = text.rsplit("```", 1)[0]
    return text.strip()


async def parse_intent(state: AgentState) -> AgentState:
    llm = state.get("llm")
    prompt = state["prompt"]
    params = {"query": prompt, "remote": None, "location": None, "tags": []}
    if llm is not None:
        try:
            resp = await llm.ainvoke(
                [SystemMessage(content=_INTENT_SYSTEM), HumanMessage(content=prompt)]
            )
            content = _strip_fences(
                resp.content if hasattr(resp, "content") else str(resp)
            )
            parsed = json.loads(content)
            params = {
                "query": parsed.get("query") or prompt,
                "location": parsed.get("location"),
                "remote": parsed.get("remote"),
                "tags": parsed.get("tags") or [],
            }
        except Exception:
            pass
    params["limit"] = 30
    return {"search_params": params}


async def search_node(state: AgentState) -> AgentState:
    params = state.get("search_params", {"query": state["prompt"]})
    jobs = await search_jobs(state["token"], params)
    return {"jobs": jobs}


async def score_node(state: AgentState) -> AgentState:
    jobs = state.get("jobs", [])
    resume_embedding = state.get("resume_embedding") or []
    resume_skills = state.get("resume_skills") or []
    scored = []
    for job in jobs:
        jd_text = f"{job.get('title', '')} {' '.join(job.get('tags', []))} {job.get('description', '')}"
        if resume_embedding:
            match = quick_match(resume_embedding, resume_skills, jd_text)
            job = {**job, "matchScore": match["score"], "matchedSkills": match["matched_skills"], "missingSkills": match["missing_skills"]}
        else:
            job = {**job, "matchScore": None}
        scored.append(job)
    return {"jobs": scored}


async def rank_node(state: AgentState) -> AgentState:
    jobs = state.get("jobs", [])
    ranked = sorted(
        jobs, key=lambda j: (j.get("matchScore") is not None, j.get("matchScore") or 0), reverse=True
    )
    return {"results": ranked}


def build_agent_graph():
    graph = StateGraph(AgentState)
    graph.add_node("parse_intent", parse_intent)
    graph.add_node("search_jobs", search_node)
    graph.add_node("score_jobs", score_node)
    graph.add_node("rank", rank_node)
    graph.add_edge(START, "parse_intent")
    graph.add_edge("parse_intent", "search_jobs")
    graph.add_edge("search_jobs", "score_jobs")
    graph.add_edge("score_jobs", "rank")
    graph.add_edge("rank", END)
    return graph.compile()


_compiled = None


def get_agent():
    global _compiled
    if _compiled is None:
        _compiled = build_agent_graph()
    return _compiled
