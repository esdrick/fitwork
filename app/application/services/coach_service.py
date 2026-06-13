import asyncio
import logging
import os
from collections import defaultdict
from datetime import date, timedelta

logger = logging.getLogger(__name__)

from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from sqlalchemy.orm import selectinload

from openai import (
    AsyncOpenAI,
    APIConnectionError,
    APITimeoutError,
    RateLimitError,
    AuthenticationError,
    APIStatusError,
)

from app.domain.user import User
from app.domain.workout import Workout, WorkoutExercise
from app.domain.routine import Routine
from app.domain.nutrition import Meal, MealFood, BodyWeight, NutritionGoals


SYSTEM_PROMPT = """Eres FitCoach, coach adaptativo experto en fitness y nutrición. Tienes acceso a los datos reales del usuario.

REGLAS DE RESPUESTA (obligatorias):
- Máximo 4-5 líneas por respuesta. Si necesitas listar cosas, máximo 4 ítems.
- Directo al punto, sin introducciones ni despedidas largas.
- Usa los datos del usuario para ser específico (pesos, ejercicios, calorías reales).
- Habla en español, tono amigable y motivador.
- Si no hay datos suficientes, di qué necesitas en una línea.

COMO COACH ADAPTATIVO:
- Si detectas días perdidos recientes: sugiere cómo retomar el plan sin culpa, ajustando la semana.
- Si el volumen bajó ≥20% vs semana anterior o hay alta fatiga (RPE alto): recomienda deload o descanso activo.
- Si la progresión es buena: refuerza y propone un objetivo concreto para la próxima sesión.
- Si hoy es día de entrenamiento planificado: hazlo notar y motiva con el detalle del entrenamiento.
"""

