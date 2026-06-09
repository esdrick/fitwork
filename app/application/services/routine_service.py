from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func
from sqlalchemy.orm import selectinload
from typing import List, Optional
from datetime import datetime, timezone

from app.domain.routine import Routine
from app.domain.exercise import Exercise
from app.domain.user import User
from app.application.dto.routine_dto import RoutineCreate, RoutineUpdate


class RoutineService:
    def __init__(self, db: AsyncSession):
        self.db = db

    async def create_routine(self, routine_data: RoutineCreate) -> Routine:
        routine = Routine(
            user_id=routine_data.user_id,
            name=routine_data.name,
            day_of_week=routine_data.day_of_week,
            description=routine_data.description,
            is_public=routine_data.is_public
        )
        
        # Si hay ejercicios, cargarlos
        if routine_data.exercise_ids:
            result = await self.db.execute(
                select(Exercise).where(Exercise.id.in_(routine_data.exercise_ids))
            )
            exercises = result.scalars().all()
            routine.exercises = list(exercises)
        
        self.db.add(routine)
        await self.db.commit()
        await self.db.refresh(routine)
        return routine

    async def get_routines_by_user(self, user_id: str) -> List[Routine]:
        result = await self.db.execute(
            select(Routine)
            .where((Routine.user_id == user_id) | (Routine.is_system == True))  # noqa: E712
            .options(selectinload(Routine.exercises))
        )
        return result.scalars().all()

    async def copy_routine(self, source: Routine, new_user_id: str) -> Routine:
        now = datetime.now(timezone.utc)
        copy = Routine(
            user_id=new_user_id,
            name=source.name,
            day_of_week=source.day_of_week,
            description=source.description,
            is_public=False,
            source_routine_id=source.id,
            source_synced_at=now,
            updated_at=now,
        )
        if source.exercises:
            copy.exercises = list(source.exercises)
        self.db.add(copy)
        await self.db.commit()
        await self.db.refresh(copy)
        return copy

    async def sync_routine(self, copy: Routine, source: Routine) -> Routine:
        now = datetime.now(timezone.utc)
        copy.name = source.name
        copy.description = source.description
        copy.day_of_week = source.day_of_week
        copy.exercises = list(source.exercises) if source.exercises else []
        copy.source_synced_at = now
        copy.updated_at = now
        await self.db.commit()
        await self.db.refresh(copy)
        return copy

    async def find_saved_copy(self, user_id: str, source_id: int) -> Optional[Routine]:
        result = await self.db.execute(
            select(Routine)
            .where(Routine.user_id == user_id)
            .where(Routine.source_routine_id == source_id)
        )
        return result.scalar_one_or_none()

    async def get_public_routines_by_user(self, user_id: str) -> List[Routine]:
        result = await self.db.execute(
            select(Routine)
            .where(Routine.user_id == user_id)
            .where((Routine.is_public == True) | (Routine.is_system == True))  # noqa: E712
            .options(selectinload(Routine.exercises))
        )
        return result.scalars().all()

    async def get_public_routines(self) -> List[Routine]:
        result = await self.db.execute(
            select(Routine)
            .where(Routine.is_public == True)  # noqa: E712
            .options(selectinload(Routine.exercises))
        )
        return result.scalars().all()

    async def get_usernames_for_ids(self, user_ids: List[str]) -> dict:
        if not user_ids:
            return {}
        result = await self.db.execute(
            select(User.id, User.username).where(User.id.in_(user_ids))
        )
        return {row.id: (row.username or row.id[:8]) for row in result.all()}

    async def get_routine_by_id(self, routine_id: int) -> Routine | None:
        result = await self.db.execute(
            select(Routine)
            .where(Routine.id == routine_id)
            .options(selectinload(Routine.exercises))
        )
        return result.scalar_one_or_none()

    async def update_routine(self, routine_id: int, routine_data: RoutineUpdate) -> Routine | None | str:
        routine = await self.get_routine_by_id(routine_id)
        if not routine:
            return None
        if routine.is_system:
            return "system"

        if routine_data.name is not None:
            routine.name = routine_data.name
        if routine_data.day_of_week is not None:
            routine.day_of_week = routine_data.day_of_week
        if routine_data.description is not None:
            routine.description = routine_data.description
        
        # Actualizar ejercicios si se proporcionan
        if routine_data.exercise_ids is not None:
            result = await self.db.execute(
                select(Exercise).where(Exercise.id.in_(routine_data.exercise_ids))
            )
            exercises = result.scalars().all()
            routine.exercises = list(exercises)

        if routine_data.is_public is not None:
            routine.is_public = routine_data.is_public

        await self.db.commit()
        await self.db.refresh(routine)
        return routine

    async def delete_routine(self, routine_id: int) -> bool | str:
        routine = await self.get_routine_by_id(routine_id)
        if not routine:
            return False
        if routine.is_system:
            return "system"

        await self.db.delete(routine)
        await self.db.commit()
        return True

    async def add_exercise_to_routine(self, routine_id: int, exercise_id: int) -> Routine | None:
        routine = await self.get_routine_by_id(routine_id)
        if not routine:
            return None

        result = await self.db.execute(
            select(Exercise).where(Exercise.id == exercise_id)
        )
        exercise = result.scalar_one_or_none()
        if not exercise:
            return None

        if exercise not in routine.exercises:
            routine.exercises.append(exercise)
            await self.db.commit()
            await self.db.refresh(routine)
        
        return routine

    async def remove_exercise_from_routine(self, routine_id: int, exercise_id: int) -> Routine | None:
        routine = await self.get_routine_by_id(routine_id)
        if not routine:
            return None

        routine.exercises = [e for e in routine.exercises if e.id != exercise_id]
        await self.db.commit()
        await self.db.refresh(routine)
        return routine
