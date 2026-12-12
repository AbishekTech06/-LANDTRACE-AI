import logging
from typing import Any, Dict, List, Optional

import httpx
from fastapi import HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.config import Settings
from app.models.ai_assistant import AiConversation, AiMessage
from app.models.governance import Notification
from app.models.land import LandDocument, LandRecord
from app.models.user import User
from app.services.ai_knowledge_base import (
    DISCLAIMER_EN,
    DISCLAIMER_TA,
    VERIFIED_KNOWLEDGE_BASE,
    detect_query_language,
    retrieve_relevant_topics,
    try_compute_area_conversion,
)

logger = logging.getLogger("landtrace.ai")


def _wants_personal_records(query: str) -> bool:
    lowered = query.lower()
    triggers = [
        "my land", "my record", "my parcel", "my document", "my patta", "my survey",
        "my upload", "my application", "my status", "my notifications", "how many record",
        "what records", "show my", "document #", "record #", "uploaded file",
        "ocr text", "extracted text", "என் நில", "என் பதிவு", "என் ஆவணம்", "எனது",
        "ஆவணம் #", "பதிவு #",
    ]
    return any(tok in lowered for tok in triggers)


def _build_local_private_records_summary(
    db: Session, *, current_user: User, lang: str
) -> tuple[bool, Optional[str]]:
    """Query strictly current_user's PostgreSQL records locally; NEVER transmitted externally."""
    records = list(
        db.scalars(
            select(LandRecord)
            .where(
                LandRecord.owner_id == current_user.id,
                LandRecord.is_synthetic_demo.is_(False),
                LandRecord.verification_status != "archived_merged",
            )
            .order_by(LandRecord.updated_at.desc())
            .limit(8)
        ).all()
    )
    docs = list(
        db.scalars(
            select(LandDocument)
            .where(LandDocument.uploaded_by_id == current_user.id)
            .order_by(LandDocument.uploaded_at.desc())
            .limit(8)
        ).all()
    )
    unread_notif = (
        db.scalar(
            select(func.count(Notification.id)).where(
                Notification.user_id == current_user.id,
                Notification.is_read.is_(False),
            )
        )
        or 0
    )

    lines: List[str] = []
    if lang == "ta":
        lines.append("### உங்கள் LandTrace AI பதிவுகள் (உள்ளூர் தரவுத்தளம் மட்டுமே — வெளியிடம் அனுப்பப்படவில்லை)")
        lines.append(f"- மொத்த நிலப் பதிவுகள்: **{len(records)}** | பதிவேற்றிய ஆவணங்கள்: **{len(docs)}** | படிக்காத அறிவிப்புகள்: **{unread_notif}**")
        if records:
            for r in records[:5]:
                lines.append(
                    f"  - சர்வே `{r.survey_number}` ({r.village}, {r.district}) — {r.extent_acres} ஏக்கர் — நிலை: `{r.verification_status}`"
                )
        else:
            lines.append("  - தற்போது உங்களிடம் நிலப் பதிவுகள் இல்லை. Citizen Portfolio வழியாக புதிய பதிவைச் சேர்க்கலாம்.")
        if docs:
            for d in docs[:5]:
                lines.append(
                    f"  - ஆவணம் #{d.id}: `{d.original_filename or d.file_name}` (`{d.predicted_document_type or d.document_type}`) — OCR: `{d.processing_status}`, சரிபார்ப்பு: `{d.review_status}`"
                )
    else:
        lines.append("### Your LandTrace AI Records (Private — Processed Locally Only)")
        lines.append(
            f"- Active Land Records: **{len(records)}** | Uploaded Documents: **{len(docs)}** | Unread Notifications: **{unread_notif}**"
        )
        if records:
            for r in records[:5]:
                lines.append(
                    f"  - Survey `{r.survey_number}` ({r.village}, {r.district}) — {r.extent_acres} ac — Status: `{r.verification_status}`"
                )
        else:
            lines.append("  - No personal land records found yet. You can add one from **Citizen Portfolio** or **Land Records**.")
        if docs:
            for d in docs[:5]:
                lines.append(
                    f"  - Document #{d.id}: `{d.original_filename or d.file_name}` (`{d.predicted_document_type or d.document_type}`) — OCR: `{d.processing_status}`, Review: `{d.review_status}`"
                )

    return True, "\n".join(lines)


