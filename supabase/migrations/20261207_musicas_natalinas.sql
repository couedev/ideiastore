-- Aplicar antes de disponibilizar o checkout da música e o webhook atualizado.
CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS public.musicas_natalinas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  nomes text[] NOT NULL,
  detalhes text[] NOT NULL,
  nome_familia text NOT NULL DEFAULT '',
  usuario_id uuid REFERENCES public.usuarios(id),
  sereja_venda_id text UNIQUE,
  status text NOT NULL DEFAULT 'draft',
  criado_em timestamptz NOT NULL DEFAULT now(),
  expira_em timestamptz NOT NULL DEFAULT (now() + interval '30 days'),
  CONSTRAINT musicas_natalinas_membros_check CHECK (
    cardinality(nomes) BETWEEN 1 AND 12 AND cardinality(detalhes) = cardinality(nomes)
  ),
  CONSTRAINT musicas_natalinas_nome_familia_check CHECK (char_length(nome_familia) <= 80),
  CONSTRAINT musicas_natalinas_status_check CHECK (status IN ('draft', 'paid', 'refunded', 'chargeback'))
);

CREATE INDEX IF NOT EXISTS musicas_natalinas_usuario_idx
  ON public.musicas_natalinas (usuario_id, criado_em DESC);

ALTER TABLE public.musicas_natalinas ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.musicas_natalinas FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.musicas_natalinas TO service_role;

CREATE OR REPLACE FUNCTION public.finalizar_musica_natal_da_venda(
  p_rascunho_id uuid,
  p_usuario_id uuid,
  p_venda_id text
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_pedido public.musicas_natalinas%ROWTYPE;
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.compras
    WHERE usuario_id = p_usuario_id AND sereja_venda_id = p_venda_id AND status = 'paid'
  ) THEN
    RAISE EXCEPTION 'Esta venda não tem pagamento aprovado.';
  END IF;

  SELECT * INTO v_pedido FROM public.musicas_natalinas
  WHERE id = p_rascunho_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Rascunho da música não encontrado.'; END IF;

  IF v_pedido.status = 'paid' AND v_pedido.usuario_id = p_usuario_id
    AND v_pedido.sereja_venda_id = p_venda_id THEN
    RETURN v_pedido.id;
  END IF;
  IF v_pedido.status <> 'draft' OR v_pedido.sereja_venda_id IS NOT NULL THEN
    RAISE EXCEPTION 'Rascunho já vinculado a outra venda.';
  END IF;

  UPDATE public.musicas_natalinas
  SET usuario_id = p_usuario_id, sereja_venda_id = p_venda_id, status = 'paid'
  WHERE id = p_rascunho_id;
  RETURN p_rascunho_id;
END;
$$;

REVOKE ALL ON FUNCTION public.finalizar_musica_natal_da_venda(uuid, uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.finalizar_musica_natal_da_venda(uuid, uuid, text) TO service_role;
