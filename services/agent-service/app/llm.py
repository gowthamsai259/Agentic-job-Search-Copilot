"""Builds a LangChain chat model at runtime from the user's stored model config.

The decrypted key is fetched from the Auth Service's internal resolve endpoint,
so per-user inference cost stays on the user.
"""
from __future__ import annotations

import httpx
from fastapi import HTTPException, status

from .config import get_settings


async def fetch_model_config(user_id: str) -> dict:
    settings = get_settings()
    url = f"{settings.auth_service_url}/model-config/{user_id}/resolved"
    async with httpx.AsyncClient(timeout=10) as client:
        resp = await client.get(url)
    if resp.status_code == 404:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No model selected. Configure a model + API key first.",
        )
    resp.raise_for_status()
    return resp.json()


def build_chat_model(config: dict, *, streaming: bool = False, temperature: float = 0.2):
    provider = config["provider"]
    model = config["model"]
    api_key = config["api_key"]

    if provider == "openai":
        from langchain_openai import ChatOpenAI

        return ChatOpenAI(
            model=model, api_key=api_key, temperature=temperature, streaming=streaming
        )
    if provider == "anthropic":
        from langchain_anthropic import ChatAnthropic

        return ChatAnthropic(
            model=model, api_key=api_key, temperature=temperature, streaming=streaming
        )
    if provider == "gemini":
        from langchain_google_genai import ChatGoogleGenerativeAI

        return ChatGoogleGenerativeAI(
            model=model, google_api_key=api_key, temperature=temperature
        )
    raise HTTPException(
        status_code=status.HTTP_400_BAD_REQUEST,
        detail=f"Unsupported provider: {provider}",
    )
