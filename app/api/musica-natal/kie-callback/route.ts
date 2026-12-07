import { after, NextResponse } from "next/server";
import { bindKieTaskFromCallback, syncAudioTask, verifyKieCallbackToken, verifyKieWebhookSignature } from "../../../../lib/musica-natal-audio";

export const maxDuration = 180;

export async function POST(request: Request) {
  const url = new URL(request.url);
  const orderId = url.searchParams.get("pedido") ?? "";
  try {
    if (!verifyKieCallbackToken(orderId, url.searchParams.get("token"))) {
      return NextResponse.json({ error: "Callback não autorizado." }, { status: 401 });
    }
  } catch {
    return NextResponse.json({ error: "Callback indisponível." }, { status: 503 });
  }

  const raw = await request.text();
  if (Buffer.byteLength(raw, "utf8") > 64 * 1024) {
    return NextResponse.json({ error: "Payload muito grande." }, { status: 413 });
  }
  let payload: { code?: unknown; data?: { task_id?: unknown; callbackType?: unknown } };
  try {
    payload = JSON.parse(raw);
  } catch {
    return NextResponse.json({ error: "JSON inválido." }, { status: 400 });
  }
  const taskId = payload.data?.task_id;
  if (typeof taskId !== "string" || !taskId || taskId.length > 256
    || !verifyKieWebhookSignature(taskId, request.headers)) {
    return NextResponse.json({ error: "Callback inválido." }, { status: 401 });
  }
  if (payload.code === 200 && payload.data?.callbackType !== "complete") {
    return NextResponse.json({ received: true });
  }

  // O resultado recebido não é usado como fonte de verdade: consultamos a tarefa na Kie.
  after(async () => {
    try {
      if (await bindKieTaskFromCallback(orderId, taskId)) await syncAudioTask(orderId, taskId);
    } catch (error) {
      console.error("Falha ao processar callback da Kie", {
        orderId,
        message: error instanceof Error ? error.message : "erro desconhecido",
      });
    }
  });
  return NextResponse.json({ received: true });
}
