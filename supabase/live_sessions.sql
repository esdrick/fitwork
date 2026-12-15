-- Respaldo en Supabase de la sesión de entrenamiento EN VIVO en curso (pausar/reanudar
-- entre dispositivos). localStorage sigue siendo la fuente de verdad inmediata/offline;
-- esta tabla es solo un espejo best-effort para poder reanudar desde otro dispositivo.
-- Ejecuta este script completo en Supabase -> SQL Editor -> Run. Es idempotente.

CREATE TABLE IF NOT EXISTS public.live_sessions (
  user_id uuid NOT NULL,
  date_key text NOT NULL,
  routine_id bigint,
  session_day text,
  target_date timestamptz,
  start_time timestamptz,
  active_workout_id bigint,
  active_exercises jsonb NOT NULL DEFAULT '[]'::jsonb,
  exercise_sets jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, date_key)
);

ALTER TABLE public.live_sessions ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "live_sessions_own_all" ON public.live_sessions;
CREATE POLICY "live_sessions_own_all" ON public.live_sessions
  FOR ALL
  USING (auth.uid()::text = user_id::text)
  WITH CHECK (auth.uid()::text = user_id::text);
