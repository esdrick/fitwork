-- Políticas de Row Level Security (RLS) para FitWork en Supabase
-- Ejecuta este script completo en Supabase -> SQL Editor -> Run.
-- Es idempotente: puedes volver a ejecutarlo sin errores si ya existe alguna política.
-- Se usa ::text en ambos lados para compatibilidad tanto si las columnas son uuid como varchar/text.

-- 1. USERS
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "users_own_all" ON public.users;
CREATE POLICY "users_own_all" ON public.users
  FOR ALL
  USING (auth.uid()::text = id::text)
  WITH CHECK (auth.uid()::text = id::text);

-- 2. TABLAS PRIVADAS POR USUARIO (user_id = auth.uid())
ALTER TABLE public.body_weights ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "body_weights_own_all" ON public.body_weights;
CREATE POLICY "body_weights_own_all" ON public.body_weights
  FOR ALL
  USING (auth.uid()::text = user_id::text)
  WITH CHECK (auth.uid()::text = user_id::text);

ALTER TABLE public.coach_conversations ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "coach_conversations_own_all" ON public.coach_conversations;
CREATE POLICY "coach_conversations_own_all" ON public.coach_conversations
  FOR ALL
  USING (auth.uid()::text = user_id::text)
  WITH CHECK (auth.uid()::text = user_id::text);

ALTER TABLE public.daily_logs ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "daily_logs_own_all" ON public.daily_logs;
CREATE POLICY "daily_logs_own_all" ON public.daily_logs
  FOR ALL
  USING (auth.uid()::text = user_id::text)
  WITH CHECK (auth.uid()::text = user_id::text);

ALTER TABLE public.meals ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "meals_own_all" ON public.meals;
CREATE POLICY "meals_own_all" ON public.meals
  FOR ALL
  USING (auth.uid()::text = user_id::text)
  WITH CHECK (auth.uid()::text = user_id::text);

ALTER TABLE public.nutrition_goals ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "nutrition_goals_own_all" ON public.nutrition_goals;
CREATE POLICY "nutrition_goals_own_all" ON public.nutrition_goals
  FOR ALL
  USING (auth.uid()::text = user_id::text)
  WITH CHECK (auth.uid()::text = user_id::text);

ALTER TABLE public.nutrition_plans ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "nutrition_plans_own_all" ON public.nutrition_plans;
CREATE POLICY "nutrition_plans_own_all" ON public.nutrition_plans
  FOR ALL
  USING (auth.uid()::text = user_id::text)
  WITH CHECK (auth.uid()::text = user_id::text);

ALTER TABLE public.workouts ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "workouts_own_all" ON public.workouts;
CREATE POLICY "workouts_own_all" ON public.workouts
  FOR ALL
  USING (auth.uid()::text = user_id::text)
  WITH CHECK (auth.uid()::text = user_id::text);

-- 3. TABLAS HIJAS DE WORKOUTS Y MEALS
ALTER TABLE public.workout_exercises ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "workout_exercises_own_all" ON public.workout_exercises;
CREATE POLICY "workout_exercises_own_all" ON public.workout_exercises
  FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.workouts w
      WHERE w.id = workout_id AND w.user_id::text = auth.uid()::text
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.workouts w
      WHERE w.id = workout_id AND w.user_id::text = auth.uid()::text
    )
  );

ALTER TABLE public.sets ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "sets_own_all" ON public.sets;
CREATE POLICY "sets_own_all" ON public.sets
  FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.workout_exercises we
      JOIN public.workouts w ON w.id = we.workout_id
      WHERE we.id = workout_exercise_id AND w.user_id::text = auth.uid()::text
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.workout_exercises we
      JOIN public.workouts w ON w.id = we.workout_id
      WHERE we.id = workout_exercise_id AND w.user_id::text = auth.uid()::text
    )
  );