async def _call_gemini_general_knowledge(
    *,
    query: str,
    topics: List[Dict[str, Any]],
    lang: str,
    settings: Settings,
) -> Optional[str]:
    """Call Google Gemini API ONLY with public RAG context & sanitized question (never user DB data)."""
    api_key = (settings.gemini_api_key or "").strip()
    if not api_key or not settings.ai_external_enabled:
        return None

    context_blocks = []
    for t in topics:
        context_blocks.append(
            f"Source: {t['title']} ({t['authority']}, {t['url']}, verified {t['retrieved_date']})\n"
            f"Reference: {t['en_summary']}"
        )

    lang_instruction = (
        "Respond clearly in simple Tamil (தமிழ்), keeping key Tamil Nadu land terms (Patta/பட்டா, Chitta/சிட்டா, FMB, EC/வில்லங்கம்) easy to understand."
        if lang == "ta"
        else "Respond clearly in simple, plain English suitable for a first-time landholder."
    )

    system_prompt = (
        "You are LandTrace AI Assistant, a helpful educational guide on Indian and Tamil Nadu land terminology, "
        "unit conversions, document types (Patta, Chitta, Adangal, FMB, EC), and using the LandTrace AI workspace.\n"
        "STRICT RULES:\n"
        "1. Ground general land answers in the provided official Tamil Nadu / India reference excerpts below.\n"
        "2. NEVER invent government stamp duty percentages, registration fees, statutory penalties, court rulings, or ownership claims.\n"
        "3. If a detail is uncertain or varies locally (such as exact Taluk mutation wait times or local fees), say so honestly.\n"
        "4. You are NOT a lawyer, surveyor, registrar, or government authority.\n"
        "5. Notice: Never ask for or claim access to private user records here — private records are summarized separately inside our local backend.\n"
        f"6. {lang_instruction}"
    )

    user_prompt = (
        f"OFFICIAL PUBLIC REFERENCE EXCERPTS:\n\n" + "\n\n---\n\n".join(context_blocks) + f"\n\nUSER QUESTION:\n{query}"
    )

    endpoint = (
        f"https://generativelanguage.googleapis.com/v1beta/models/{settings.gemini_model}:generateContent"
    )
    payload = {
        "system_instruction": {"parts": [{"text": system_prompt}]},
        "contents": [{"role": "user", "parts": [{"text": user_prompt}]}],
        "generationConfig": {"temperature": 0.2, "maxOutputTokens": 1200},
    }

    try:
        async with httpx.AsyncClient(timeout=settings.ai_timeout_seconds) as client:
            resp = await client.post(
                endpoint,
                headers={"Content-Type": "application/json", "x-goog-api-key": api_key},
                json=payload,
            )
        if resp.status_code != 200:
            logger.warning("Gemini API returned non-200 status %s; using offline RAG fallback.", resp.status_code)
            return None
        data = resp.json()
        candidates = data.get("candidates") or []
        if not candidates:
            return None
        parts = (candidates[0].get("content") or {}).get("parts") or []
        text = "".join(str(p.get("text", "")) for p in parts).strip()
        return text or None
    except Exception as exc:
        logger.warning("Gemini API request failed (%s); falling back to offline RAG.", type(exc).__name__)
        return None


def _build_offline_general_answer(
    *, query: str, topics: List[Dict[str, Any]], lang: str
) -> str:
    summary_key = "ta_summary" if lang == "ta" else "en_summary"
    heading = (
        "### பொது நில அறிவுத் தகவல் (நம்பகமான அரசு ஆதாரங்கள்)"
        if lang == "ta"
        else "### General Land Reference Knowledge (Official Sources)"
    )
    sections = [heading]
    for topic in topics:
        sections.append(f"**{topic['title']}**\n{topic[summary_key]}")
    if lang == "ta":
        sections.append(
            "*குறிப்பு: தற்போது வெளிப்புற AI இணைப்பு இன்றி ஆஃப்லைன் சரிபார்க்கப்பட்ட அறிவுத் தளத்திலிருந்து பதிலளிக்கப்படுகிறது.*"
        )
    else:
        sections.append(
            "*Answered using LandTrace AI's verified offline official-source knowledge base (zero external data transmitted).*"
        )
    return "\n\n".join(sections)


def serialize_conversation(db: Session, conv: AiConversation) -> Dict[str, Any]:
    msgs = list(
        db.scalars(
            select(AiMessage)
            .where(AiMessage.conversation_id == conv.id)
            .order_by(AiMessage.id.asc())
        ).all()
    )
    return {
        "id": conv.id,
        "title": conv.title,
        "language": conv.language,
        "created_at": conv.created_at.isoformat(),
        "updated_at": conv.updated_at.isoformat(),
        "messages": [
            {
                "id": m.id,
                "role": m.role,
                "content": m.content,
                "provider_used": m.provider_used,
                "source_references": m.source_references,
                "private_records_used": m.private_records_used,
                "private_consent_granted": m.private_consent_granted,
                "created_at": m.created_at.isoformat(),
            }
            for m in msgs
        ],
    }


def list_user_conversations(db: Session, current_user: User) -> List[Dict[str, Any]]:
    rows = list(
        db.scalars(
            select(AiConversation)
            .where(AiConversation.user_id == current_user.id)
            .order_by(AiConversation.updated_at.desc())
            .limit(30)
        ).all()
    )
    return [
        {
            "id": c.id,
            "title": c.title,
            "language": c.language,
            "created_at": c.created_at.isoformat(),
            "updated_at": c.updated_at.isoformat(),
        }
        for c in rows
    ]


