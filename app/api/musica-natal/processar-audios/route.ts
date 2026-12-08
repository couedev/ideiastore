import { NextResponse } from "next/server";
import {
  getAudioRecoverySnapshot,
  recoverExistingAudioTask,
  submitAudioForOrder,
  syncAudioTask,
} from "../../../../lib/musica-natal-audio";
import { supabaseAdminFetch } from "../../../../lib/supabase-admin";

export const maxDuration = 180;

function safeMessage(error: unknown) {
  const message = String(error instanceof Error ? error.message : "Unknown processing error.");
  const redactedSecrets = [
    process.env.KIE_API_KEY,
    process.env.SUPABASE_SECRET_KEY,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    process.env.CRON_SECRET,
    process.env.KIE_WEBHOOK_HMAC_KEY,
  ].filter((secret): secret is string => Boolean(secret && secret.length >= 4));
  const redacted = redactedSecrets.reduce((text, secret) => text.split(secret).join("[redacted]"), message);
  return redacted
    .replace(/Bearer\s+[^\s,;"']+/gi, "Bearer [redacted]")
    .replace(/(authorization|api[-_ ]?key|token)(\s*[:=]\s*)[^\s,;"']+/gi, "$1$2[redacted]")
    .replace(/https?:\/\/[^\s,;"']+/gi, "[url]")
    .slice(0, 300);
}

function routeLog(level: "info" | "warn" | "error", event: string, details: Record<string, unknown>) {
  console[level](`[music-audio] route.${event}`, details);
}

async function snapshotSafely(orderId: string) {
  try {
    return await getAudioRecoverySnapshot(orderId);
  } catch (error) {
    routeLog("error", "snapshot.failed", { orderId, message: safeMessage(error) });
    return null;
  }
}

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  }
  if (!process.env.KIE_API_KEY) {
    return NextResponse.json({ error: "Consulta da KIE não configurada." }, { status: 503 });
  }

  const url = new URL(request.url);
  const orderId = url.searchParams.get("pedido");
  const requestedTaskId = url.searchParams.get("taskId");
  routeLog("info", "start", {
    mode: requestedTaskId ? "manual_recovery" : orderId ? "manual_submit" : "batch_recovery",
    hasOrderId: Boolean(orderId),
    hasTaskId: Boolean(requestedTaskId),
  });

  if (requestedTaskId && !orderId) {
    return NextResponse.json({ error: "Informe o pedido da tarefa existente." }, { status: 400 });
  }

  if (orderId && !requestedTaskId) {
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(orderId)) {
      return NextResponse.json({ error: "Pedido inválido." }, { status: 400 });
    }
    routeLog("info", "manual_submit.start", { orderId });
    let result: "queued" | "skipped" | "failed";
    try {
      result = await submitAudioForOrder(orderId);
    } catch (error) {
      routeLog("error", "manual_submit.failed", { orderId, message: safeMessage(error) });
      result = "failed";
    }
    const snapshot = await snapshotSafely(orderId);
    routeLog(result === "failed" ? "error" : "info", "manual_submit.complete", {
      orderId,
      result,
      audioStatus: snapshot?.audioStatus ?? null,
      hasTaskId: Boolean(snapshot?.taskId),
    });
    return NextResponse.json({
      mode: "manual_submit",
      processed: 1,
      ready: 0,
      queued: result === "queued" ? 1 : 0,
      failed: result === "failed" ? 1 : 0,
      skipped: result === "skipped" ? 1 : 0,
      items: [{ result, snapshot }],
    });
  }

  if (orderId && requestedTaskId) {
    routeLog("info", "manual_recovery.start", { orderId, taskId: requestedTaskId });
    let result: "ready" | "queued" | "skipped" | "failed";
    try {
      result = await recoverExistingAudioTask(orderId, requestedTaskId);
    } catch (error) {
      routeLog("error", "manual_recovery.failed", {
        orderId,
        taskId: requestedTaskId,
        message: safeMessage(error),
      });
      result = "failed";
    }
    const snapshot = await snapshotSafely(orderId);
    routeLog(result === "failed" ? "error" : "info", "manual_recovery.complete", {
      orderId,
      taskId: requestedTaskId,
      result,
      audioStatus: snapshot?.audioStatus ?? null,
      storagePath: snapshot?.storagePath ?? null,
    });
    return NextResponse.json({
      mode: "manual_recovery",
      processed: 1,
      ready: result === "ready" ? 1 : 0,
      queued: result === "queued" ? 1 : 0,
      failed: result === "failed" ? 1 : 0,
      skipped: result === "skipped" ? 1 : 0,
      items: [{ result, snapshot }],
    });
  }

  const params = new URLSearchParams({
    select: "id,kie_task_id,audio_status,audio_tentativas,audio_storage_path,audio_duration_seconds,audio_ultimo_erro",
    status: "eq.paid",
    letra_status: "eq.ready",
    audio_status: "in.(queued,storing,failed)",
    kie_task_id: "not.is.null",
    order: "criado_em.asc",
    limit: "3",
  });

  try {
    const response = await supabaseAdminFetch(`/rest/v1/musicas_natalinas?${params}`);
    if (!response.ok) {
      const detail = safeMessage(await response.text().catch(() => ""));
      routeLog("error", "batch_query.failed", { httpStatus: response.status, detail: detail || null });
      throw new Error(`Pending audio query failed (${response.status}).`);
    }
    const orders = await response.json() as Array<{ id: string; kie_task_id: string; audio_status: string }>;
    routeLog("info", "batch_query.complete", {
      orderCount: orders.length,
      statuses: orders.map((order) => order.audio_status),
      hasTaskIds: orders.map((order) => Boolean(order.kie_task_id)),
    });

    const items = [];
    for (const order of orders) {
      let result: "ready" | "queued" | "skipped" | "failed";
      try {
        routeLog("info", "batch_item.start", { orderId: order.id, taskId: order.kie_task_id, audioStatus: order.audio_status });
        result = await syncAudioTask(order.id, order.kie_task_id);
      } catch (error) {
        routeLog("error", "batch_item.failed", {
          orderId: order.id,
          taskId: order.kie_task_id,
          message: safeMessage(error),
        });
        result = "failed";
      }
      const snapshot = await snapshotSafely(order.id);
      routeLog(result === "failed" ? "error" : "info", "batch_item.complete", {
        orderId: order.id,
        taskId: order.kie_task_id,
        result,
        audioStatus: snapshot?.audioStatus ?? null,
        storagePath: snapshot?.storagePath ?? null,
      });
      items.push({ orderId: order.id, taskId: order.kie_task_id, result, snapshot });
    }

    const pendingParams = new URLSearchParams({
      select: "id",
      status: "eq.paid",
      letra_status: "eq.ready",
      audio_status: "eq.pending",
      audio_tentativas: "lt.3",
      kie_task_id: "is.null",
      order: "criado_em.asc",
      limit: "3",
    });
    const pendingResponse = await supabaseAdminFetch(`/rest/v1/musicas_natalinas?${pendingParams}`);
    if (!pendingResponse.ok) throw new Error(`Pending audio submission query failed (${pendingResponse.status}).`);
    const pendingOrders = await pendingResponse.json() as Array<{ id: string }>;
    routeLog("info", "pending_submission_query.complete", { orderCount: pendingOrders.length });
    for (const order of pendingOrders) {
      let result: "queued" | "skipped" | "failed";
      try {
        result = await submitAudioForOrder(order.id);
      } catch (error) {
        routeLog("error", "pending_submission.failed", { orderId: order.id, message: safeMessage(error) });
        result = "failed";
      }
      const snapshot = await snapshotSafely(order.id);
      items.push({ orderId: order.id, taskId: snapshot?.taskId ?? null, result, snapshot });
    }

    return NextResponse.json({
      processed: items.length,
      ready: items.filter((item) => item.result === "ready").length,
      queued: items.filter((item) => item.result === "queued").length,
      failed: items.filter((item) => item.result === "failed").length,
      skipped: items.filter((item) => item.result === "skipped").length,
      items,
    });
  } catch (error) {
    routeLog("error", "batch_query.error", { message: safeMessage(error) });
    return NextResponse.json({ error: "Falha temporária no processamento." }, { status: 503 });
  }
}
