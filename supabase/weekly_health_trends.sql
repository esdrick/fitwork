-- Fase 4: histórico estructurado de bienestar y nutrición por semana.
-- Ejecuta este script completo en Supabase -> SQL Editor -> Run.
-- Es idempotente: puedes volver a ejecutarlo sin errores si ya existe.

-- Amplía weekly_coach_reports (ya usado como memoria del coach entre semanas,
-- ver weekly_coach_memory.sql) con los promedios de la semana para sueño,
-- ánimo, dolor y nutrición. Así el análisis de entrenamiento, bienestar y
-- dietas vive en una sola fila por semana y se puede graficar su tendencia
-- a lo largo de meses sin tener que re-escanear el histórico diario crudo.
ALTER TABLE public.weekly_coach_reports
  ADD COLUMN IF NOT EXISTS avg_sleep_hours numeric,
  ADD COLUMN IF NOT EXISTS avg_mood numeric,
  ADD COLUMN IF NOT EXISTS avg_soreness_level numeric,
  ADD COLUMN IF NOT EXISTS top_pain_areas jsonb DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS wellness_days_logged integer,
  ADD COLUMN IF NOT EXISTS avg_calories numeric,
  ADD COLUMN IF NOT EXISTS avg_protein_g numeric,
  ADD COLUMN IF NOT EXISTS calories_goal integer,
  ADD COLUMN IF NOT EXISTS protein_goal integer,
  ADD COLUMN IF NOT EXISTS nutrition_days_logged integer;
