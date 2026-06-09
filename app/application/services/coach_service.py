import asyncio
import logging
import os
from collections import defaultdict
from datetime import date, timedelta

logger = logging.getLogger(__name__)

from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from sqlalchemy.orm import selectinload

from openai import AsyncOpenAI

from app.domain.user import User
from app.domain.workout import Workout, WorkoutExercise
from app.domain.routine import Routine
from app.domain.nutrition import Meal, MealFood, BodyWeight, NutritionGoals


SYSTEM_PROMPT = """Eres FitCoach, coach experto en fitness y nutrición. Tienes acceso a los datos reales del usuario.

REGLAS DE RESPUESTA (obligatorias):
- Máximo 4-5 líneas por respuesta. Si necesitas listar cosas, máximo 4 ítems.
- Directo al punto, sin introducciones ni despedidas largas.
- Usa los datos del usuario para ser específico (pesos, ejercicios, calorías reales).
- Habla en español, tono amigable y motivador.
- Si no hay datos suficientes, di qué necesitas en una línea.
"""


class CoachService:
    def __init__(self, db: AsyncSession):
        self.db = db
        self._api_key = os.getenv("OPENROUTER_API_KEY")
        self._client = AsyncOpenAI(
            api_key=self._api_key or "no-key",
            base_url="https://openrouter.ai/api/v1",
        ) if self._api_key else None

    async def _build_user_context(self, user: User) -> str:
        today = date.today()
        lines = []

        # ── Perfil ──────────────────────────────────────────────────────────
        parts = []
        if user.full_name:
            parts.append(user.full_name)
        if user.age:
            parts.append(f"{user.age} años")
        if user.height_cm:
            parts.append(f"{user.height_cm} cm")
        lines.append("PERFIL: " + " | ".join(parts) if parts else "PERFIL: sin datos")

        # ── Peso corporal ────────────────────────────────────────────────────
        weights_result = await self.db.execute(
            select(BodyWeight)
            .where(BodyWeight.user_id == user.id)
            .order_by(BodyWeight.date.desc())
            .limit(8)
        )
        weights = weights_result.scalars().all()
        if weights:
            latest = weights[0]
            w_line = f"PESO ACTUAL: {latest.weight_kg} kg"
            if len(weights) >= 2:
                diff = latest.weight_kg - weights[-1].weight_kg
                weeks = max((latest.date - weights[-1].date).days / 7, 1)
                rate = diff / weeks
                sign = "+" if rate >= 0 else ""
                w_line += f" | Tendencia: {sign}{rate:.2f} kg/semana ({len(weights)} registros)"
            lines.append(w_line)

        # ── Objetivos nutricionales ──────────────────────────────────────────
        goals_result = await self.db.execute(
            select(NutritionGoals).where(NutritionGoals.user_id == user.id)
        )
        goals = goals_result.scalar_one_or_none()
        if goals:
            lines.append(
                f"OBJETIVO DIARIO: {goals.calories_goal:.0f} kcal | "
                f"P {goals.protein_goal:.0f}g | C {goals.carbs_goal:.0f}g | G {goals.fat_goal:.0f}g"
            )

        # ── Rutinas planificadas ─────────────────────────────────────────────
        routines_result = await self.db.execute(
            select(Routine)
            .where(Routine.user_id == user.id)
            .options(selectinload(Routine.exercises))
        )
        routines = routines_result.scalars().all()
        if routines:
            lines.append("PLAN DE ENTRENAMIENTO:")
            for r in routines:
                ex_names = ", ".join(e.name for e in r.exercises) or "sin ejercicios"
                lines.append(f"  {r.day_of_week} - {r.name}: {ex_names}")

        # ── Insights de entrenamiento (últimos 28 días) ──────────────────────
        workouts_result = await self.db.execute(
            select(Workout)
            .where(
                Workout.user_id == user.id,
                Workout.date >= today - timedelta(days=28),
            )
            .order_by(Workout.date.asc())
            .options(
                selectinload(Workout.exercises).selectinload(WorkoutExercise.exercise),
                selectinload(Workout.exercises).selectinload(WorkoutExercise.sets),
            )
        )
        workouts = workouts_result.scalars().all()

        if workouts:
            # Frecuencia y duración
            freq = len(workouts) / 4
            durations = [w.duration_minutes for w in workouts if w.duration_minutes]
            avg_dur = sum(durations) / len(durations) if durations else None

            summary = f"ENTRENAMIENTO (últimas 4 semanas): {len(workouts)} sesiones ({freq:.1f}/semana)"
            if avg_dur:
                summary += f" | Duración promedio: {avg_dur:.0f} min"
            lines.append(summary)

            # Grupos musculares más trabajados
            muscle_count: dict[str, int] = defaultdict(int)
            # Progresión por ejercicio: {nombre: [(fecha, max_peso)]}
            ex_progression: dict[str, list] = defaultdict(list)

            for w in workouts:
                for we in w.exercises:
                    if not we.exercise:
                        continue
                    muscle_count[we.exercise.muscle_group] += 1
                    weights_in_sets = [s.weight for s in we.sets if s.weight]
                    if weights_in_sets:
                        ex_progression[we.exercise.name].append(
                            (w.date, max(weights_in_sets))
                        )

            top_muscles = sorted(muscle_count.items(), key=lambda x: x[1], reverse=True)[:3]
            lines.append("  Grupos más trabajados: " + ", ".join(f"{m} ({c}x)" for m, c in top_muscles))

            # Progresión de ejercicios (mínimo 2 apariciones)
            progressions = []
            for ex_name, records in ex_progression.items():
                if len(records) >= 2:
                    records.sort(key=lambda x: x[0])
                    first_w, last_w = records[0][1], records[-1][1]
                    if first_w > 0:
                        pct = (last_w - first_w) / first_w * 100
                        sign = "+" if pct >= 0 else ""
                        progressions.append(f"{ex_name}: {first_w}→{last_w}kg ({sign}{pct:.0f}%)")
            if progressions:
                lines.append("  Progresión: " + " | ".join(progressions[:5]))

            # Última sesión (raw para preguntas específicas)
            last = workouts[-1]
            last_date = last.date.strftime("%d/%m") if last.date else "?"
            lines.append(f"ÚLTIMA SESIÓN ({last_date}):")
            for we in sorted(last.exercises, key=lambda x: x.order):
                ex_name = we.exercise.name if we.exercise else f"Ejercicio #{we.exercise_id}"
                best = max((s.weight for s in we.sets if s.weight), default=None)
                reps = max((s.reps for s in we.sets if s.reps), default=None)
                if best and reps:
                    lines.append(f"  {ex_name}: mejor set {reps}r×{best}kg")
        else:
            lines.append("ENTRENAMIENTO: Sin sesiones en los últimos 28 días")

        # ── Insights de nutrición (últimos 7 días) ───────────────────────────
        meals_result = await self.db.execute(
            select(Meal)
            .where(
                Meal.user_id == user.id,
                Meal.date >= today - timedelta(days=7),
            )
            .options(selectinload(Meal.foods).selectinload(MealFood.food))
        )
        meals = meals_result.scalars().all()

        if meals:
            daily: dict[str, list] = defaultdict(list)
            for m in meals:
                daily[str(m.date)].append(m)

            days_tracked = len(daily)
            daily_cals = [sum(m.total_calories or 0 for m in ms) for ms in daily.values()]
            daily_prot = [sum(m.total_protein or 0 for m in ms) for ms in daily.values()]
            daily_carb = [sum(m.total_carbs or 0 for m in ms) for ms in daily.values()]
            daily_fat  = [sum(m.total_fat or 0 for m in ms) for ms in daily.values()]

            avg_cal  = sum(daily_cals) / days_tracked
            avg_prot = sum(daily_prot) / days_tracked
            avg_carb = sum(daily_carb) / days_tracked
            avg_fat  = sum(daily_fat) / days_tracked

            lines.append(
                f"NUTRICIÓN (últimos 7 días, {days_tracked}/7 días registrados): "
                f"Promedio {avg_cal:.0f} kcal | P {avg_prot:.0f}g | C {avg_carb:.0f}g | G {avg_fat:.0f}g"
            )

            # Cumplimiento vs objetivos
            if goals:
                cal_pct  = avg_cal  / goals.calories_goal  * 100 if goals.calories_goal  else 0
                prot_pct = avg_prot / goals.protein_goal   * 100 if goals.protein_goal   else 0
                lines.append(
                    f"  Cumplimiento: calorías {cal_pct:.0f}% | proteína {prot_pct:.0f}%"
                )

            # Alimentos más frecuentes
            food_freq: dict[str, int] = defaultdict(int)
            for m in meals:
                for mf in m.foods:
                    if mf.food:
                        food_freq[mf.food.name] += 1
            top_foods = sorted(food_freq.items(), key=lambda x: x[1], reverse=True)[:5]
            if top_foods:
                lines.append("  Alimentos frecuentes: " + ", ".join(f[0] for f in top_foods))
        else:
            lines.append("NUTRICIÓN: Sin registros en los últimos 7 días")

        return "\n".join(lines)

    async def chat(self, user: User, message: str, history: list[dict]) -> str:
        if not self._client:
            return "⚠️ El coach IA no está configurado. Agrega OPENROUTER_API_KEY al archivo .env."

        user_context = await self._build_user_context(user)

        messages = [{"role": "system", "content": SYSTEM_PROMPT + f"\n\n{user_context}"}]
        for msg in history:
            messages.append({"role": msg["role"], "content": msg["content"]})
        messages.append({"role": "user", "content": message})

        models = [
            "openrouter/free",
            "moonshotai/kimi-k2.6:free",
            "meta-llama/llama-3.3-70b-instruct:free",
        ]

        for model in models:
            try:
                response = await self._client.chat.completions.create(
                    model=model,
                    messages=messages,
                    max_tokens=512,
                    temperature=0.7,
                )
                return response.choices[0].message.content
            except Exception as e:
                err = str(e).lower()
                if "401" in err or "403" in err:
                    return "🔑 API key inválida. Revisa OPENROUTER_API_KEY en el archivo .env."
                logger.warning("Model %s failed (%s), trying next...", model, type(e).__name__)

        return "⏳ Todos los modelos están saturados. Intenta en 1 minuto."
