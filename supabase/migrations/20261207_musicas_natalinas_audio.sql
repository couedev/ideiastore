-- Aplicar depois de 20261207_musicas_natalinas_letras.sql.
ALTER TABLE public.musicas_natalinas
  ADD COLUMN IF NOT EXISTS audio_status text NOT NULL DEFAULT 'pending',
  ADD COLUMN IF NOT EXISTS audio_tentativas integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS audio_lease_ate timestamptz,
  ADD COLUMN IF NOT EXISTS audio_ultimo_erro text,
  ADD COLUMN IF NOT EXISTS kie_task_id text,
  ADD COLUMN IF NOT EXISTS audio_storage_path text,
  ADD COLUMN IF NOT EXISTS audio_duration_seconds numeric,
  ADD COLUMN IF NOT EXISTS audio_gerado_em timestamptz;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.musicas_natalinas'::regclass
      AND conname = 'musicas_natalinas_audio_status_check'
  ) THEN
    ALTER TABLE public.musicas_natalinas
      ADD CONSTRAINT musicas_natalinas_audio_status_check
      CHECK (audio_status IN ('pending', 'submitting', 'queued', 'storing', 'ready', 'failed'));
  END IF;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS musicas_natalinas_kie_task_idx
  ON public.musicas_natalinas (kie_task_id) WHERE kie_task_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS musicas_natalinas_audio_pendente_idx
  ON public.musicas_natalinas (criado_em)
  WHERE status = 'paid' AND letra_status = 'ready' AND audio_status <> 'ready';

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('musicas-natalinas', 'musicas-natalinas', false, 20971520, ARRAY['audio/mpeg'])
ON CONFLICT (id) DO UPDATE SET
  public = false,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;
