import { NextResponse } from "next/server";
import { generateLyricsForOrder } from "../../../../lib/musica-natal-letras";
import { supabaseAdminFetch } from "../../../../lib/supabase-admin";

export const maxDuration = 120;

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return NextResponse.json({ error: "Processamento não configurado." }, { status: 503 });
  if (request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  }
  if (!process.env.GROQ_API_KEY) {
    return NextResponse.json({ error: "Geração de letras não configurada." }, { status: 503 });
  }

  const requestedOrderId = new URL(request.url).searchParams.get("pedido");
  if (requestedOrderId !== null) {
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(requestedOrderId)) {
      return NextResponse.json({ error: "Pedido inválido." }, { status: 400 });
    }
    try {
      const result = await generateLyricsForOrder(requestedOrderId);
      return NextResponse.json({
        processed: result === "skipped" ? 0 : 1,
        ready: result === "ready" ? 1 : 0,
        failed: result === "failed" ? 1 : 0,
        skipped: result === "skipped" ? 1 : 0,
      });
    } catch (error) {
      console.error("Falha ao reprocessar letra de um pedido", {
        message: error instanceof Error ? error.message : "erro desconhecido",
      });
      return NextResponse.json({ error: "Falha temporária no processamento." }, { status: 503 });
    }
  }

  const expiredLease = new Date(Date.now() - 5 * 60 * 1000).toISOString();
  const params = new URLSearchParams({
    select: "id",
    status: "eq.paid",
    letra_tentativas: "lt.3",
    or: `(letra_status.in.(pending,failed),and(letra_status.eq.generating,letra_lease_ate.lt.${expiredLease}))`,
    order: "criado_em.asc",
    limit: "5",
  });

  try {
    const response = await supabaseAdminFetch(`/rest/v1/musicas_natalinas?${params}`);
    if (!response.ok) throw new Error(`Consulta de letras pendentes retornou ${response.status}.`);
    const orders = await response.json() as Array<{ id: string }>;
    const results = await Promise.allSettled(orders.map((order) => generateLyricsForOrder(order.id)));
    return NextResponse.json({
      processed: orders.length,
      ready: results.filter((result) => result.status === "fulfilled" && result.value === "ready").length,
      failed: results.filter((result) => result.status === "rejected"
        || (result.status === "fulfilled" && result.value === "failed")).length,
    });
  } catch (error) {
    console.error("Falha ao reprocessar letras pendentes", {
      message: error instanceof Error ? error.message : "erro desconhecido",
    });
    return NextResponse.json({ error: "Falha temporária no processamento." }, { status: 503 });
  }
}
