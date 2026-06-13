from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession
from pydantic import BaseModel
from typing import Literal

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


class ChatResponse(BaseModel):
    response: str
    actions: list = []


@router.post("/insight", response_model=ChatResponse)
async def get_insight(
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    service = CoachService(db)
    response = await service.get_proactive_insight(user=current_user)
    return ChatResponse(response=response)


@router.post("/chat", response_model=ChatResponse)
async def chat(
    request: ChatRequest,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    service = CoachService(db)
    response, actions = await service.chat(
        user=current_user,
        message=request.message,
        history=[m.model_dump() for m in request.history],
    )
    return ChatResponse(response=response, actions=actions)
