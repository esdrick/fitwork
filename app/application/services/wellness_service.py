from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, and_
from typing import List, Optional
from datetime import date, timedelta

from app.domain.wellness import DailyLog
from app.domain.workout import Workout, WorkoutExercise, Set
from app.domain.exercise import Exercise
from app.application.dto.wellness_dto import (
    DailyLogCreate, DailyLogUpdate, DailyLogResponse,
    ConsistencyScore, RecoveryIndex, MuscleMapEntry, WellnessSummary,
)


class WellnessService:
    def __init__(self, db: AsyncSession):
        self.db = db

    # ============ DAILY LOG ============

    async def upsert_log(self, user_id: str, data: DailyLogCreate) -> DailyLog:
        result = await self.db.execute(
            select(DailyLog).where(
                and_(DailyLog.user_id == user_id, DailyLog.date == data.date)
            )
        )
        log = result.scalar_one_or_none()

        if log:
            for field, value in data.model_dump(exclude={"date"}, exclude_none=True).items():
                setattr(log, field, value)
        else:
            log = DailyLog(user_id=user_id, **data.model_dump())
            self.db.add(log)

        await self.db.commit()
        await self.db.refresh(log)
        return log

    async def update_log(self, user_id: str, log_date: date, data: DailyLogUpdate) -> Optional[DailyLog]:
        result = await self.db.execute(
            select(DailyLog).where(
                and_(DailyLog.user_id == user_id, DailyLog.date == log_date)
            )
        )
        log = result.scalar_one_or_none()
        if not log:
            return None

        for field, value in data.model_dump(exclude_none=True).items():
            setattr(log, field, value)

        await self.db.commit()
        await self.db.refresh(log)
        return log

    async def get_log(self, user_id: str, log_date: date) -> Optional[DailyLog]:
        result = await self.db.execute(
            select(DailyLog).where(
                and_(DailyLog.user_id == user_id, DailyLog.date == log_date)
            )
        )
        return result.scalar_one_or_none()

    async def get_logs(self, user_id: str, start: date, end: date) -> List[DailyLog]:
        result = await self.db.execute(
            select(DailyLog)
            .where(and_(DailyLog.user_id == user_id, DailyLog.date >= start, DailyLog.date <= end))
            .order_by(DailyLog.date.desc())
        )
        return result.scalars().all()

    # ============ MÉTRICAS ============

    async def get_consistency_score(self, user_id: str, ref_date: Optional[date] = None) -> ConsistencyScore:
        today = ref_date or date.today()
        week_start = today - timedelta(days=today.weekday())  # lunes
        week_end = week_start + timedelta(days=6)

        workouts_result = await self.db.execute(
            select(Workout).where(
                and_(
                    Workout.user_id == user_id,
                    func.date(Workout.date) >= week_start,
                    func.date(Workout.date) <= week_end,
                )
            )
        )
        workouts = workouts_result.scalars().all()
        workout_ids = [w.id for w in workouts]

        avg_rpe = None
        unique_muscle_groups = 0

        if workout_ids:
            rpe_result = await self.db.execute(
                select(func.avg(Set.rpe)).join(
                    WorkoutExercise, Set.workout_exercise_id == WorkoutExercise.id
                ).where(
                    and_(WorkoutExercise.workout_id.in_(workout_ids), Set.rpe.isnot(None))
                )
            )
            avg_rpe_raw = rpe_result.scalar()
            avg_rpe = round(float(avg_rpe_raw), 1) if avg_rpe_raw else None

            muscle_result = await self.db.execute(
                select(func.count(func.distinct(Exercise.muscle_group))).join(
                    WorkoutExercise, WorkoutExercise.exercise_id == Exercise.id
                ).where(WorkoutExercise.workout_id.in_(workout_ids))
            )
            unique_muscle_groups = muscle_result.scalar() or 0

        # Frecuencia: días entrenados / 7 (máximo esperado = 5 días)
        frequency_score = min(len(workouts) / 5, 1.0) * 100

        # Intensidad: RPE normalizado (RPE 7-8 = óptimo = 100)
        if avg_rpe:
            intensity_score = min(avg_rpe / 8, 1.0) * 100
        else:
            intensity_score = 0.0

        # Variedad: grupos musculares distintos (máximo esperado = 6)
        variety_score = min(unique_muscle_groups / 6, 1.0) * 100

        score = round(frequency_score * 0.4 + intensity_score * 0.3 + variety_score * 0.3, 1)

        return ConsistencyScore(
            week_start=week_start,
            week_end=week_end,
            score=score,
            workouts_this_week=len(workouts),
            avg_rpe=avg_rpe,
            unique_muscle_groups=unique_muscle_groups,
            breakdown={
                "frequency": round(frequency_score, 1),
                "intensity": round(intensity_score, 1),
                "variety": round(variety_score, 1),
            },
        )

    async def get_recovery_index(self, user_id: str, ref_date: Optional[date] = None) -> RecoveryIndex:
        today = ref_date or date.today()
        window_start = today - timedelta(days=6)

        # Días entrenados en los últimos 7 días
        workouts_result = await self.db.execute(
            select(Workout).where(
                and_(
                    Workout.user_id == user_id,
                    func.date(Workout.date) >= window_start,
                    func.date(Workout.date) <= today,
                )
            )
        )
        workouts = workouts_result.scalars().all()
        workout_days = {w.date.date() if hasattr(w.date, "date") else w.date for w in workouts}
        rest_days = 7 - len(workout_days)

        # Volumen total de la semana (sets × reps × peso)
        workout_ids = [w.id for w in workouts]
        weekly_volume = 0.0
        if workout_ids:
            vol_result = await self.db.execute(
                select(func.sum(Set.reps * Set.weight)).join(
                    WorkoutExercise, Set.workout_exercise_id == WorkoutExercise.id
                ).where(WorkoutExercise.workout_id.in_(workout_ids))
            )
            weekly_volume = float(vol_result.scalar() or 0)

        # Sueño y mood de los últimos 7 días
        logs_result = await self.db.execute(
            select(DailyLog).where(
                and_(
                    DailyLog.user_id == user_id,
                    DailyLog.date >= window_start,
                    DailyLog.date <= today,
                )
            )
        )
        logs = logs_result.scalars().all()

        sleep_values = [l.sleep_hours for l in logs if l.sleep_hours is not None]
        mood_values = [l.mood for l in logs if l.mood is not None]

        avg_sleep = round(sum(sleep_values) / len(sleep_values), 1) if sleep_values else None
        avg_mood = round(sum(mood_values) / len(mood_values), 1) if mood_values else None

        # Cálculo del índice
        # Descanso (40%): 2+ días de descanso = óptimo
        rest_score = min(rest_days / 2, 1.0) * 100

        # Sueño (35%): 8h = óptimo
        if avg_sleep:
            sleep_score = min(avg_sleep / 8, 1.0) * 100
        else:
            sleep_score = 50.0  # neutral si no hay datos

        # Mood (25%): 5/5 = óptimo
        if avg_mood:
            mood_score = (avg_mood / 5) * 100
        else:
            mood_score = 50.0  # neutral si no hay datos

        index = round(rest_score * 0.40 + sleep_score * 0.35 + mood_score * 0.25, 1)

        if index >= 70:
            status = "óptimo"
        elif index >= 45:
            status = "moderado"
        else:
            status = "riesgo"

        # Días consecutivos entrenando (desde hoy hacia atrás)
        all_workout_days = sorted(workout_days, reverse=True)
        consecutive = 0
        check = today
        for d in all_workout_days:
            if d == check or d == check - timedelta(days=1):
                consecutive += 1
                check = d
            else:
                break

        # Tip contextual según el componente más bajo
        scores = {"rest": rest_score, "sleep": sleep_score, "mood": mood_score}
        lowest = min(scores, key=scores.get)
        if status == "óptimo":
            tip = "Tu recuperación es óptima. Puedes entrenar con alta intensidad hoy."
        elif lowest == "rest" and rest_days < 2:
            tip = f"Llevas {consecutive} día{'s' if consecutive != 1 else ''} seguido{'s' if consecutive != 1 else ''} entrenando. Considera un día de descanso activo."
        elif lowest == "sleep" and (avg_sleep is None or avg_sleep < 7):
            tip = f"Tu sueño promedio esta semana es {'desconocido' if avg_sleep is None else f'{avg_sleep}h'}. Intenta dormir al menos 7-8h para optimizar la recuperación."
        elif lowest == "mood":
            tip = "Tu estado de ánimo ha estado bajo esta semana. Escucha tu cuerpo y no fuerces la intensidad."
        else:
            tip = "Mantén el equilibrio entre entrenamiento y descanso para seguir mejorando."

        return RecoveryIndex(
            date=today,
            index=index,
            rest_days_last_7=rest_days,
            avg_sleep_hours=avg_sleep,
            avg_mood=avg_mood,
            weekly_volume_kg=round(weekly_volume, 1),
            status=status,
            breakdown={
                "rest": round(rest_score, 1),
                "sleep": round(sleep_score, 1),
                "mood": round(mood_score, 1),
            },
            consecutive_training_days=consecutive,
            tip=tip,
        )

    async def get_muscle_map(self, user_id: str, period_days: int = 7) -> List[MuscleMapEntry]:
        end = date.today()
        start = end - timedelta(days=period_days - 1)

        workouts_result = await self.db.execute(
            select(Workout).where(
                and_(
                    Workout.user_id == user_id,
                    func.date(Workout.date) >= start,
                    func.date(Workout.date) <= end,
                )
            )
        )
        workout_ids = [w.id for w in workouts_result.scalars().all()]

        if not workout_ids:
            return []

        rows_result = await self.db.execute(
            select(
                Exercise.muscle_group,
                func.count(Set.id).label("sets_count"),
                func.sum(Set.reps * Set.weight).label("volume_kg"),
            )
            .join(WorkoutExercise, WorkoutExercise.exercise_id == Exercise.id)
            .join(Set, Set.workout_exercise_id == WorkoutExercise.id)
            .where(WorkoutExercise.workout_id.in_(workout_ids))
            .group_by(Exercise.muscle_group)
            .order_by(func.sum(Set.reps * Set.weight).desc())
        )
        rows = rows_result.all()

        max_volume = max((r.volume_kg or 0 for r in rows), default=1)

        entries = []
        for row in rows:
            volume = float(row.volume_kg or 0)
            ratio = volume / max_volume if max_volume else 0
            intensity = "alta" if ratio >= 0.6 else "media" if ratio >= 0.3 else "baja"
            entries.append(MuscleMapEntry(
                muscle_group=row.muscle_group,
                sets_count=row.sets_count,
                volume_kg=round(volume, 1),
                intensity=intensity,
            ))

        return entries

    async def get_summary(self, user_id: str) -> WellnessSummary:
        today = date.today()
        today_log = await self.get_log(user_id, today)
        consistency = await self.get_consistency_score(user_id)
        recovery = await self.get_recovery_index(user_id)
        muscle_map = await self.get_muscle_map(user_id)

        return WellnessSummary(
            today_log=DailyLogResponse.model_validate(today_log) if today_log else None,
            consistency=consistency,
            recovery=recovery,
            muscle_map=muscle_map,
        )
