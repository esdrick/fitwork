from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import OAuth2PasswordRequestForm
from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession

from app.infrastructure.database import get_db
from app.infrastructure.security import get_current_active_user
from app.application.services.auth_service import AuthService
from app.application.dto.auth_dto import UserCreate, UserLogin, UserResponse, Token, UserUpdate
from app.domain.user import User


class DeleteAccountRequest(BaseModel):
    password: str

router = APIRouter(prefix="/auth", tags=["authentication"])


@router.post("/register", response_model=UserResponse, status_code=status.HTTP_201_CREATED)
async def register(
    user_data: UserCreate,
    db: AsyncSession = Depends(get_db)
):
    """Registra un nuevo usuario en la aplicación."""
    service = AuthService(db)
    user = await service.register_user(user_data)
    return user


@router.post("/login", response_model=Token)
async def login(
    login_data: UserLogin,
    db: AsyncSession = Depends(get_db)
):
    """
    Login de usuario con JSON.
    
    Body JSON:
    - username: tu_username
    - password: tu_password
    
    Retorna JWT token para usar en Authorization: Bearer <token>
    """
    service = AuthService(db)
    result = await service.login_user(login_data)
    
    return {
        "access_token": result["access_token"],
        "token_type": result["token_type"]
    }


@router.get("/me", response_model=UserResponse)
async def get_me(current_user: User = Depends(get_current_active_user)):
    """Obtiene los datos del usuario autenticado."""
    return current_user


@router.put("/me", response_model=UserResponse)
async def update_me(
    user_data: UserUpdate,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db)
):
    """Actualiza los datos del perfil del usuario autenticado."""
    service = AuthService(db)
    user = await service.update_user(current_user, user_data)
    return user


@router.delete("/me", status_code=status.HTTP_204_NO_CONTENT)
async def delete_me(
    request: DeleteAccountRequest,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db)
):
    """Elimina la cuenta del usuario autenticado y todos sus datos. Requiere contraseña."""
    service = AuthService(db)
    await service.delete_user(current_user, request.password)


@router.post("/test-token")
async def test_token(current_user: User = Depends(get_current_active_user)):
    """Endpoint para verificar que el token funciona."""
    return {
        "message": "Token is valid",
        "user": current_user.username,
        "email": current_user.email
    }