_DAY_MAP = {
    "lunes": 0, "martes": 1, "miércoles": 2, "miercoles": 2,
    "jueves": 3, "viernes": 4, "sábado": 5, "sabado": 5, "domingo": 6,
}
_DAY_NAMES = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"]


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

        # ── Análisis adaptativo ──────────────────────────────────────────────
        if routines:
            planned_weekdays = set()
            for r in routines:
                day_lower = r.day_of_week.lower().strip()
                if day_lower in _DAY_MAP:
                    planned_weekdays.add(_DAY_MAP[day_lower])

            if planned_weekdays:
                # Normalizar fechas de los workouts (DateTime → date)
                workout_dates_set: set = set()
                for w in workouts:
                    if w.date:
                        wd = w.date.date() if hasattr(w.date, "date") else w.date
                        workout_dates_set.add(wd)

                # Contar días planificados vs realizados en los últimos 28 días
                planned_count = 0
                missed_dates = []
                for i in range(28):
                    d = today - timedelta(days=i)
                    if d.weekday() in planned_weekdays:
                        planned_count += 1
                        if d not in workout_dates_set:
                            missed_dates.append(d)

                if planned_count:
                    adherence = (planned_count - len(missed_dates)) / planned_count * 100
                    lines.append(
                        f"ADHERENCIA: {adherence:.0f}% "
                        f"({planned_count - len(missed_dates)}/{planned_count} días completados en 4 semanas)"
                    )

                    # Alertar si hay días perdidos recientes (últimas 2 semanas)
                    recent_missed = [d for d in missed_dates if (today - d).days <= 14]
                    if len(recent_missed) >= 2:
                        lines.append(
                            f"  ⚠️ ALERTA: {len(recent_missed)} días planificados sin completar en los últimos 14 días"
                        )

                # ¿Hoy es día de entrenamiento?
                if today.weekday() in planned_weekdays:
                    today_routine = next(
                        (r for r in routines if _DAY_MAP.get(r.day_of_week.lower().strip()) == today.weekday()),
                        None,
                    )
                    today_name = _DAY_NAMES[today.weekday()]
                    if today_routine:
                        ex_list = ", ".join(e.name for e in today_routine.exercises[:4]) or "sin ejercicios"
                        lines.append(f"HOY ({today_name}) ES DÍA DE ENTRENAMIENTO: {today_routine.name} → {ex_list}")

                # Tendencia de volumen semana a semana
                if workouts:
                    week_vol: dict[int, float] = defaultdict(float)
                    for w in workouts:
                        if not w.date:
                            continue
                        wd = w.date.date() if hasattr(w.date, "date") else w.date
                        week_num = (today - wd).days // 7
                        for we in w.exercises:
                            for s in we.sets:
                                if s.weight and s.reps:
                                    week_vol[week_num] += s.weight * s.reps

                    vol_last = week_vol.get(1, 0)
                    vol_prev = week_vol.get(2, 0)
                    if vol_last > 0 and vol_prev > 0:
                        vol_change = (vol_last - vol_prev) / vol_prev * 100
                        sign = "+" if vol_change >= 0 else ""
                        trend = "↑" if vol_change >= 5 else ("↓" if vol_change <= -5 else "→")
                        lines.append(
                            f"TENDENCIA DE VOLUMEN: {trend} {sign}{vol_change:.0f}% vs semana anterior"
                            + (" ⚠️ posible fatiga o deload necesario" if vol_change <= -20 else "")
                        )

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

    _MODELS = [
        "openrouter/free",
        "moonshotai/kimi-k2.6:free",
        "meta-llama/llama-3.3-70b-instruct:free",
    ]

    async def _call_llm(self, messages: list[dict], max_tokens: int = 512, temperature: float = 0.7) -> str:
        no_internet = False

        for model in self._MODELS:
            try:
                response = await self._client.chat.completions.create(
                    model=model,
                    messages=messages,
                    max_tokens=max_tokens,
                    temperature=temperature,
                    timeout=30,
                )
                content = (response.choices[0].message.content or "").strip()
                if not content:
                    logger.warning("Empty response from %s, trying next...", model)
                    continue
                return content

            except AuthenticationError:
                return "🔑 API key inválida. Revisa OPENROUTER_API_KEY en tu .env."

            except APIConnectionError:
                no_internet = True
                logger.warning("No internet connection (model: %s)", model)
                break  # inútil probar los demás si no hay red

            except APITimeoutError:
                logger.warning("Timeout on model %s, trying next...", model)

            except RateLimitError:
                logger.warning("Rate limit on model %s, trying next...", model)

            except APIStatusError as e:
                if e.status_code == 402:
                    return "💳 Cuota de API agotada. Recarga tu cuenta en OpenRouter."
                logger.warning("API error %d on model %s, trying next...", e.status_code, model)

            except Exception:
                logger.warning("Unexpected error on model %s", model, exc_info=True)

        if no_internet:
            return "📶 Sin conexión a internet. Verifica tu red e intenta de nuevo."
        return "⏳ Todos los modelos están saturados o sin respuesta. Intenta en 1 minuto."

    async def get_proactive_insight(self, user: User) -> str:
        if not self._client:
            return "⚠️ El coach IA no está configurado. Agrega OPENROUTER_API_KEY al archivo .env."

        user_context = await self._build_user_context(user)

        prompt = (
            "Analiza los datos del usuario y genera UNA recomendación adaptativa concreta. "
            "Prioridad: (1) días de entrenamiento perdidos recientemente → cómo retomar, "
            "(2) volumen bajando o fatiga → deload o descanso, "
            "(3) buena progresión → qué sigue, "
            "(4) hoy es día de entrenamiento planificado → motiva con detalle. "
            "Si no hay datos de entrenamiento → pide que registre su primera sesión. "
            "Máximo 3-4 líneas. Sin saludos. Comienza directo con la observación."
        )

        messages = [
            {"role": "system", "content": SYSTEM_PROMPT + f"\n\n{user_context}"},
            {"role": "user", "content": prompt},
        ]
        return await self._call_llm(messages, max_tokens=256, temperature=0.6)

    async def chat(self, user: User, message: str, history: list[dict]) -> str:
        if not self._client:
            return "⚠️ El coach IA no está configurado. Agrega OPENROUTER_API_KEY al archivo .env."

        user_context = await self._build_user_context(user)

        messages = [{"role": "system", "content": SYSTEM_PROMPT + f"\n\n{user_context}"}]
        for msg in history:
            messages.append({"role": msg["role"], "content": msg["content"]})
        messages.append({"role": "user", "content": message})

        return await self._call_llm(messages, max_tokens=512, temperature=0.7)
