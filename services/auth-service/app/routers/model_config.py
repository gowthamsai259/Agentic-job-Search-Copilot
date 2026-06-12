from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, status

from ..db import get_db
from ..deps import get_current_user_id
from ..schemas import ModelConfigIn, ModelConfigOut, ModelConfigResolved
from ..security import decrypt_secret, encrypt_secret, mask_secret

router = APIRouter(prefix="/model-config", tags=["model-config"])


def _to_out(doc: dict) -> ModelConfigOut:
    api_key = decrypt_secret(doc["apiKeyEncrypted"])
    return ModelConfigOut(
        provider=doc["provider"],
        model=doc["model"],
        api_key_masked=mask_secret(api_key),
    )


@router.get("", response_model=ModelConfigOut)
async def get_config(user_id: str = Depends(get_current_user_id)) -> ModelConfigOut:
    doc = await get_db().model_configs.find_one({"userId": user_id})
    if not doc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="No model config set"
        )
    return _to_out(doc)


@router.put("", response_model=ModelConfigOut)
async def upsert_config(
    body: ModelConfigIn, user_id: str = Depends(get_current_user_id)
) -> ModelConfigOut:
    doc = {
        "userId": user_id,
        "provider": body.provider,
        "model": body.model,
        "apiKeyEncrypted": encrypt_secret(body.api_key),
        "updatedAt": datetime.now(timezone.utc),
    }
    await get_db().model_configs.update_one(
        {"userId": user_id}, {"$set": doc}, upsert=True
    )
    return _to_out(doc)


@router.delete("", status_code=status.HTTP_204_NO_CONTENT)
async def delete_config(user_id: str = Depends(get_current_user_id)) -> None:
    await get_db().model_configs.delete_one({"userId": user_id})
    return None


@router.get("/{user_id}/resolved", response_model=ModelConfigResolved, include_in_schema=False)
async def resolve_config(user_id: str) -> ModelConfigResolved:
    """Internal endpoint for the Agent Service to obtain the decrypted key.

    Intended to be reachable only inside the cluster network.
    """
    doc = await get_db().model_configs.find_one({"userId": user_id})
    if not doc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="No model config set"
        )
    return ModelConfigResolved(
        provider=doc["provider"],
        model=doc["model"],
        api_key=decrypt_secret(doc["apiKeyEncrypted"]),
    )
