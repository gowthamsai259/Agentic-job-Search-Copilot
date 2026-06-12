from typing import Literal, Optional

from pydantic import BaseModel, EmailStr, Field

Provider = Literal["openai", "anthropic", "gemini"]


class SignupRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=6, max_length=128)


class LoginRequest(BaseModel):
    email: EmailStr
    password: str


class TokenPair(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"


class RefreshRequest(BaseModel):
    refresh_token: str


class UserOut(BaseModel):
    id: str
    email: EmailStr


class ModelConfigIn(BaseModel):
    provider: Provider
    model: str
    api_key: str = Field(min_length=8)


class ModelConfigOut(BaseModel):
    provider: Provider
    model: str
    api_key_masked: str
    has_key: bool = True


class ModelConfigResolved(BaseModel):
    """Internal-only: returns the decrypted key for the agent service."""

    provider: Provider
    model: str
    api_key: str
