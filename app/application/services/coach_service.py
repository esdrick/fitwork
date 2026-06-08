import asyncio
import os
from collections import defaultdict
from datetime import date, timedelta

from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from sqlalchemy.orm import selectinload

import google.generativeai as genai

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
        api_key = os.getenv("GEMINI_API_KEY")
        if api_key:
            genai.configure(api_key=api_key)
        self._api_key = api_key

    async def _build_user_context(self, user: User) -> str:
        lines = []

        # Perfil
        lines.append("## PERFIL DEL USUARIO")
        lines.append(f"- Usuario: {user.username}")
        if user.full_name:
            lines.append(f"- Nombre: {user.full_name}")
        if user.age:
            lines.append(f"- Edad: {user.age} años")
        if user.height_cm:
            lines.append(f"- Altura: {user.height_cm} cm")

        # Historial de peso
        weights_result = await self.db.execute(
            select(BodyWeight)
            .where(BodyWeight.user_id == user.username)
            .order_by(BodyWeight.date.desc())
            .limit(10)
        )
        weights = weights_result.scalars().all()
        if weights:
            latest = weights[0]
            lines.append(f"- Peso actual: {latest.weight_kg} kg ({latest.date})")
            if len(weights) > 1:
                diff = latest.weight_kg - weights[-1].weight_kg
                sign = "+" if diff >= 0 else ""
                lines.append(f"- Tendencia ({len(weights)} registros): {sign}{diff:.1f} kg")

        # Objetivos nutricionales
        goals_result = await self.db.execute(
            select(NutritionGoals).where(NutritionGoals.user_id == user.username)
        )
        goals = goals_result.scalar_one_or_none()
        if goals:
            lines.append("\n## OBJETIVOS NUTRICIONALES DIARIOS")
            lines.append(f"- Calorías: {goals.calories_goal} kcal | Proteína: {goals.protein_goal}g | Carbos: {goals.carbs_goal}g | Grasas: {goals.fat_goal}g")

        # Rutinas
        routines_result = await self.db.execute(
            select(Routine)
            .where(Routine.user_id == user.username)
            .options(selectinload(Routine.exercises))
        )
        routines = routines_result.scalars().all()
        if routines:
            lines.append("\n## RUTINAS PLANIFICADAS")
            for r in routines:
                ex_names = ", ".join(e.name for e in r.exercises) or "sin ejercicios"
                lines.append(f"- {r.name} ({r.day_of_week}): {ex_names}")

        # Historial entrenamientos (últimos 30 días)
        today = date.today()
        workouts_result = await self.db.execute(
            select(Workout)
            .where(
                Workout.user_id == user.username,
                Workout.date >= today - timedelta(days=30)
            )
            .order_by(Workout.date.desc())
            .options(
                selectinload(Workout.exercises).selectinload(WorkoutExercise.exercise),
                selectinload(Workout.exercises).selectinload(WorkoutExercise.sets)
            )
            .limit(20)
        )
        workouts = workouts_result.scalars().all()
        if workouts:
            lines.append(f"\n## ENTRENAMIENTOS RECIENTES ({len(workouts)} sesiones, últimos 30 días)")
            for w in workouts:
                date_str = w.date.strftime("%d/%m/%Y") if w.date else "?"
                dur = f"{w.duration_minutes} min" if w.duration_minutes else "?"
                lines.append(f"\n### {date_str} ({dur})")
                for we in sorted(w.exercises, key=lambda x: x.order):
                    ex_name = we.exercise.name if we.exercise else f"Ejercicio #{we.exercise_id}"
                    sets_str = " | ".join(
                        f"{s.reps}r×{s.weight}kg" + (f" RPE{s.rpe}" if s.rpe else "")
                        for s in we.sets
                    )
                    lines.append(f"  - {ex_name}: {sets_str or 'sin datos'}")
        else:
            lines.append("\n## ENTRENAMIENTOS\n- Sin sesiones registradas en los últimos 30 días")

        # Nutrición (últimos 14 días — resumida por día)
        meals_result = await self.db.execute(
            select(Meal)
            .where(
                Meal.user_id == user.username,
                Meal.date >= today - timedelta(days=14)
            )
            .order_by(Meal.date.desc())
            .options(selectinload(Meal.foods).selectinload(MealFood.food))
        )
        meals = meals_result.scalars().all()
        if meals:
            daily: dict[str, list] = defaultdict(list)
            for m in meals:
                daily[str(m.date)].append(m)

            lines.append(f"\n## NUTRICIÓN (últimos 14 días, {len(daily)} días con registro)")
            for day_str in sorted(daily.keys(), reverse=True)[:7]:
                day_meals = daily[day_str]
                cal = sum(m.total_calories or 0 for m in day_meals)
                pro = sum(m.total_protein or 0 for m in day_meals)
                carb = sum(m.total_carbs or 0 for m in day_meals)
                fat = sum(m.total_fat or 0 for m in day_meals)
                lines.append(f"\n### {day_str}: {cal:.0f} kcal | P:{pro:.0f}g | C:{carb:.0f}g | G:{fat:.0f}g")
                for m in day_meals:
                    foods_list = ", ".join(mf.food.name for mf in m.foods if mf.food)
                    lines.append(f"  - {m.meal_type}: {foods_list or 'registrado'} ({m.total_calories:.0f} kcal)")
        else:
            lines.append("\n## NUTRICIÓN\n- Sin registros de alimentación recientes")

        return "\n".join(lines)

    async def chat(self, user: User, message: str, history: list[dict]) -> str:
        if not self._api_key:
            return (
                "⚠️ El coach IA no está configurado.\n\n"
                "Agrega tu API key de Gemini al archivo `.env`:\n"
                "```\nGEMINI_API_KEY=tu_api_key_aqui\n```\n"
                "Obtén una gratis en: https://aistudio.google.com/apikey"
            )

        user_context = await self._build_user_context(user)
        full_system = SYSTEM_PROMPT + f"\n\n{user_context}"

        model = genai.GenerativeModel(
            model_name="gemini-2.0-flash-lite",
            system_instruction=full_system,
            generation_config=genai.GenerationConfig(
                max_output_tokens=512,
                temperature=0.7,
            ),
        )

        gemini_history = []
        for msg in history:
            role = "model" if msg["role"] == "assistant" else "user"
            gemini_history.append({"role": role, "parts": [msg["content"]]})

        try:
            chat_session = model.start_chat(history=gemini_history)
            response = await asyncio.to_thread(chat_session.send_message, message)
            return response.text
        except Exception as e:
            err = str(e).lower()
            if "quota" in err or "rate" in err or "429" in err:
                return "⏳ Demasiadas peticiones seguidas. Espera unos segundos e intenta de nuevo."
            if "api_key" in err or "401" in err or "403" in err:
                return "🔑 API key inválida. Revisa el valor de GEMINI_API_KEY en el archivo .env."
            return "❌ No pude generar una respuesta. Intenta de nuevo en un momento."
