from typing import Any, Dict, List, Literal, Optional

from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.config import Settings, get_settings
from app.core.rate_limit import rate_limit_guard
from app.db.session import get_db
from app.models.user import User
from app.services import ai_assistant_service

router = APIRouter()


class AiChatRequest(BaseModel):
    message: str = Field(..., min_length=1, max_length=2000)
    conversation_id: Optional[int] = None
    language: Literal["auto", "en", "ta"] = "auto"
    include_my_records_locally: bool = True
    use_external_ai: bool = True


@router.get("/status", summary="Inspect AI Land Assistant configuration without exposing API secrets")
def get_ai_status(
    _current_user: User = Depends(get_current_user),
    settings: Settings = Depends(get_settings),
) -> Dict[str, Any]:
    key_configured = bool((settings.gemini_api_key or "").strip())
    return {
        "external_ai_configured": key_configured and settings.ai_external_enabled,
        "provider_name": "Google Gemini Developer API" if key_configured else "Offline Verified TN/India RAG",
        "model": settings.gemini_model if key_configured else "local-rag-v1",
        "offline_rag_ready": True,
        "privacy_mode": "strict_local_private_records",
        "external_private_data_policy": "never_sent_without_explicit_consent",
        "supported_languages": ["en", "ta"],
    }


@router.get("/sources", summary="List verified Tamil Nadu and India authoritative land sources")
def get_ai_sources(_current_user: User = Depends(get_current_user)) -> List[Dict[str, Any]]:
    return ai_assistant_service.list_all_sources()


@router.get("/conversations", summary="List authenticated user's AI Land Assistant conversations")
def list_conversations(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> List[Dict[str, Any]]:
    return ai_assistant_service.list_user_conversations(db, current_user)


@router.get("/conversations/{conversation_id}", summary="Get a single AI Land Assistant conversation")
def get_conversation(
    conversation_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    return ai_assistant_service.get_user_conversation(db, current_user, conversation_id)


@router.delete("/conversations/{conversation_id}", summary="Delete a user's AI conversation")
def delete_conversation(
    conversation_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Dict[str, Any]:
    ai_assistant_service.delete_user_conversation(db, current_user, conversation_id)
    return {"deleted_conversation_id": conversation_id}


@router.post(
    "/chat",
    summary="Ask the LandTrace AI Assistant (strictly privacy-isolated local records + grounded TN/India RAG)",
    dependencies=[Depends(rate_limit_guard("ai", 30))],
)
async def chat_with_assistant(
    payload: AiChatRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> Dict[str, Any]:
    return await ai_assistant_service.handle_ai_chat(
        db,
        current_user=current_user,
        settings=settings,
        message_text=payload.message,
        conversation_id=payload.conversation_id,
        language=payload.language,
        include_my_records_locally=payload.include_my_records_locally,
        use_external_ai=payload.use_external_ai,
    )
