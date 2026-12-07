-- Executar após 20261207_musicas_natalinas.sql.
ALTER TABLE public.musicas_natalinas
  ADD COLUMN IF NOT EXISTS letra text,
  ADD COLUMN IF NOT EXISTS letra_status text NOT NULL DEFAULT 'pending',
  ADD COLUMN IF NOT EXISTS letra_tentativas integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS letra_lease_ate timestamptz,
  ADD COLUMN IF NOT EXISTS letra_ultimo_erro text,
  ADD COLUMN IF NOT EXISTS letra_gerada_em timestamptz,
  ADD COLUMN IF NOT EXISTS letra_modelo text;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.musicas_natalinas'::regclass
      AND conname = 'musicas_natalinas_letra_status_check'
  ) THEN
    ALTER TABLE public.musicas_natalinas
      ADD CONSTRAINT musicas_natalinas_letra_status_check
      CHECK (letra_status IN ('pending', 'generating', 'ready', 'failed'));
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS musicas_natalinas_letras_pendentes_idx
  ON public.musicas_natalinas (criado_em)
  WHERE status = 'paid' AND letra_status <> 'ready';
