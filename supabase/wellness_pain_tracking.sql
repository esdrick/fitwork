-- Fase 3: registro estructurado de dolor/molestia por zona corporal.
-- Ejecuta este script completo en Supabase -> SQL Editor -> Run.
-- Es idempotente: puedes volver a ejecutarlo sin errores si ya existe.

ALTER TABLE public.daily_logs ADD COLUMN IF NOT EXISTS soreness_level smallint;
ALTER TABLE public.daily_logs ADD COLUMN IF NOT EXISTS pain_areas text[];
