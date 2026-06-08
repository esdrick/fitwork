from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, delete as sql_delete
from fastapi import HTTPException, status
from datetime import timedelta

from app.domain.user import User
from app.domain.workout import Workout
from app.domain.routine import Routine
from app.domain.nutrition import Meal, BodyWeight, NutritionGoals
from app.domain.exercise import Exercise
from app.application.dto.auth_dto import UserCreate, UserLogin, UserUpdate
from app.infrastructure.security import (
    get_password_hash,
    verify_password,
    create_access_token,
    ACCESS_TOKEN_EXPIRE_MINUTES
)


class AuthService:
    def __init__(self, db: AsyncSession):
        self.db = db

    async def register_user(self, user_data: UserCreate) -> User:
        """Registra un nuevo usuario."""
        # Verificar si el email ya existe
        result = await self.db.execute(select(User).where(User.email == user_data.email))
        if result.scalar_one_or_none():
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Email already registered"
            )

        # Verificar si el username ya existe
        result = await self.db.execute(select(User).where(User.username == user_data.username))
        if result.scalar_one_or_none():
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Username already taken"
            )

        # Crear usuario
        hashed_password = get_password_hash(user_data.password)
        user = User(
            email=user_data.email,
            username=user_data.username,
            hashed_password=hashed_password,
            full_name=user_data.full_name
        )

        self.db.add(user)
        await self.db.commit()
        await self.db.refresh(user)
        return user

    async def authenticate_user(self, login_data: UserLogin) -> User:
        """Autentica un usuario con username y password."""
        result = await self.db.execute(
            select(User).where(User.username == login_data.username)
        )
        user = result.scalar_one_or_none()

        if not user:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Incorrect username or password",
                headers={"WWW-Authenticate": "Bearer"},
            )

        if not verify_password(login_data.password, user.hashed_password):
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Incorrect username or password",
                headers={"WWW-Authenticate": "Bearer"},
            )

        return user

    async def login_user(self, login_data: UserLogin) -> dict:
        """Login de usuario, retorna token y datos."""
        user = await self.authenticate_user(login_data)

        access_token_expires = timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
        access_token = create_access_token(
            data={"sub": user.username}, expires_delta=access_token_expires
        )

        return {
            "access_token": access_token,
            "token_type": "bearer",
            "user": user
        }

    async def update_user(self, user: User, data: UserUpdate) -> User:
        """Actualiza los datos del perfil del usuario."""
        if data.current_password is not None or data.new_password is not None:
            if not data.current_password or not data.new_password:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="Debes proporcionar la contrasena actual y la nueva"
                )
            if not verify_password(data.current_password, user.hashed_password):
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="La contrasena actual es incorrecta"
                )
            user.hashed_password = get_password_hash(data.new_password)

        if data.email is not None and data.email != user.email:
            result = await self.db.execute(select(User).where(User.email == data.email))
            if result.scalar_one_or_none():
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="Ese email ya esta en uso"
                )
            user.email = data.email

        if data.full_name is not None:
            user.full_name = data.full_name
        if data.age is not None:
            user.age = data.age
        if data.height_cm is not None:
            user.height_cm = data.height_cm
        if data.onboarding_completed is not None:
            user.onboarding_completed = data.onboarding_completed

        await self.db.commit()
        await self.db.refresh(user)
        return user

    async def delete_user(self, user: User, password: str) -> None:
        """Elimina la cuenta y todos sus datos. Requiere contraseña para confirmar."""
        if not verify_password(password, user.hashed_password):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Contraseña incorrecta"
            )

        username = user.username

        # Workouts cascade a workout_exercises → sets via ORM
        workouts = (await self.db.execute(select(Workout).where(Workout.user_id == username))).scalars().all()
        for w in workouts:
            await self.db.delete(w)
        await self.db.flush()

        # Meals cascade a meal_foods via ORM
        meals = (await self.db.execute(select(Meal).where(Meal.user_id == username))).scalars().all()
        for m in meals:
            await self.db.delete(m)
        await self.db.flush()

        # Routines (cascade maneja la tabla de asociación routine_exercises)
        routines = (await self.db.execute(select(Routine).where(Routine.user_id == username))).scalars().all()
        for r in routines:
            await self.db.delete(r)
        await self.db.flush()

        # Tablas simples: bulk delete
        await self.db.execute(sql_delete(BodyWeight).where(BodyWeight.user_id == username))
        await self.db.execute(sql_delete(NutritionGoals).where(NutritionGoals.user_id == username))
        await self.db.execute(
            sql_delete(Exercise).where(Exercise.created_by == username, Exercise.is_system == False)
        )

        await self.db.delete(user)
        await self.db.commit()

    async def get_user_by_username(self, username: str) -> User | None:
        """Obtiene un usuario por username."""
        result = await self.db.execute(select(User).where(User.username == username))
        return result.scalar_one_or_none()
