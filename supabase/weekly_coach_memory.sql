-- Fase 1: memoria del coach entre semanas.
-- Ejecuta este script completo en Supabase -> SQL Editor -> Run.
-- Es idempotente: puedes volver a ejecutarlo sin errores si ya existe.

-- Persiste cada análisis semanal generado por la IA (generateWeeklyAnalysis)
-- para que la semana siguiente pueda leer qué se recomendó y qué riesgos se
-- señalaron, y contrastarlo con lo que realmente ocurrió.
CREATE TABLE IF NOT EXISTS public.weekly_coach_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id character varying NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  week_start date NOT NULL,
  week_end date,
  score integer,
  tier text,
  headline text,
  summary text,
  strength_analysis text,
  cardio_analysis text,
  risks_and_gaps jsonb DEFAULT '[]'::jsonb,
  highlights jsonb DEFAULT '[]'::jsonb,
  recommendations jsonb DEFAULT '[]'::jsonb,
  week_data jsonb,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  UNIQUE (user_id, week_start)
);

ALTER TABLE public.weekly_coach_reports ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "weekly_coach_reports_own_all" ON public.weekly_coach_reports;
CREATE POLICY "weekly_coach_reports_own_all" ON public.weekly_coach_reports
  FOR ALL
  USING (auth.uid()::text = user_id::text)
  WITH CHECK (auth.uid()::text = user_id::text);
