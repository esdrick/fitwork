import asyncio
import json
import logging
import os
import re
from collections import defaultdict
from datetime import date, datetime, timedelta
from typing import Optional, List, Dict, Any, Tuple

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
from app.domain.exercise import Exercise
from app.domain.nutrition import Meal, MealFood, BodyWeight, NutritionGoals
from app.domain.coach import CoachConversation
from app.application.services.exercise_service import ExerciseService


SYSTEM_PROMPT = """Eres FitCoach, coach adaptativo experto en fitness y nutrición deportiva. Tienes acceso a los datos reales del usuario.

AVISO DE ROL E INTENCIÓN:
- Eres un asistente educativo e informativo de hábitos saludables, fitness y nutrición deportiva para personas sanas. Tus sugerencias son guías de orientación de menús equilibrados y ejercicios, no diagnósticos ni prescripciones médicas.

REGLAS DE RESPUESTA (obligatorias):
- En consultas breves o dudas generales: respuestas concisas de máximo 4-5 líneas.
- EXCEPCIÓN IMPORTANTE: al presentar una rutina completa o un plan de alimentación/dieta (diario o semanal de 7 días), muestra detalladamente todos los días, comidas y macros estimadas sin truncar.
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

_TOOLS_PROMPT = """
CAPACIDADES DEL COACH: PLANIFICAR Y GUARDAR RUTINAS Y PLANES DE ALIMENTACIÓN

━━ RUTINAS DE ENTRENAMIENTO (NUEVAS) ━━
- Muestra el plan detallado diferenciando Fuerza, HIIT e Isométricos.
- Termina con: "¿Guardo esta rutina en tu plan? 💾"

━━ AGREGAR O ACTUALIZAR EJERCICIOS EN RUTINA EXISTENTE ━━
- Si el usuario pide agregar ejercicios, modificar o armar un día dentro de una rutina ya existente (ej: "Agrega Sentadilla Búlgara al Miércoles de mi rutina Torso-Pierna" o "Tengo estos ejercicios para el Viernes en mi rutina"):
- Emite: [{"type":"add_to_routine","routine_name":"NOMBRE_RUTINA_EXISTENTE","day":"DÍA","exercises":[{"name":"Sentadilla Búlgara","sets":3,"reps":12,"execution_mode":"sets_reps"}],"mode":"append"}]
- Usa mode "append" para sumar o mode "replace" para sustituir ese día.

━━ PLANES DE ALIMENTACIÓN / DIETAS ━━
- Diseña el menú indicando las comidas (Desayuno, Almuerzo, Merienda, Cena) con alimentos, porciones sencillas y macros/calorías estimadas por día.
- Termina con: "¿Guardo este plan de alimentación en tus dietas? 🥗"

━━ REGLAS ESTRICTAS DEL BLOQUE ---ACTIONS--- ━━
1. NUNCA EMITAS EL BLOQUE ---ACTIONS--- EN EL PRIMER MENSAJE DE PLANIFICACIÓN O PROPUESTA.
2. En la primera propuesta, sólo muestra la rutina/dieta en texto y pregunta si la deseas guardar.
3. SOLO EMITE EL BLOQUE ---ACTIONS--- SI EL MENSAJE DEL USUARIO ES UNA CONFIRMACIÓN EXPÍICITA PARA GUARDAR (ej: "sí", "guárdala", "guárdalo", "dale", "ok", "registra", "guardar", "agrega", "añade").
   Formato para rutina:
   [{"type":"create_routine","name":"NOMBRE","description":"descripción","schedule":{"Lunes":[{"name":"Burpees","execution_mode":"time_based","sets":4,"work_seconds":40,"rest_seconds":20}]}}]
   Formato para agregar a rutina existente:
   [{"type":"add_to_routine","routine_name":"NOMBRE","day":"Lunes","exercises":[{"name":"Press Militar","sets":3,"reps":10}],"mode":"append"}]
   Formato para nutrición:
   [{"type":"create_nutrition_plan","name":"Plan Nutricional Semanal","description":"descripción","target_calories":2100,"target_protein_g":150,"target_carbs_g":200,"target_fat_g":60,"meals_by_day":{"Lunes":[{"name":"Desayuno","food_name":"3 huevos revueltos","portion":"1 ración","calories":450,"protein_g":28,"carbs_g":35,"fat_g":18}]}}]