def get_user_conversation(
    db: Session, current_user: User, conversation_id: int
) -> Dict[str, Any]:
    conv = db.get(AiConversation, conversation_id)
    if conv is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Conversation not found.")
    if conv.user_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You are not authorized to view another user's assistant conversation.",
        )
    return serialize_conversation(db, conv)


def delete_user_conversation(db: Session, current_user: User, conversation_id: int) -> None:
    conv = db.get(AiConversation, conversation_id)
    if conv is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Conversation not found.")
    if conv.user_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You are not authorized to delete another user's assistant conversation.",
        )
    db.delete(conv)
    db.commit()


async def handle_ai_chat(
    db: Session,
    *,
    current_user: User,
    settings: Settings,
    message_text: str,
    conversation_id: Optional[int] = None,
    language: str = "auto",
    include_my_records_locally: bool = True,
    use_external_ai: bool = True,
) -> Dict[str, Any]:
    cleaned_query = message_text.strip()
    if not cleaned_query:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Question text cannot be empty.",
        )

    lang = detect_query_language(cleaned_query, language)
    if conversation_id is not None:
        conv = db.get(AiConversation, conversation_id)
        if conv is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Conversation not found.")
        if conv.user_id != current_user.id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Cannot post into another user's conversation.",
            )
    else:
        conv = AiConversation(
            user_id=current_user.id,
            title=cleaned_query[:80],
            language=lang,
        )
        db.add(conv)
        db.flush()

    user_msg = AiMessage(
        conversation_id=conv.id,
        role="user",
        content=cleaned_query,
        provider_used="user_input",
        source_references=[],
        private_records_used=False,
        private_consent_granted=False,
    )
    db.add(user_msg)

    topics = retrieve_relevant_topics(cleaned_query)
    unit_answer = try_compute_area_conversion(cleaned_query, lang=lang)

    # STRICT PRIVACY BOUNDARY: private records are queried & formatted ONLY inside our local backend
    private_used = False
    private_section: Optional[str] = None
    if include_my_records_locally and _wants_personal_records(cleaned_query):
        private_used, private_section = _build_local_private_records_summary(
            db, current_user=current_user, lang=lang
        )

    # External AI receives ONLY sanitized general knowledge question + public government RAG excerpts
    provider_used = "offline_rag"
    general_text: Optional[str] = None
    if use_external_ai and not private_used:
        # When querying purely general knowledge, optionally enrich with Gemini API
        general_text = await _call_gemini_general_knowledge(
            query=cleaned_query,
            topics=topics,
            lang=lang,
            settings=settings,
        )
        if general_text:
            provider_used = "gemini_api"
    elif use_external_ai and private_used:
        # Never transmit user question if it contains personal details; only use offline RAG or clean topic
        general_text = None

    if not general_text:
        general_text = _build_offline_general_answer(query=cleaned_query, topics=topics, lang=lang)

    parts: List[str] = []
    if unit_answer:
        parts.append(unit_answer)
    if private_section:
        parts.append(private_section)
    parts.append(general_text)

    disclaimer = DISCLAIMER_TA if lang == "ta" else DISCLAIMER_EN
    parts.append(f"---\n*{disclaimer}*")

    source_refs = [
        {
            "title": t["title"],
            "authority": t["authority"],
            "url": t["url"],
            "retrieved_date": t["retrieved_date"],
        }
        for t in topics
    ]

    assistant_msg = AiMessage(
        conversation_id=conv.id,
        role="assistant",
        content="\n\n".join(parts),
        provider_used=provider_used,
        source_references=source_refs,
        private_records_used=private_used,
        private_consent_granted=False,
    )
    db.add(assistant_msg)
    db.commit()
    db.refresh(conv)
    db.refresh(user_msg)
    db.refresh(assistant_msg)

    return {
        "conversation_id": conv.id,
        "conversation_title": conv.title,
        "language": lang,
        "provider_used": provider_used,
        "private_records_processed_locally_only": private_used,
        "external_ai_received_private_data": False,
        "disclaimer": disclaimer,
        "user_message": {
            "id": user_msg.id,
            "role": "user",
            "content": user_msg.content,
            "created_at": user_msg.created_at.isoformat(),
        },
        "assistant_message": {
            "id": assistant_msg.id,
            "role": "assistant",
            "content": assistant_msg.content,
            "provider_used": assistant_msg.provider_used,
            "source_references": assistant_msg.source_references,
            "private_records_used": assistant_msg.private_records_used,
            "created_at": assistant_msg.created_at.isoformat(),
        },
    }


def list_all_sources() -> List[Dict[str, Any]]:
    return [
        {
            "id": item["id"],
            "title": item["title"],
            "authority": item["authority"],
            "url": item["url"],
            "retrieved_date": item["retrieved_date"],
        }
        for item in VERIFIED_KNOWLEDGE_BASE
    ]
