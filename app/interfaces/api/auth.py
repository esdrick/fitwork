import os
import logging
import httpx
from fastapi import APIRouter, Depends, status, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession

logger = logging.getLogger(__name__)

from app.infrastructure.database import get_db
from app.infrastructure.security import get_current_active_user
from app.application.services.auth_service import AuthService
from app.application.dto.auth_dto import UserResponse, UserUpdate
from app.domain.user import User

SUPABASE_URL = os.getenv("SUPABASE_URL")
SUPABASE_SERVICE_ROLE_KEY = os.getenv("SUPABASE_SERVICE_ROLE_KEY")

router = APIRouter(prefix="/auth", tags=["authentication"])


@router.get("/check-username")
async def check_username(username: str, db: AsyncSession = Depends(get_db)):
    from sqlalchemy import select
    from app.domain.user import User as UserModel
    result = await db.execute(select(UserModel).where(UserModel.username == username))
    return {"available": result.scalar_one_or_none() is None}


@router.get("/check-email")
async def check_email(email: str, db: AsyncSession = Depends(get_db)):
    from sqlalchemy import select, func
    from app.domain.user import User as UserModel
    clean_email = email.strip().lower()
    result = await db.execute(select(UserModel).where(func.lower(UserModel.email) == clean_email))
    return {"exists": result.scalar_one_or_none() is not None}


@router.get("/me", response_model=UserResponse)
async def get_me(current_user: User = Depends(get_current_active_user)):
    return current_user


@router.put("/me", response_model=UserResponse)
async def update_me(
    user_data: UserUpdate,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    service = AuthService(db)
    return await service.update_user(current_user, user_data)


@router.delete("/me", status_code=status.HTTP_204_NO_CONTENT)
async def delete_me(
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    user_id = current_user.id
    service = AuthService(db)
    await service.delete_user(current_user)
    async with httpx.AsyncClient() as client:
        resp = await client.delete(
            f"{SUPABASE_URL}/auth/v1/admin/users/{user_id}",
            headers={
                "Authorization": f"Bearer {SUPABASE_SERVICE_ROLE_KEY}",
                "apikey": SUPABASE_SERVICE_ROLE_KEY,
            },
        )
    logger.warning("Supabase delete user %s: %s %s", user_id, resp.status_code, resp.text)