ALTER TABLE public.meal_foods ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "meal_foods_own_all" ON public.meal_foods;
CREATE POLICY "meal_foods_own_all" ON public.meal_foods
  FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.meals m
      WHERE m.id = meal_id AND m.user_id::text = auth.uid()::text
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.meals m
      WHERE m.id = meal_id AND m.user_id::text = auth.uid()::text
    )
  );

-- 4. ROUTINES Y ROUTINE_EXERCISES (propias, públicas y de sistema)
ALTER TABLE public.routines ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "routines_select" ON public.routines;
CREATE POLICY "routines_select" ON public.routines
  FOR SELECT
  USING (auth.uid()::text = user_id::text OR is_public = true OR is_system = true);

DROP POLICY IF EXISTS "routines_insert_own" ON public.routines;
CREATE POLICY "routines_insert_own" ON public.routines
  FOR INSERT
  WITH CHECK (auth.uid()::text = user_id::text AND COALESCE(is_system, false) = false);

DROP POLICY IF EXISTS "routines_update_own" ON public.routines;
CREATE POLICY "routines_update_own" ON public.routines
  FOR UPDATE
  USING (auth.uid()::text = user_id::text AND COALESCE(is_system, false) = false)
  WITH CHECK (auth.uid()::text = user_id::text AND COALESCE(is_system, false) = false);

DROP POLICY IF EXISTS "routines_delete_own" ON public.routines;
CREATE POLICY "routines_delete_own" ON public.routines
  FOR DELETE
  USING (auth.uid()::text = user_id::text AND COALESCE(is_system, false) = false);

ALTER TABLE public.routine_exercises ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "routine_exercises_select" ON public.routine_exercises;
CREATE POLICY "routine_exercises_select" ON public.routine_exercises
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.routines r
      WHERE r.id = routine_id AND (r.user_id::text = auth.uid()::text OR r.is_public = true OR r.is_system = true)
    )
  );

DROP POLICY IF EXISTS "routine_exercises_write_own" ON public.routine_exercises;
CREATE POLICY "routine_exercises_write_own" ON public.routine_exercises
  FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.routines r
      WHERE r.id = routine_id AND r.user_id::text = auth.uid()::text AND COALESCE(r.is_system, false) = false
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.routines r
      WHERE r.id = routine_id AND r.user_id::text = auth.uid()::text AND COALESCE(r.is_system, false) = false
    )
  );

-- 5. EXERCISES (propios y de sistema)
ALTER TABLE public.exercises ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "exercises_select" ON public.exercises;
CREATE POLICY "exercises_select" ON public.exercises
  FOR SELECT
  USING (is_system = true OR auth.uid()::text = created_by::text);

DROP POLICY IF EXISTS "exercises_insert_own" ON public.exercises;
CREATE POLICY "exercises_insert_own" ON public.exercises
  FOR INSERT
  WITH CHECK (auth.uid()::text = created_by::text AND COALESCE(is_system, false) = false);

DROP POLICY IF EXISTS "exercises_update_own" ON public.exercises;
CREATE POLICY "exercises_update_own" ON public.exercises
  FOR UPDATE
  USING (auth.uid()::text = created_by::text AND COALESCE(is_system, false) = false)
  WITH CHECK (auth.uid()::text = created_by::text AND COALESCE(is_system, false) = false);

DROP POLICY IF EXISTS "exercises_delete_own" ON public.exercises;
CREATE POLICY "exercises_delete_own" ON public.exercises
  FOR DELETE
  USING (auth.uid()::text = created_by::text AND COALESCE(is_system, false) = false);

-- 6. FOODS (catálogo compartido para usuarios autenticados)
ALTER TABLE public.foods ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "foods_auth_select" ON public.foods;
CREATE POLICY "foods_auth_select" ON public.foods
  FOR SELECT
  USING (auth.role() = 'authenticated');

DROP POLICY IF EXISTS "foods_auth_insert" ON public.foods;
CREATE POLICY "foods_auth_insert" ON public.foods
  FOR INSERT
  WITH CHECK (auth.role() = 'authenticated');
