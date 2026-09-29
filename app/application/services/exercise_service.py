from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, or_
from fastapi import HTTPException, status
from app.domain.exercise import Exercise
from app.application.dto.exercise_dto import ExerciseCreate


class ExerciseService:
    def __init__(self, db: AsyncSession):
        self.db = db

    async def create_exercise(self, exercise_data: ExerciseCreate, created_by: str) -> Exercise:
        exercise = Exercise(
            name=exercise_data.name,
            muscle_group=exercise_data.muscle_group,
            description=exercise_data.description,
            youtube_video_id=exercise_data.youtube_video_id,
            gif_url=exercise_data.gif_url,
            created_by=created_by,
            is_system=False,
            exercise_type=exercise_data.exercise_type or "strength",
            metric_type=exercise_data.metric_type or "reps_weight",
        )
        self.db.add(exercise)
        await self.db.commit()
        await self.db.refresh(exercise)
        return exercise


    async def get_all_exercises(self, username: str) -> list[Exercise]:
        result = await self.db.execute(
            select(Exercise)
            .where(or_(Exercise.is_system == True, Exercise.created_by == username))
            .order_by(Exercise.is_system.desc(), Exercise.name)
        )
        return result.scalars().all()

    async def get_exercise_by_id(self, exercise_id: int) -> Exercise | None:
        result = await self.db.execute(
            select(Exercise).where(Exercise.id == exercise_id)
        )
        return result.scalar_one_or_none()

    async def get_exercise_visible_to(self, exercise_id: int, username: str) -> Exercise | None:
        """Devuelve el ejercicio solo si es del sistema o pertenece al usuario."""
        result = await self.db.execute(
            select(Exercise).where(
                Exercise.id == exercise_id,
                or_(Exercise.is_system == True, Exercise.created_by == username)
            )
        )
        return result.scalar_one_or_none()

    async def update_exercise(
        self, exercise_id: int, exercise_data: ExerciseCreate, username: str
    ) -> Exercise | None | str:
        exercise = await self.get_exercise_by_id(exercise_id)
        if not exercise:
            return None
        if exercise.is_system:
            return "system"
        if exercise.created_by != username:
            return "forbidden"

        exercise.name = exercise_data.name
        exercise.muscle_group = exercise_data.muscle_group
        exercise.description = exercise_data.description
        exercise.youtube_video_id = exercise_data.youtube_video_id
        exercise.gif_url = exercise_data.gif_url
        if exercise_data.exercise_type:
            exercise.exercise_type = exercise_data.exercise_type
        if exercise_data.metric_type:
            exercise.metric_type = exercise_data.metric_type

        await self.db.commit()

        await self.db.refresh(exercise)
        return exercise

    async def delete_exercise(self, exercise_id: int, username: str) -> bool | str:
        exercise = await self.get_exercise_by_id(exercise_id)
        if not exercise:
            return False
        if exercise.is_system:
            return "system"
        if exercise.created_by != username:
            return "forbidden"

        await self.db.delete(exercise)
        await self.db.commit()
        return True
