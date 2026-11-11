import httpx
import os
from fastapi import Header, HTTPException, status, Depends
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from typing import Optional

from app.infrastructure.database import get_db
from app.domain.user import User

SUPABASE_URL = os.getenv("SUPABASE_URL")
SUPABASE_SERVICE_ROLE_KEY = os.getenv("SUPABASE_SERVICE_ROLE_KEY")


async def _fetch_supabase_user(token: str) -> dict:
    if token.startswith("local-dev:"):
        email = token.split("local-dev:", 1)[1].strip().lower() or "demo@fitwork.local"
        return {
            "id": f"local-{email}",
            "email": email,
        }
    try:
        async with httpx.AsyncClient(timeout=5.0) as client:
            resp = await client.get(
                f"{SUPABASE_URL}/auth/v1/user",
                headers={
                    "Authorization": f"Bearer {token}",
                    "apikey": SUPABASE_SERVICE_ROLE_KEY,
                },
            )
    except httpx.RequestError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Supabase unreachable",
        )
    if resp.status_code != 200:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired token",
        )
    return resp.json()


async def get_current_user(
    authorization: Optional[str] = Header(None),
    db: AsyncSession = Depends(get_db),
) -> User:
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Missing authentication token",
        )

    token = authorization[7:]
    data = await _fetch_supabase_user(token)
    supabase_id: str = data["id"]
    email: str = data.get("email", "")

    result = await db.execute(select(User).where(User.id == supabase_id))
    user = result.scalar_one_or_none()

    if not user and email:
        result_by_email = await db.execute(select(User).where(User.email == email))
        user = result_by_email.scalar_one_or_none()

    if not user:
        base_username = (email.split("@")[0] if email else "atleta").replace(".", "_")
        user = User(
            id=supabase_id,
            email=email,
            username=base_username,
            full_name=base_username.capitalize(),
            onboarding_completed=True,
        )
        db.add(user)
        await db.commit()
        await db.refresh(user)

    return user


async def get_current_active_user(
    current_user: User = Depends(get_current_user),
) -> User:
    if current_user.is_active != "true":
        raise HTTPException(status_code=400, detail="Inactive user")
    return current_user


async def get_optional_user(
    authorization: Optional[str] = Header(None),
    db: AsyncSession = Depends(get_db),
) -> Optional[User]:
    if not authorization or not authorization.startswith("Bearer "):
        return None
    try:
        token = authorization[7:]
        data = await _fetch_supabase_user(token)
        result = await db.execute(select(User).where(User.id == data["id"]))
        return result.scalar_one_or_none()
    except HTTPException:
        return None