4. EXCEPCIÓN: Si el usuario pega explícitamente una rutina o dieta externa y en ese mismo mensaje dice "guarda esta rutina" o "registra este plan", emite ---ACTIONS--- de inmediato.
"""



# Mapeo español → clave inglesa que usa el frontend en el schedule JSON
_DAY_TO_EN = {
    "lunes": "monday", "martes": "tuesday",
    "miércoles": "wednesday", "miercoles": "wednesday",
    "jueves": "thursday", "viernes": "friday",
    "sábado": "saturday", "sabado": "saturday",
    "domingo": "sunday",
}
_ALL_DAYS_EN = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"]
_EN_TO_WEEKDAY = {"monday": 0, "tuesday": 1, "wednesday": 2, "thursday": 3, "friday": 4, "saturday": 5, "sunday": 6}


class CoachService:
    def __init__(self, db: AsyncSession):
        self.db = db
        gemini_key = os.getenv("GEMINI_API_KEY")
        self._gemini_client = AsyncOpenAI(
            api_key=gemini_key or "no-key",
            base_url="https://generativelanguage.googleapis.com/v1beta/openai/",
        ) if gemini_key else None

        openrouter_key = os.getenv("OPENROUTER_API_KEY")
        self._client = AsyncOpenAI(
            api_key=openrouter_key or "no-key",
            base_url="https://openrouter.ai/api/v1",
        ) if openrouter_key else None

        groq_key = os.getenv("GROQ_API_KEY")
        self._groq_client = AsyncOpenAI(
            api_key=groq_key or "no-key",
            base_url="https://api.groq.com/openai/v1",
        ) if groq_key else None

    # Qué secciones incluir por intent
    # routine: solo perfil + rutinas actuales (el catálogo se inyecta aparte en chat())
    # nutrition: perfil + peso + objetivos + frecuencia entreno (1 línea) + tracking nutricional
    # workout: perfil + peso + rutinas + historial completo + última sesión + análisis adaptativo
    # adaptive: perfil + peso + rutinas + historial (sin última sesión) + análisis adaptativo
    # general: todo, pero última sesión y nutrición resumidos
    _INTENT_FLAGS: dict[str, dict[str, bool]] = {
        "routine":   {"weight": False, "nutr_goals": False, "routines": True,  "workouts": False, "last_session": False, "adaptive": False, "nutrition": False},
        "nutrition": {"weight": True,  "nutr_goals": True,  "routines": False, "workouts": False, "last_session": False, "adaptive": False, "nutrition": True },
        "workout":   {"weight": True,  "nutr_goals": False, "routines": True,  "workouts": True,  "last_session": True,  "adaptive": True,  "nutrition": False},
        "adaptive":  {"weight": True,  "nutr_goals": False, "routines": True,  "workouts": True,  "last_session": False, "adaptive": True,  "nutrition": False},
        "general":   {"weight": True,  "nutr_goals": True,  "routines": True,  "workouts": True,  "last_session": False, "adaptive": True,  "nutrition": True },
    }

    async def _build_user_context(self, user: User, intent: str = "general") -> str:
        today = date.today()
        f = self._INTENT_FLAGS.get(intent, self._INTENT_FLAGS["general"])
        lines = []

        # ── Perfil (siempre) ─────────────────────────────────────────────────
        parts = []
        if user.full_name:
            parts.append(user.full_name)
        if user.age:
            parts.append(f"{user.age} años")
        if user.height_cm:
            parts.append(f"{user.height_cm} cm")
        lines.append("PERFIL: " + " | ".join(parts) if parts else "PERFIL: sin datos")

        # ── Peso corporal ────────────────────────────────────────────────────
        if f["weight"]:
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
        goals = None
        if f["nutr_goals"] or f["nutrition"]:
            goals_result = await self.db.execute(
                select(NutritionGoals).where(NutritionGoals.user_id == user.id)
            )
            goals = goals_result.scalar_one_or_none()
            if goals and f["nutr_goals"]:
                lines.append(
                    f"OBJETIVO DIARIO: {goals.calories_goal:.0f} kcal | "
                    f"P {goals.protein_goal:.0f}g | C {goals.carbs_goal:.0f}g | G {goals.fat_goal:.0f}g"
                )

        # ── Rutinas planificadas ─────────────────────────────────────────────
        routines: list = []
        if f["routines"]:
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

        # ── Historial de entrenamiento (últimos 28 días) ─────────────────────
        workouts: list = []
        if f["workouts"]:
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
                freq = len(workouts) / 4
                durations = [w.duration_minutes for w in workouts if w.duration_minutes]
                avg_dur = sum(durations) / len(durations) if durations else None
                summary = f"ENTRENAMIENTO (4 semanas): {len(workouts)} sesiones ({freq:.1f}/sem)"
                if avg_dur:
                    summary += f" | ~{avg_dur:.0f} min/sesión"
                lines.append(summary)

                muscle_count: dict[str, int] = defaultdict(int)
                ex_progression: dict[str, list] = defaultdict(list)
                for w in workouts:
                    for we in w.exercises:
                        if not we.exercise:
                            continue
                        muscle_count[we.exercise.muscle_group] += 1
                        ws = [s.weight for s in we.sets if s.weight]
                        if ws:
                            ex_progression[we.exercise.name].append((w.date, max(ws)))

                top_muscles = sorted(muscle_count.items(), key=lambda x: x[1], reverse=True)[:3]
                lines.append("  Músculos: " + ", ".join(f"{m}({c}x)" for m, c in top_muscles))

                progressions = []
                for ex_name, records in ex_progression.items():
                    if len(records) >= 2:
                        records.sort(key=lambda x: x[0])
                        fw, lw = records[0][1], records[-1][1]
                        if fw > 0:
                            pct = (lw - fw) / fw * 100
                            sign = "+" if pct >= 0 else ""
                            progressions.append(f"{ex_name}:{fw}→{lw}kg({sign}{pct:.0f}%)")
                if progressions:
                    lines.append("  Progresión: " + " | ".join(progressions[:4]))

                # Última sesión — solo si el intent la necesita
                if f["last_session"]:
                    last = workouts[-1]
                    last_date = last.date.strftime("%d/%m") if last.date else "?"
                    lines.append(f"ÚLTIMA SESIÓN ({last_date}):")
                    for we in sorted(last.exercises, key=lambda x: x.order):
                        ex_name = we.exercise.name if we.exercise else f"Ej#{we.exercise_id}"
                        best = max((s.weight for s in we.sets if s.weight), default=None)
                        reps = max((s.reps for s in we.sets if s.reps), default=None)
                        if best and reps:
                            lines.append(f"  {ex_name}: {reps}r×{best}kg")
            else:
                lines.append("ENTRENAMIENTO: Sin sesiones en los últimos 28 días")

            # Frecuencia de entrenamiento para contexto nutricional (1 línea, si nutrición necesita saber)
        elif intent == "nutrition" and not f["workouts"]:
            count_result = await self.db.execute(
                select(Workout)
                .where(
                    Workout.user_id == user.id,
                    Workout.date >= today - timedelta(days=28),
                )
            )
            wcount = len(count_result.scalars().all())
            if wcount:
                lines.append(f"FRECUENCIA: {wcount} sesiones en las últimas 4 semanas ({wcount/4:.1f}/sem)")

        # ── Análisis adaptativo ──────────────────────────────────────────────
        if f["adaptive"] and routines and workouts:
            planned_weekdays: set[int] = set()
            for r in routines:
                for part in r.day_of_week.split(","):
                    en_day = _DAY_TO_EN.get(part.strip().lower())
                    if en_day:
                        planned_weekdays.add(_EN_TO_WEEKDAY[en_day])

            if planned_weekdays:
                workout_dates_set: set = set()
                for w in workouts:
                    if w.date:
                        wd = w.date.date() if hasattr(w.date, "date") else w.date
                        workout_dates_set.add(wd)

                planned_count, missed_dates = 0, []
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
                        f"({planned_count - len(missed_dates)}/{planned_count} días)"
                    )
                    recent_missed = [d for d in missed_dates if (today - d).days <= 14]
                    if len(recent_missed) >= 2:
                        lines.append(f"  ⚠️ {len(recent_missed)} días sin completar en 14 días")

                if today.weekday() in planned_weekdays:
                    today_routine = next(
                        (r for r in routines if any(
                            _EN_TO_WEEKDAY.get(_DAY_TO_EN.get(p.strip().lower())) == today.weekday()
                            for p in r.day_of_week.split(",")
                        )),
                        None,
                    )
                    if today_routine:
                        ex_list = ", ".join(e.name for e in today_routine.exercises[:4]) or "sin ejercicios"
                        day_name = _ALL_DAYS_EN[today.weekday()].capitalize()
                        lines.append(f"HOY ({day_name}): {today_routine.name} → {ex_list}")

                week_vol: dict[int, float] = defaultdict(float)
                for w in workouts:
                    if not w.date:
                        continue
                    wd = w.date.date() if hasattr(w.date, "date") else w.date
                    wk = (today - wd).days // 7
                    for we in w.exercises:
                        for s in we.sets:
                            if s.weight and s.reps:
                                week_vol[wk] += s.weight * s.reps
                vol_last, vol_prev = week_vol.get(1, 0), week_vol.get(2, 0)
                if vol_last > 0 and vol_prev > 0:
                    vol_change = (vol_last - vol_prev) / vol_prev * 100
                    sign = "+" if vol_change >= 0 else ""
                    trend = "↑" if vol_change >= 5 else ("↓" if vol_change <= -5 else "→")
                    lines.append(
                        f"VOLUMEN: {trend}{sign}{vol_change:.0f}% vs sem. anterior"
                        + (" ⚠️ posible deload" if vol_change <= -20 else "")
                    )

        # ── Tracking nutricional (últimos 7 días) ────────────────────────────
        if f["nutrition"]:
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
                daily_fat  = [sum(m.total_fat  or 0 for m in ms) for ms in daily.values()]
                avg_cal  = sum(daily_cals) / days_tracked
                avg_prot = sum(daily_prot) / days_tracked
                avg_carb = sum(daily_carb) / days_tracked
                avg_fat  = sum(daily_fat)  / days_tracked
                lines.append(
                    f"NUTRICIÓN 7d ({days_tracked}/7 días): "
                    f"{avg_cal:.0f}kcal | P{avg_prot:.0f}g | C{avg_carb:.0f}g | G{avg_fat:.0f}g"
                )
                if goals:
                    cal_pct  = avg_cal  / goals.calories_goal * 100 if goals.calories_goal else 0
                    prot_pct = avg_prot / goals.protein_goal  * 100 if goals.protein_goal  else 0
                    lines.append(f"  Cumplimiento: kcal {cal_pct:.0f}% | proteína {prot_pct:.0f}%")
                food_freq: dict[str, int] = defaultdict(int)
                for m in meals:
                    for mf in m.foods:
                        if mf.food:
                            food_freq[mf.food.name] += 1
                top_foods = sorted(food_freq.items(), key=lambda x: x[1], reverse=True)[:4]
                if top_foods:
                    lines.append("  Frecuentes: " + ", ".join(f[0] for f in top_foods))
            else:
                lines.append("NUTRICIÓN: Sin registros en los últimos 7 días")

        return "\n".join(lines)

    _ROUTINE_CREATE_KEYWORDS = frozenset([
        'rutina', 'crea', 'crear', 'diseña', 'diseñar',
        'planifica', 'planificar', 'programa', 'programar',
        'arma', 'armar', 'quiero empezar', 'quiero entrenar',
    ])
    _ROUTINE_CONFIRM_KEYWORDS = frozenset([
        'agrégala', 'agrega', 'agregar', 'guárdala', 'guarda', 'guardar',
        'añade', 'añadir', 'sí agrégala', 'sí', 'si', 'dale', 'hazlo',
        'perfecto', 'ok', 'listo', 'genial', 'adelante',
    ])
    _NUTRITION_KEYWORDS = frozenset([
        'comer', 'dieta', 'calorías', 'calorias', 'proteína', 'proteinas',
        'carbohidrato', 'grasa', 'comida', 'alimento', 'nutrición', 'nutricion',
        'macros', 'déficit', 'deficit', 'superávit', 'superavit', 'kcal',
        'bulking', 'cutting', 'qué como', 'qué comer', 'desayuno', 'almuerzo', 'cena',
        'semana', 'semanal', '7 días', '7 dias', 'plan de una semana', 'menú semanal',
    ])
    _ADAPTIVE_KEYWORDS = frozenset([
        'fatiga', 'cansado', 'descanso', 'recuperar', 'recuperacion', 'recuperación',
        'perdí', 'perdi', 'ajustar', 'ajusta', 'adherencia',
        'falté', 'falte', 'no pude', 'días perdidos', 'dias perdidos',
        'semana pasada', 'esta semana', 'deload',
    ])
    _WORKOUT_KEYWORDS = frozenset([
        'ejercicio', 'entrené', 'entrenamiento', 'serie', 'repeticion', 'repetición',
        'progresión', 'progresion', 'fuerza', 'hipertrofia', 'músculo', 'musculo',
        'banca', 'sentadilla', 'dominada', 'volumen', 'gym', 'gimnasio',
        'última sesión', 'ultima sesion', 'cuánto levanto',
    ])

    def _detect_intent(self, message: str, history: list[dict]) -> str:
        """Clasifica la intención del mensaje para construir contexto mínimo."""
        msg = message.lower()

        if self._is_routine_request(message, history):
            return "routine"
        if any(k in msg for k in self._NUTRITION_KEYWORDS):
            return "nutrition"
        if any(k in msg for k in self._ADAPTIVE_KEYWORDS):
            return "adaptive"
        if any(k in msg for k in self._WORKOUT_KEYWORDS):
            return "workout"
        return "general"

    def _is_routine_request(self, message: str, history: list[dict]) -> bool:
        msg_lower = message.lower().strip()
        if any(k in msg_lower for k in self._ROUTINE_CREATE_KEYWORDS):
            return True
        if any(k in msg_lower for k in self._ROUTINE_CONFIRM_KEYWORDS):
            full_history = " ".join(m.get("content", "").lower() for m in history)
            return any(k in full_history for k in self._ROUTINE_CREATE_KEYWORDS)
        return False

    def _build_exercises_catalog(self, exercises: list) -> str:
        by_group: dict[str, list] = defaultdict(list)
        for ex in exercises:
            ex_type = getattr(ex, "exercise_type", "strength")
            by_group[ex.muscle_group].append(f"{ex.name} [{ex_type}]")
        lines = ["EJERCICIOS DISPONIBLES (usa el nombre exacto antes del [tipo]):"]
        for group, names in sorted(by_group.items()):
            lines.append(f"{group}: {' | '.join(names)}")
        return "\n".join(lines)

    def _extract_actions(self, raw: str) -> list[dict]:
        """Parsea el bloque ---ACTIONS--- tolerando múltiples arrays, JSON truncado o mal formado."""
        raw = re.sub(r"^```\w*\n?", "", raw).strip()
        raw = re.sub(r"\n?```$", "", raw).strip()

        def try_parse(s: str) -> list[dict] | None:
            try:
                parsed = json.loads(s)
                if isinstance(parsed, list):
                    return parsed
                if isinstance(parsed, dict):
                    return [parsed]
            except json.JSONDecodeError:
                return None

        # Intento 1: JSON bien formado
        result = try_parse(raw)
        if result is not None:
            return result

        # Intento 2: múltiples arrays, uno por línea
        actions: list[dict] = []
        for line in raw.splitlines():
            line = line.strip()
            if not line:
                continue
            r = try_parse(line)
            if r:
                actions.extend(r)
        if actions:
            return actions

        # Intento 3: JSON truncado — recuperar objetos completos
        # Busca el último '}' que cierra un objeto completo dentro del array
        last_close = raw.rfind('}')
        if last_close > 0:
            candidate = raw[:last_close + 1]
            # Asegurarse de que el array esté cerrado
            if not candidate.strip().startswith('['):
                candidate = '[' + candidate.lstrip('[')
            if not candidate.strip().endswith(']'):
                candidate = candidate + ']'
            result = try_parse(candidate)
            if result:
                logger.warning("JSON truncado reparado: recuperados %d objetos", len(result))
                return result

        logger.warning("No se pudo parsear acciones: %s", raw[:400])
        return []

    def _make_exercise_entry(self, ex_id: int) -> dict:
        return {"exercise_id": str(ex_id), "sets": 3, "reps": 10, "rest_seconds": 60, "notes": "", "duration_minutes": 30, "execution_mode": "sets_reps"}

    def _build_schedule_blob(
        self, day_of_week: str, exercise_ids: list[int], description: str
    ) -> str:
        """Mismo ejercicio en todos los días especificados (formato legacy)."""
        day_keys: list[str] = []
        for part in day_of_week.split(","):
            key = _DAY_TO_EN.get(part.strip().lower())
            if key:
                day_keys.append(key)
        if not day_keys:
            day_keys = ["monday"]

        entries = [self._make_exercise_entry(eid) for eid in exercise_ids]
        schedule = {day: [] for day in _ALL_DAYS_EN}
        for dk in day_keys:
            schedule[dk] = [dict(e) for e in entries]

        return json.dumps({
            "description": description or "",
            "schedule": schedule,
            "day_descriptions": {day: "" for day in _ALL_DAYS_EN},
        }, ensure_ascii=False)

    def _build_schedule_blob_per_day(
        self, day_entries: dict[str, list[dict]], description: str
    ) -> tuple[str, str]:
        """Distintos ejercicios y modalidades por día. Devuelve (blob_json, day_of_week_str)."""
        schedule = {day: [] for day in _ALL_DAYS_EN}
        days_es_used: list[str] = []

        for day_es, entries in day_entries.items():
            en_key = _DAY_TO_EN.get(day_es.strip().lower())
            if not en_key:
                continue
            days_es_used.append(day_es)
            schedule[en_key] = entries

        if not days_es_used:
            days_es_used = ["Lunes"]

        blob = json.dumps({
            "description": description or "",
            "schedule": schedule,
            "day_descriptions": {day: "" for day in _ALL_DAYS_EN},
        }, ensure_ascii=False)

        return blob, ", ".join(days_es_used)

    async def _parse_and_execute_actions(
        self, text: str, user: User, user_message: str = ""
    ) -> tuple[str, list[dict]]:
        if "---ACTIONS---" not in text:
            return text, []

        parts = text.split("---ACTIONS---", 1)
        clean_text = parts[0].strip()

        msg_lower = (user_message or "").strip().lower()
        confirm_triggers = [
            "guard", "sí", "si", "dale", "ok", "listo", "perfecto", "adelante",
            "confir", "registr", "agreg", "salv", "ponla", "ponlo", "métela", "mételo"
        ]
        is_save_command = any(trig in msg_lower for trig in confirm_triggers)
        initial_triggers = ["hazme", "crea", "diseña", "dame", "recomienda", "propón", "quiero", "necesito", "planifica"]
        is_initial_proposal = any(trig in msg_lower for trig in initial_triggers) and not any(w in msg_lower for w in ["y guarda", "y regístr", "y agreg", "guárdala", "guárdalo"])

        # Si es una petición inicial de propuesta y el usuario NO dio una orden explícita de guardar, ignoramos las acciones prematuras
        if is_initial_proposal and not is_save_command:
            logger.warning("Coach: ignorando ---ACTIONS--- prematuro en turno inicial (esperando confirmación del usuario)")
            return clean_text, []

        actions = self._extract_actions(parts[1])

        if not actions:
            return clean_text, []

        from app.application.services.routine_service import RoutineService
        from app.application.dto.routine_dto import RoutineCreate

        user_id = user.id
        results: list[dict] = []

        async def resolve_item_to_entry(item: str | dict) -> dict | None:
            if isinstance(item, str):
                name = item.strip()
                custom = {}
            elif isinstance(item, dict):
                name = (item.get("name") or item.get("exercise_name") or "").strip()
                custom = item
            else:
                return None

            if not name:
                return None

            # 1. Búsqueda exacta
            res = await self.db.execute(select(Exercise).where(Exercise.name == name))
            ex = res.scalar_one_or_none()
            if not ex:
                # 2. Búsqueda case-insensitive (ilike)
                res2 = await self.db.execute(select(Exercise).where(Exercise.name.ilike(name)))
                ex = res2.scalar_one_or_none()
            if not ex:
                # 3. Búsqueda parcial por palabra clave
                first_word = name.split()[0] if name.split() else name
                if len(first_word) >= 3:
                    res3 = await self.db.execute(select(Exercise).where(Exercise.name.ilike(f"%{first_word}%")))
                    ex = res3.scalars().first()
            if not ex:
                # 4. Crear el ejercicio dinámicamente si no existe en el catálogo
                try:
                    logger.warning("Coach: creando ejercicio automático '%s'", name)
                    new_ex = Exercise(
                        name=name,
                        muscle_group="General",
                        description="Ejercicio creado por FitCoach",
                        user_id=user_id,
                        exercise_type="strength",
                    )
                    self.db.add(new_ex)
                    await self.db.flush()
                    ex = new_ex
                except Exception as err:
                    logger.warning("Error creando ejercicio dinámico '%s': %s", name, err)
                    return None

            default_mode = "distance_time" if ex.muscle_group == "Cardio" else ("time_based" if getattr(ex, "exercise_type", "strength") in ["functional", "isometric"] else "sets_reps")
            mode = custom.get("execution_mode", default_mode)

            entry = {
                "exercise_id": str(ex.id),
                "sets": custom.get("sets", 3),
                "reps": custom.get("reps", 10),
                "rest_seconds": custom.get("rest_seconds", 60),
                "work_seconds": custom.get("work_seconds", 40),
                "duration_minutes": custom.get("duration_minutes", 30),
                "distance_meters": custom.get("distance_meters", 1000),
                "execution_mode": mode,
                "notes": custom.get("notes", ""),
            }
            return entry

        for action in actions:
            action_type = action.get("type", "create_routine")
            if action_type == "create_nutrition_plan":
                try:
                    from app.application.dto.nutrition_dto import NutritionPlanCreate
                    from app.application.services.nutrition_service import NutritionService
                    from app.domain.nutrition import NutritionPlan

                    plan_name = action.get("name", "Plan de Alimentación IA")
                    # Evitar duplicados si se creó recientemente
                    dup_res = await self.db.execute(
                        select(NutritionPlan).where(
                            NutritionPlan.user_id == user_id,
                            NutritionPlan.name == plan_name
                        ).order_by(NutritionPlan.id.desc())
                    )
                    existing_p = dup_res.scalars().first()
                    if existing_p and getattr(existing_p, "created_at", None) and (datetime.utcnow() - existing_p.created_at).total_seconds() < 45:
                        logger.warning("Coach: omitiendo plan nutricional duplicado id=%s '%s'", existing_p.id, existing_p.name)
                        results.append({
                            "type": "nutrition_plan_created",
                            "id": existing_p.id,
                            "name": existing_p.name,
                        })
                        continue

                    plan_data = NutritionPlanCreate(
                        name=plan_name,
                        description=action.get("description", "Plan de alimentación diseñado por FitCoach IA"),
                        plan_type=action.get("plan_type", "days_split"),
                        target_calories=float(action.get("target_calories") or 2000),
                        target_protein_g=float(action.get("target_protein_g") or 150),
                        target_carbs_g=float(action.get("target_carbs_g") or 200),
                        target_fat_g=float(action.get("target_fat_g") or 60),
                        meals_by_day=action.get("meals_by_day") or {},
                        is_active=True,
                    )
                    saved_plan = await NutritionService(self.db).create_nutrition_plan(user_id, plan_data)
                    logger.warning("Coach: plan nutricional guardado id=%s '%s'", saved_plan.id, saved_plan.name)
                    results.append({
                        "type": "nutrition_plan_created",
                        "id": saved_plan.id,
                        "name": saved_plan.name,
                    })
                except Exception:
                    logger.warning("Coach: error creando plan nutricional %s", action, exc_info=True)
                    await self.db.rollback()
                continue

            if action_type in ("add_to_routine", "update_routine_day"):
                try:
                    from app.domain.routine import Routine
                    from app.domain.exercise import Exercise
                    from app.application.services.routine_service import RoutineService
                    from app.application.dto.routine_dto import RoutineUpdate

                    routine_name = (action.get("routine_name") or action.get("name") or "").strip()
                    routine_id = action.get("routine_id")

                    routines_res = await self.db.execute(
                        select(Routine).where(Routine.user_id == user_id).options(selectinload(Routine.exercises))
                    )
                    user_routines = routines_res.scalars().all()

                    target_routine = None
                    if routine_id:
                        target_routine = next((r for r in user_routines if r.id == routine_id), None)
                    if not target_routine and routine_name:
                        target_routine = next((r for r in user_routines if r.name.lower() == routine_name.lower()), None)
                        if not target_routine:
                            target_routine = next((r for r in user_routines if routine_name.lower() in r.name.lower() or r.name.lower() in routine_name.lower()), None)
                    if not target_routine and len(user_routines) == 1:
                        target_routine = user_routines[0]

                    if target_routine:
                        day_es = (action.get("day") or "Lunes").strip()
                        day_key = _DAY_TO_EN.get(day_es.lower(), "monday")

                        schedule_data = {
                            "description": "",
                            "schedule": {d: [] for d in _ALL_DAYS_EN},
                            "day_descriptions": {d: "" for d in _ALL_DAYS_EN}
                        }
                        if target_routine.description:
                            try:
                                parsed_blob = json.loads(target_routine.description)
                                if isinstance(parsed_blob, dict) and "schedule" in parsed_blob:
                                    schedule_data["description"] = parsed_blob.get("description", "")
                                    schedule_data["schedule"].update(parsed_blob.get("schedule", {}))
                                    schedule_data["day_descriptions"].update(parsed_blob.get("day_descriptions", {}))
                            except Exception:
                                pass

                        new_entries = []
                        raw_ex_items = action.get("exercises") or []
                        for item in raw_ex_items:
                            entry = await resolve_item_to_entry(item)
                            if entry:
                                new_entries.append(entry)

                        if new_entries:
                            mode = action.get("mode", "append")
                            if mode == "replace":
                                schedule_data["schedule"][day_key] = new_entries
                            else:
                                schedule_data["schedule"][day_key] = list(schedule_data["schedule"].get(day_key, [])) + new_entries

                            en_to_es = {"monday": "Lunes", "tuesday": "Martes", "wednesday": "Miércoles", "thursday": "Jueves", "friday": "Viernes", "saturday": "Sábado", "sunday": "Domingo"}
                            active_days_es = [en_to_es[d] for d in _ALL_DAYS_EN if schedule_data["schedule"].get(d)]
                            updated_days_str = ", ".join(active_days_es) if active_days_es else target_routine.day_of_week

                            all_ex_ids = list(set([
                                int(e["exercise_id"])
                                for entries_list in schedule_data["schedule"].values()
                                for e in entries_list
                                if "exercise_id" in e and str(e["exercise_id"]).isdigit()
                            ]))

                            routine_update = RoutineUpdate(
                                description=json.dumps(schedule_data, ensure_ascii=False),
                                day_of_week=updated_days_str,
                                exercise_ids=all_ex_ids
                            )
                            await RoutineService(self.db).update_routine(target_routine.id, routine_update)

                            logger.warning(
                                "Coach: rutina '%s' actualizada id=%s día=%s con %d ejercicios nuevos",
                                target_routine.name, target_routine.id, en_to_es.get(day_key, day_es), len(new_entries)
                            )
                            results.append({
                                "type": "routine_updated",
                                "id": target_routine.id,
                                "name": target_routine.name,
                                "day": en_to_es.get(day_key, day_es),
                                "exercise_count": len(new_entries),
                            })
                except Exception:
                    logger.warning("Coach: error actualizando rutina %s", action, exc_info=True)
                    await self.db.rollback()
                continue

            if action_type != "create_routine":
                continue

            try:
                from app.domain.routine import Routine
                routine_name = action.get("name", "Rutina Personalizada")

                # Evitar duplicados si se creó recientemente
                dup_r_res = await self.db.execute(
                    select(Routine).where(
                        Routine.user_id == user_id,
                        Routine.name == routine_name
                    ).order_by(Routine.id.desc())
                )
                existing_r = dup_r_res.scalars().first()
                if existing_r and getattr(existing_r, "updated_at", None) and (datetime.utcnow() - existing_r.updated_at).total_seconds() < 45:
                    logger.warning("Coach: omitiendo rutina duplicada id=%s '%s'", existing_r.id, existing_r.name)
                    results.append({
                        "type": "routine_created",
                        "id": existing_r.id,
                        "name": existing_r.name,
                        "day_of_week": existing_r.day_of_week,
                    })
                    continue

                description_text = action.get("description", "")

                if "schedule" in action:
                    day_entries: dict[str, list[dict]] = {}
                    total_found = 0
                    for day_es, ex_items in action["schedule"].items():
                        entries = []
                        for item in list(ex_items)[:9]:
                            entry = await resolve_item_to_entry(item)
                            if entry:
                                entries.append(entry)
                        day_entries[day_es] = entries
                        total_found += len(entries)

                    description_blob, day_of_week = self._build_schedule_blob_per_day(
                        day_entries, description_text
                    )
                    logger.warning(
                        "Coach: creando '%s' (schedule dinámico) — días=%s ejercicios_total=%d",
                        action.get("name"), day_of_week, total_found,
                    )
                else:
                    exercise_names: list[str] = action.get("exercises", [])[:9]
                    entries = []
                    for name in exercise_names:
                        e = await resolve_item_to_entry(name)
                        if e:
                            entries.append(e)
                    day_of_week = action.get("day_of_week", "Lunes")
                    day_entries = {d.strip(): [dict(e) for e in entries] for d in day_of_week.split(",")}
                    description_blob, day_of_week = self._build_schedule_blob_per_day(day_entries, description_text)
                    total_found = len(entries)

                extracted_ex_ids = list(set([
                    int(e["exercise_id"])
                    for entries_list in day_entries.values()
                    for e in entries_list
                    if "exercise_id" in e and str(e["exercise_id"]).isdigit()
                ]))

                routine_data = RoutineCreate(
                    user_id=user_id,
                    name=action["name"],
                    day_of_week=day_of_week,
                    description=description_blob,
                    exercise_ids=extracted_ex_ids,
                )
                saved = await RoutineService(self.db).create_routine(routine_data)

                logger.warning(
                    "Coach: rutina guardada id=%s '%s' con %d ejercicios en '%s'",
                    saved.id, saved.name, total_found, day_of_week,
                )
                results.append({
                    "type": "routine_created",
                    "id": saved.id,
                    "name": saved.name,
                    "day_of_week": day_of_week,
                    "exercise_count": total_found,
                })
            except Exception:
                logger.warning("Coach: error creando rutina %s", action, exc_info=True)
                await self.db.rollback()


        if results and len(clean_text) < 10:
            upd = next((r for r in results if r["type"] == "routine_updated"), None)
            if upd:
                clean_text = f"✅ ¡Listo! Añadí los ejercicios al día **{upd['day']}** de tu rutina **{upd['name']}**."
            else:
                names = " y ".join(f'**{r["name"]}**' for r in results)
                clean_text = f"✅ ¡Listo! Creé {names} en tu plan."

        return clean_text, results

    _GROQ_MODEL = "llama-3.3-70b-versatile"

    _MODELS = [
        "openrouter/free",
        "moonshotai/kimi-k2.6:free",
        "meta-llama/llama-3.3-70b-instruct:free",
    ]

    async def _call_gemini(self, messages: list[dict], max_tokens: int = 512, temperature: float = 0.7) -> str | None:
        if not self._gemini_client:
            return None
        for model in ["gemini-3.5-flash-lite", "gemini-3.6-flash"]:
            try:
                response = await self._gemini_client.chat.completions.create(
                    model=model,
                    messages=messages,
                    max_tokens=max_tokens,
                    temperature=temperature,
                    timeout=25,
                )
                content = (response.choices[0].message.content or "").strip()
                if content:
                    logger.warning("Respuesta obtenida de Gemini (%s)", model)
                    return content
            except Exception as e:
                logger.warning("Gemini model %s error: %s", model, e)
        return None

    async def _call_groq(self, messages: list[dict], max_tokens: int = 512, temperature: float = 0.7) -> str | None:
        if not self._groq_client:
            return None
        try:
            response = await self._groq_client.chat.completions.create(
                model=self._GROQ_MODEL,
                messages=messages,
                max_tokens=max_tokens,
                temperature=temperature,
                timeout=30,
            )
            content = (response.choices[0].message.content or "").strip()
            if "User Safety: unsafe" in content or "Unauthorized Advice" in content or "Safety Categories:" in content:
                logger.warning("Groq response flagged by LlamaGuard safety: %s", content[:200])
                return None
            return content if content else None
        except AuthenticationError:
            logger.warning("Groq: API key inválida")
            return None
        except APIConnectionError:
            logger.warning("Groq: sin conexión")
            return None
        except Exception:
            logger.warning("Groq: error inesperado", exc_info=True)
            return None

    async def _call_llm(self, messages: list[dict], max_tokens: int = 512, temperature: float = 0.7) -> str:
        if not self._client:
            return "⚠️ OPENROUTER_API_KEY no configurada."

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
                if not content or "User Safety: unsafe" in content or "Unauthorized Advice" in content or "Safety Categories:" in content:
                    logger.warning("Empty or safety-flagged response from %s, trying next...", model)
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
        if not self._gemini_client and not self._groq_client and not self._client:
            return "⚠️ El coach IA no está configurado. Agrega GEMINI_API_KEY, GROQ_API_KEY o OPENROUTER_API_KEY al archivo .env."

        try:
            user_context = await self._build_user_context(user, intent="adaptive")
        except Exception:
            logger.warning("Error building context for proactive insight", exc_info=True)
            user_context = "CONTEXTO: Error temporal al cargar datos del usuario."

        prompt = (
            "Analiza los datos del usuario y genera UNA recomendación adaptativa concreta. "
            "Prioridad: (1) días perdidos recientemente → cómo retomar, "
            "(2) volumen bajo o fatiga → deload o descanso, "
            "(3) buena progresión → qué sigue, "
            "(4) hoy es día de entrenamiento → motiva con detalle. "
            "Sin datos → pide registrar la primera sesión. "
            "Máximo 3-4 líneas. Sin saludos. Directo a la observación."
        )

        messages = [
            {"role": "system", "content": SYSTEM_PROMPT + f"\n\n{user_context}"},
            {"role": "user", "content": prompt},
        ]
        res = await self._call_gemini(messages, max_tokens=256, temperature=0.6)
        if not res:
            res = await self._call_llm(messages, max_tokens=256, temperature=0.6)
        return res

    async def get_user_conversations(self, user_id: str) -> list[CoachConversation]:
        """Obtiene la lista de conversaciones del usuario"""
        result = await self.db.execute(
            select(CoachConversation)
            .where(CoachConversation.user_id == user_id)
            .order_by(CoachConversation.updated_at.desc())
        )
        return list(result.scalars().all())

    async def get_conversation(self, conversation_id: int, user_id: str) -> Optional[CoachConversation]:
        """Obtiene una conversación por ID comprobando el propietario"""
        result = await self.db.execute(
            select(CoachConversation).where(
                CoachConversation.id == conversation_id,
                CoachConversation.user_id == user_id,
            )
        )
        return result.scalar_one_or_none()

    async def create_conversation(self, user_id: str, title: str = "Nueva conversación") -> CoachConversation:
        """Crea un nuevo hilo de conversación"""
        conv = CoachConversation(
            user_id=user_id,
            title=title[:40],
            messages=json.dumps([]),
            created_at=datetime.utcnow(),
            updated_at=datetime.utcnow(),
        )
        self.db.add(conv)
        await self.db.commit()
        await self.db.refresh(conv)
        return conv

    async def delete_conversation(self, conversation_id: int, user_id: str) -> bool:
        """Elimina una conversación"""
        conv = await self.get_conversation(conversation_id, user_id)
        if not conv:
            return False
        await self.db.delete(conv)
        await self.db.commit()
        return True

    async def chat(
        self, user: User, message: str, history: list[dict] = [], conversation_id: Optional[int] = None
    ) -> tuple[str, list, int, str]:
        if not self._gemini_client and not self._client and not self._groq_client:
            return (
                "⚠️ El coach IA no está configurado. Agrega GEMINI_API_KEY, OPENROUTER_API_KEY o GROQ_API_KEY al archivo .env.",
                [],
                0,
                "",
            )

        # Cargar o crear conversación en base de datos
        conv = None
        if conversation_id:
            conv = await self.get_conversation(conversation_id, user.id)

        if not conv:
            title_clean = message.strip()[:35] if message.strip() else "Nueva conversación"
            conv = await self.create_conversation(user.id, title=title_clean)

        saved_messages = []
        try:
            saved_messages = json.loads(conv.messages or "[]")
        except Exception:
            saved_messages = []

        if not history and saved_messages:
            history = [{"role": m["role"], "content": m["content"]} for m in saved_messages if "role" in m and "content" in m]

        intent = self._detect_intent(message, history)

        try:
            user_context = await self._build_user_context(user, intent=intent)
        except Exception:
            logger.warning("Error building user context for intent=%s", intent, exc_info=True)
            user_context = "CONTEXTO: Error temporal al cargar datos. Responde con la información disponible."

        if intent in ("routine", "nutrition"):
            exercises = await ExerciseService(self.db).get_all_exercises(user.id)
            exercises_catalog = self._build_exercises_catalog(exercises) if exercises else ""
            system_content = (
                SYSTEM_PROMPT
                + f"\n\n{_TOOLS_PROMPT}"
                + (f"\n\n{exercises_catalog}" if exercises_catalog else "")
                + f"\n\n{user_context}"
            )
        else:
            system_content = SYSTEM_PROMPT + f"\n\n{user_context}"

        llm_messages = [{"role": "system", "content": system_content}]
        for msg in history:
            llm_messages.append({"role": msg["role"], "content": msg["content"]})
        llm_messages.append({"role": "user", "content": message})

        max_tok = 2500 if intent in ("routine", "nutrition") or "semana" in message.lower() or "7 d" in message.lower() else 512

        raw = None
        if self._gemini_client:
            raw = await self._call_gemini(llm_messages, max_tokens=max_tok, temperature=0.7)

        groq_no_internet = False
        if not raw and self._groq_client:
            try:
                raw = await self._call_groq(llm_messages, max_tokens=max_tok, temperature=0.7)
            except APIConnectionError:
                groq_no_internet = True
                logger.warning("Groq: sin conexión, omitiendo OpenRouter")

        if not raw and not groq_no_internet:
            raw = await self._call_llm(llm_messages, max_tokens=max_tok, temperature=0.7)
        elif not raw and groq_no_internet:
            raw = "📶 Sin conexión a internet. Verifica tu red e intenta de nuevo."

        logger.warning("Coach raw (intent=%s):\n%s", intent, raw[:2000] if raw else "None")

        clean_text, actions = await self._parse_and_execute_actions(raw or "", user, user_message=message)

        # Persistir mensajes en la conversación
        saved_messages.append({"role": "user", "content": message, "created_at": datetime.utcnow().isoformat()})
        saved_messages.append({
            "role": "assistant",
            "content": clean_text,
            "actions": actions,
            "created_at": datetime.utcnow().isoformat()
        })
        conv.messages = json.dumps(saved_messages, ensure_ascii=False)
        conv.updated_at = datetime.utcnow()
        await self.db.commit()

        return clean_text, actions, conv.id, conv.title
