from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func
from sqlalchemy.orm import selectinload
from typing import List
from datetime import datetime, timezone

from app.domain.workout import Workout, WorkoutExercise, Set
from app.application.dto.workout_dto import WorkoutCreate


class WorkoutService:
    def __init__(self, db: AsyncSession):
        self.db = db

    async def create_workout(self, workout_data: WorkoutCreate) -> Workout:
        # Resolve date: strip tz info so asyncpg accepts TIMESTAMP WITHOUT TIME ZONE
        raw_date = workout_data.date if workout_data.date else datetime.now(timezone.utc)
        naive_date = raw_date.replace(tzinfo=None) if raw_date.tzinfo else raw_date

        # Crear workout base
        workout = Workout(
            user_id=workout_data.user_id,
            routine_id=workout_data.routine_id,
            notes=workout_data.notes,
            duration_minutes=workout_data.duration_minutes,
            date=naive_date
        )
        self.db.add(workout)
        await self.db.flush()  # Para obtener el ID

        # Crear ejercicios y sets
        for ex_data in workout_data.exercises:
            workout_exercise = WorkoutExercise(
                workout_id=workout.id,
                exercise_id=ex_data.exercise_id,
                order=ex_data.order
            )
            self.db.add(workout_exercise)
            await self.db.flush()

            # Crear sets para este ejercicio
            for set_data in ex_data.sets:
                set_obj = Set(
                    workout_exercise_id=workout_exercise.id,
                    reps=set_data.reps,
                    weight=set_data.weight,
                    duration_seconds=set_data.duration_seconds,
                    distance_meters=set_data.distance_meters,
                    calories=set_data.calories,
                    rest_seconds=set_data.rest_seconds,
                    rounds=set_data.rounds,
                    rpe=set_data.rpe,
                    notes=set_data.notes
                )
                self.db.add(set_obj)

        await self.db.commit()

        
        # Recargar con todas las relaciones para la respuesta
        result = await self.db.execute(
            select(Workout)
            .where(Workout.id == workout.id)
            .options(
                selectinload(Workout.exercises).selectinload(WorkoutExercise.exercise),
                selectinload(Workout.exercises).selectinload(WorkoutExercise.sets)
            )
        )
        return result.scalar_one()

    async def get_workouts_by_user(
        self,
        user_id: str,
        start_date: datetime | None = None,
        end_date: datetime | None = None,
    ) -> List[Workout]:
        query = (
            select(Workout)
            .where(Workout.user_id == user_id)
            .order_by(Workout.date.desc())
            .options(
                selectinload(Workout.exercises).selectinload(WorkoutExercise.exercise),
                selectinload(Workout.exercises).selectinload(WorkoutExercise.sets)
            )
        )
        if start_date:
            query = query.where(Workout.date >= start_date.replace(tzinfo=None))
        if end_date:
            query = query.where(Workout.date <= end_date.replace(tzinfo=None))
        result = await self.db.execute(query)
        return result.scalars().all()

    async def get_workout_by_id(self, workout_id: int) -> Workout | None:
        result = await self.db.execute(
            select(Workout)
            .where(Workout.id == workout_id)
            .options(
                selectinload(Workout.exercises).selectinload(WorkoutExercise.exercise),
                selectinload(Workout.exercises).selectinload(WorkoutExercise.sets)
            )
        )
        return result.scalar_one_or_none()

    async def update_workout(self, workout_id: int, workout_data: WorkoutCreate) -> Workout | None:
        workout = await self.get_workout_by_id(workout_id)
        if not workout:
            return None

        # Update scalar fields; preserve id and date
        if workout_data.notes is not None:
            workout.notes = workout_data.notes
        if workout_data.duration_minutes is not None:
            workout.duration_minutes = workout_data.duration_minutes
        if workout_data.routine_id is not None:
            workout.routine_id = workout_data.routine_id
        if workout_data.date is not None:
            workout.date = workout_data.date

        if workout_data.exercises is not None:
            # Drop existing exercises — cascade delete-orphan handles their sets
            for ex in list(workout.exercises):
                await self.db.delete(ex)
            await self.db.flush()

            # Re-create exercises and sets
            for ex_data in workout_data.exercises:
                workout_exercise = WorkoutExercise(
                    workout_id=workout.id,
                    exercise_id=ex_data.exercise_id,
                    order=ex_data.order
                )
                self.db.add(workout_exercise)
                await self.db.flush()

                for set_data in ex_data.sets:
                    set_obj = Set(
                        workout_exercise_id=workout_exercise.id,
                        reps=set_data.reps,
                        weight=set_data.weight,
                        duration_seconds=set_data.duration_seconds,
                        distance_meters=set_data.distance_meters,
                        calories=set_data.calories,
                        rest_seconds=set_data.rest_seconds,
                        rounds=set_data.rounds,
                        rpe=set_data.rpe,
                        notes=set_data.notes
                    )
                    self.db.add(set_obj)

        await self.db.commit()


        result = await self.db.execute(
            select(Workout)
            .where(Workout.id == workout.id)
            .options(
                selectinload(Workout.exercises).selectinload(WorkoutExercise.exercise),
                selectinload(Workout.exercises).selectinload(WorkoutExercise.sets)
            )
        )
        return result.scalar_one()

    async def delete_workout(self, workout_id: int) -> bool:
        workout = await self.get_workout_by_id(workout_id)
        if not workout:
            return False

        await self.db.delete(workout)
        await self.db.commit()
        return True

    async def get_workout_stats(self, user_id: str):
        # Total de entrenamientos
        total_workouts = await self.db.scalar(
            select(func.count(Workout.id)).where(Workout.user_id == user_id)
        )

        # Total de sets
        total_sets = await self.db.scalar(
            select(func.count(Set.id))
            .join(WorkoutExercise)
            .join(Workout)
            .where(Workout.user_id == user_id)
        )

        return {
            "total_workouts": total_workouts,
            "total_sets": total_sets
        }
