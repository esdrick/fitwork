from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from pydantic import BaseModel
from typing import Literal, Optional, Any
import json
from datetime import datetime

from app.infrastructure.database import get_db
from app.infrastructure.security import get_current_active_user
from app.application.services.coach_service import CoachService
from app.domain.user import User


router = APIRouter(prefix="/coach", tags=["coach"])


class ChatMessage(BaseModel):
    role: Literal["user", "assistant"]
    content: str


class ChatRequest(BaseModel):
    message: str
    history: list[ChatMessage] = []
    conversation_id: Optional[int] = None


class ChatResponse(BaseModel):
    response: str
    actions: list = []
    conversation_id: Optional[int] = None
    conversation_title: Optional[str] = None


class ConversationSummary(BaseModel):
    id: int
    title: str
    created_at: datetime
    updated_at: datetime
    message_count: int


class ConversationDetail(BaseModel):
    id: int
    title: str
    messages: list[Any]
    created_at: datetime
    updated_at: datetime


class CreateConversationRequest(BaseModel):
    title: Optional[str] = "Nueva conversación"


@router.post("/insight", response_model=ChatResponse)
async def get_insight(
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    service = CoachService(db)
    response = await service.get_proactive_insight(user=current_user)
    return ChatResponse(response=response)


@router.get("/conversations", response_model=list[ConversationSummary])
async def get_conversations(
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    service = CoachService(db)
    convs = await service.get_user_conversations(current_user.id)
    result = []
    for c in convs:
        count = 0
        try:
            msgs = json.loads(c.messages or "[]")
            count = len(msgs)
        except Exception:
            count = 0
        result.append(
            ConversationSummary(
                id=c.id,
                title=c.title,
                created_at=c.created_at,
                updated_at=c.updated_at,
                message_count=count,
            )
        )
    return result


@router.post("/conversations", response_model=ConversationDetail, status_code=status.HTTP_201_CREATED)
async def create_conversation(
    req: Optional[CreateConversationRequest] = None,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    service = CoachService(db)
    title = req.title if req and req.title else "Nueva conversación"
    conv = await service.create_conversation(current_user.id, title=title)
    return ConversationDetail(
        id=conv.id,
        title=conv.title,
        messages=[],
        created_at=conv.created_at,
        updated_at=conv.updated_at,
    )


@router.get("/conversations/{conversation_id}", response_model=ConversationDetail)
async def get_conversation(
    conversation_id: int,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    service = CoachService(db)
    conv = await service.get_conversation(conversation_id, current_user.id)
    if not conv:
        raise HTTPException(status_code=404, detail="Conversación no encontrada")
    
    msgs = []
    try:
        msgs = json.loads(conv.messages or "[]")
    except Exception:
        msgs = []
        
    return ConversationDetail(
        id=conv.id,
        title=conv.title,
        messages=msgs,
        created_at=conv.created_at,
        updated_at=conv.updated_at,
    )


@router.delete("/conversations/{conversation_id}")
async def delete_conversation(
    conversation_id: int,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    service = CoachService(db)
    success = await service.delete_conversation(conversation_id, current_user.id)
    if not success:
        raise HTTPException(status_code=404, detail="Conversación no encontrada")
    return {"message": "Conversación eliminada exitosamente"}


@router.post("/chat", response_model=ChatResponse)
async def chat(
    request: ChatRequest,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    service = CoachService(db)
    response, actions, conv_id, conv_title = await service.chat(
        user=current_user,
        message=request.message,
        history=[m.model_dump() for m in request.history],
        conversation_id=request.conversation_id,
    )
    return ChatResponse(
        response=response,
        actions=actions,
        conversation_id=conv_id,
        conversation_title=conv_title,
    )
