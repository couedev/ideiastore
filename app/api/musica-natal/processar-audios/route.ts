import { NextResponse } from "next/server";
import { submitAudioForOrder, syncAudioTask } from "../../../../lib/musica-natal-audio";
import { supabaseAdminFetch } from "../../../../lib/supabase-admin";

export const maxDuration = 180;

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  }
  if (!process.env.KIE_API_KEY || !process.env.SITE_URL) {
    return NextResponse.json({ error: "Geração de áudio não configurada." }, { status: 503 });
  }
  const params = new URLSearchParams({
    select: "id,kie_task_id",
    status: "eq.paid",
    letra_status: "eq.ready",
    or: "(and(audio_status.in.(queued,storing),kie_task_id.not.is.null),and(audio_status.in.(pending,failed,submitting),audio_tentativas.lt.3,kie_task_id.is.null))",
    order: "criado_em.asc",
    limit: "3",
  });
  try {
    const response = await supabaseAdminFetch(`/rest/v1/musicas_natalinas?${params}`);
    if (!response.ok) throw new Error(`Consulta de áudios pendentes retornou ${response.status}.`);
    const orders = await response.json() as Array<{ id: string; kie_task_id: string | null }>;
    const results = [];
    for (const order of orders) {
      try {
        results.push(order.kie_task_id
          ? await syncAudioTask(order.id, order.kie_task_id)
          : await submitAudioForOrder(order.id));
      } catch (error) {
        console.error("Falha ao recuperar áudio pendente", {
          orderId: order.id,
          message: error instanceof Error ? error.message : "erro desconhecido",
        });
        results.push("failed");
      }
    }
    return NextResponse.json({
      processed: orders.length,
      ready: results.filter((result) => result === "ready").length,
      queued: results.filter((result) => result === "queued").length,
      failed: results.filter((result) => result === "failed").length,
    });
  } catch (error) {
    console.error("Falha ao consultar áudios pendentes", {
      message: error instanceof Error ? error.message : "erro desconhecido",
    });
    return NextResponse.json({ error: "Falha temporária no processamento." }, { status: 503 });
  }
}
