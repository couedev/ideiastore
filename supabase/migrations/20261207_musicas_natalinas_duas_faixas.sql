-- Aplicar depois de 20261207_musicas_natalinas_audio.sql.
-- Mantém os campos escalares antigos para compatibilidade e registra as faixas retornadas pela KIE.
ALTER TABLE public.musicas_natalinas
  ADD COLUMN IF NOT EXISTS audio_tracks jsonb NOT NULL DEFAULT '[]'::jsonb;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.musicas_natalinas'::regclass
      AND conname = 'musicas_natalinas_audio_tracks_array_check'
  ) THEN
    ALTER TABLE public.musicas_natalinas
      ADD CONSTRAINT musicas_natalinas_audio_tracks_array_check
      CHECK (jsonb_typeof(audio_tracks) = 'array');
  END IF;
END $$;
