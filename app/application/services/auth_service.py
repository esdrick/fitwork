from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, delete as sql_delete
from fastapi import HTTPException, status

from app.domain.user import User
from app.domain.workout import Workout
from app.domain.routine import Routine
from app.domain.nutrition import Meal, BodyWeight, NutritionGoals
from app.domain.exercise import Exercise
from app.application.dto.auth_dto import UserUpdate


class AuthService:
    def __init__(self, db: AsyncSession):
        self.db = db

    async def update_user(self, user: User, data: UserUpdate) -> User:
        if data.username is not None and data.username != user.username:
            result = await self.db.execute(select(User).where(User.username == data.username))
            if result.scalar_one_or_none():
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="Ese nombre de usuario ya está en uso",
                )
            user.username = data.username

        if data.full_name is not None:
            user.full_name = data.full_name
        if data.age is not None:
            user.age = data.age
        if data.height_cm is not None:
            user.height_cm = data.height_cm
        if data.onboarding_completed is not None:
            user.onboarding_completed = data.onboarding_completed
        if data.active_routine_id is not None:
            user.active_routine_id = data.active_routine_id
        elif 'active_routine_id' in data.model_fields_set:
            user.active_routine_id = None

        await self.db.commit()
        await self.db.refresh(user)
        return user

    async def delete_user(self, user: User) -> None:
        user_id = user.id

        workouts = (await self.db.execute(select(Workout).where(Workout.user_id == user_id))).scalars().all()
        for w in workouts:
            await self.db.delete(w)
        await self.db.flush()

        meals = (await self.db.execute(select(Meal).where(Meal.user_id == user_id))).scalars().all()
        for m in meals:
            await self.db.delete(m)
        await self.db.flush()

        routines = (await self.db.execute(select(Routine).where(Routine.user_id == user_id))).scalars().all()
        for r in routines:
            await self.db.delete(r)
        await self.db.flush()

        await self.db.execute(sql_delete(BodyWeight).where(BodyWeight.user_id == user_id))
        await self.db.execute(sql_delete(NutritionGoals).where(NutritionGoals.user_id == user_id))
        await self.db.execute(
            sql_delete(Exercise).where(Exercise.created_by == user_id, Exercise.is_system == False)  # noqa: E712
        )

        await self.db.delete(user)
        await self.db.commit()
