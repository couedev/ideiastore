import { createHmac, timingSafeEqual } from "node:crypto";
import { supabaseAdminFetch } from "./supabase-admin";

type AudioStatus = "pending" | "submitting" | "queued" | "storing" | "ready" | "failed";
type MusicOrder = {
  id: string;
  status: "draft" | "paid" | "refunded" | "chargeback";
  nome_familia: string;
  letra: string | null;
  letra_status: string;
  audio_status: AudioStatus;
  audio_tentativas: number;
  audio_lease_ate: string | null;
  audio_ultimo_erro: string | null;
  audio_storage_path?: string | null;
  audio_duration_seconds?: number | null;
  audio_tracks?: StoredAudioTrack[] | null;
  kie_task_id: string | null;
};
type StoredAudioTrack = { id: string; title: string; storagePath: string; durationSeconds: number };
type KieTrack = { id?: unknown; title?: unknown; audio_url?: unknown; duration?: unknown };
type SelectedAudioTrack = { id: string; title: string; url: string; duration: number };
type KieTask = {
  taskId?: unknown;
  state?: unknown;
  status?: unknown;
  failMsg?: unknown;
  errorMessage?: unknown;
  response?: unknown;
  resultJson?: unknown;
};

const bucket = "musicas-natalinas";
const maxAttempts = 3;
const maxAudioBytes = 20 * 1024 * 1024;
const maxTracksPerOrder = 2;
const orderIdPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function kieKey() {
  const key = process.env.KIE_API_KEY;
  if (!key) throw new Error("KIE_API_KEY não configurada.");
  return key;
}

function asObject(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown>
    : null;
}

function safeDiagnosticText(value: string) {
  const redactedSecrets = [
    process.env.KIE_API_KEY,
    process.env.SUPABASE_SECRET_KEY,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    process.env.CRON_SECRET,
    process.env.KIE_WEBHOOK_HMAC_KEY,
  ].filter((secret): secret is string => Boolean(secret && secret.length >= 4));
  const redacted = redactedSecrets.reduce((text, secret) => text.split(secret).join("[redacted]"), value);
  return redacted
    .replace(/Bearer\s+[^\s,;"']+/gi, "Bearer [redacted]")
    .replace(/(authorization|api[-_ ]?key|token)(\s*[:=]\s*)[^\s,;"']+/gi, "$1$2[redacted]")
    .replace(/https?:\/\/[^\s,;"']+/gi, "[url]")
    .slice(0, 300);
}

function logAudio(level: "info" | "warn" | "error", event: string, details: Record<string, unknown>) {
  console[level](`[music-audio] ${event}`, details);
}

async function findOrder(id: string): Promise<MusicOrder | null> {
  const params = new URLSearchParams({
    select: "id,status,nome_familia,letra,letra_status,audio_status,audio_tentativas,audio_lease_ate,audio_ultimo_erro,audio_storage_path,audio_duration_seconds,audio_tracks,kie_task_id",
    id: `eq.${id}`,
    limit: "1",
  });
  const response = await supabaseAdminFetch(`/rest/v1/musicas_natalinas?${params}`);
  if (!response.ok) {
    const detail = safeDiagnosticText(await response.text().catch(() => ""));
    logAudio("error", "database.read.failed", {
      orderId: id,
      httpStatus: response.status,
      detail: detail || null,
    });
    throw new Error(`Database order lookup failed (${response.status}).`);
  }
  const rows = await response.json() as MusicOrder[];
  const order = rows[0] ?? null;
  logAudio("info", "database.read.complete", {
    orderId: id,
    found: Boolean(order),
    orderStatus: order?.status ?? null,
    audioStatus: order?.audio_status ?? null,
    audioAttempts: order?.audio_tentativas ?? null,
    hasKieTaskId: Boolean(order?.kie_task_id),
    hasLastError: Boolean(order?.audio_ultimo_erro),
  });
  return order;
}

async function patchOrder(id: string, filters: Record<string, string>, fields: Record<string, unknown>) {
  const params = new URLSearchParams({ select: "id", id: `eq.${id}`, status: "eq.paid", ...filters });
  const response = await supabaseAdminFetch(`/rest/v1/musicas_natalinas?${params}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", Prefer: "return=representation" },
    body: JSON.stringify(fields),
  });
  if (!response.ok) {
    const detail = safeDiagnosticText(await response.text().catch(() => ""));
    logAudio("error", "database.update.failed", {
      orderId: id,
      targetAudioStatus: fields.audio_status ?? null,
      httpStatus: response.status,
      detail: detail || null,
    });
    throw new Error(`Database audio update failed (${response.status}).`);
  }
  const rows = await response.json() as Array<{ id: string }>;
  logAudio(rows.length ? "info" : "warn", "database.update.complete", {
    orderId: id,
    targetAudioStatus: fields.audio_status ?? null,
    affectedRows: rows.length,
  });
  return rows.length > 0;
}

function callbackUrl(orderId: string) {
  const callbackBaseUrl = process.env.KIE_CALLBACK_BASE_URL?.trim();
  const configured = callbackBaseUrl || process.env.SITE_URL?.trim();
  if (!configured) throw new Error("KIE_CALLBACK_BASE_URL ou SITE_URL não configurada para o callback da Kie.");

  const baseUrl = new URL(configured);
  if (!callbackBaseUrl && baseUrl.hostname === "ideiastore.online") {
    baseUrl.hostname = "www.ideiastore.online";
  }
  if (baseUrl.protocol !== "https:") throw new Error("A URL do callback da Kie precisa usar HTTPS.");

  const url = new URL("/api/musica-natal/kie-callback", baseUrl.origin);
  url.searchParams.set("pedido", orderId);
  url.searchParams.set("token", createHmac("sha256", kieKey()).update(`kie:${orderId}`).digest("hex"));
  return url.toString();
}

export function verifyKieCallbackToken(orderId: string, token: string | null) {
  if (!orderIdPattern.test(orderId) || !token || !/^[a-f0-9]{64}$/i.test(token)) return false;
  const expected = createHmac("sha256", kieKey()).update(`kie:${orderId}`).digest();
  const actual = Buffer.from(token, "hex");
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

export function verifyKieWebhookSignature(taskId: string, headers: Headers) {
  const key = process.env.KIE_WEBHOOK_HMAC_KEY;
  if (!key) return true;
  const timestamp = headers.get("x-webhook-timestamp");
  const signature = headers.get("x-webhook-signature");
  if (!timestamp || !/^\d{10}$/.test(timestamp) || !signature) return false;
  if (Math.abs(Date.now() / 1000 - Number(timestamp)) > 600) return false;
  const expected = createHmac("sha256", key).update(`${taskId}.${timestamp}`).digest();
  const actual = Buffer.from(signature, "base64");
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

async function kieRequest(path: string, init: RequestInit = {}) {
  const method = (init.method ?? "GET").toUpperCase();
  const requestUrl = new URL(path, "https://api.kie.ai");
  const requestDetails = {
    method,
    path: requestUrl.pathname,
    taskId: requestUrl.searchParams.get("taskId"),
  };
  logAudio("info", "kie.request.start", requestDetails);

  let response: Response;
  try {
    response = await fetch(requestUrl, {
      ...init,
      headers: {
        Authorization: `Bearer ${kieKey()}`,
        ...(init.body ? { "Content-Type": "application/json" } : {}),
      },
      cache: "no-store",
      signal: AbortSignal.timeout(30_000),
    });
  } catch (error) {
    const message = safeDiagnosticText(error instanceof Error ? error.message : "unknown network error");
    logAudio("error", "kie.request.network_failed", { ...requestDetails, message });
    throw new Error(`KIE ${method} request failed: ${message}`);
  }

  let payload: { code?: unknown; msg?: unknown; data?: unknown };
  try {
    payload = await response.json() as { code?: unknown; msg?: unknown; data?: unknown };
  } catch {
    logAudio("error", "kie.response.invalid_json", { ...requestDetails, httpStatus: response.status });
    throw new Error(`KIE ${method} returned invalid JSON (${response.status}).`);
  }
  logAudio(response.ok && payload.code === 200 ? "info" : "error", "kie.response.received", {
    ...requestDetails,
    httpStatus: response.status,
    apiCode: payload.code ?? null,
    message: typeof payload.msg === "string" ? safeDiagnosticText(payload.msg) : null,
  });
  if (!response.ok) throw new Error(`KIE ${method} returned HTTP ${response.status}.`);
  if (payload.code !== 200) throw new Error(`KIE returned API code ${String(payload.code)}.`);
  return asObject(payload.data);
}

export async function submitAudioForOrder(id: string): Promise<"queued" | "skipped" | "failed"> {
  if (!orderIdPattern.test(id)) return "skipped";
  const order = await findOrder(id);
  if (!order || order.status !== "paid" || order.letra_status !== "ready" || !order.letra
    || order.kie_task_id || order.audio_tentativas >= maxAttempts) return "skipped";
  const callback = callbackUrl(id);

  const now = new Date();
  if (order.audio_status === "submitting"
    && (!order.audio_lease_ate || new Date(order.audio_lease_ate).getTime() > now.getTime())) return "skipped";
  if (!(["pending", "failed", "submitting"] as AudioStatus[]).includes(order.audio_status)) return "skipped";

  const filters: Record<string, string> = {
    audio_status: `eq.${order.audio_status}`,
    audio_tentativas: `eq.${order.audio_tentativas}`,
    letra_status: "eq.ready",
    kie_task_id: "is.null",
  };
  if (order.audio_status === "submitting") filters.audio_lease_ate = `lt.${now.toISOString()}`;
  const attempt = order.audio_tentativas + 1;
  const claimed = await patchOrder(id, filters, {
    audio_status: "submitting",
    audio_tentativas: attempt,
    audio_lease_ate: new Date(now.getTime() + 5 * 60_000).toISOString(),
    audio_ultimo_erro: null,
  });
  if (!claimed) return "skipped";

  try {
    const title = order.nome_familia
      ? `Natal da família ${order.nome_familia}`.slice(0, 80)
      : "Nossa música de Natal";
    const data = await kieRequest("/api/v1/jobs/createTask", {
      method: "POST",
      body: JSON.stringify({
        model: "ai-music-api/generate",
        callBackUrl: callback,
        input: {
          custom_mode: true,
          instrumental: false,
          model: "V6",
          title,
          lyrics: order.letra,
          style: "Joyful Christmas pop, Brazilian Portuguese vocals, warm expressive female voice, magical Christmas atmosphere, sleigh bells, festive piano, acoustic guitar, cheerful choir, catchy chorus, upbeat rhythm, immediate vocals, emotional and heartwarming.",
          vocal_gender: "f",
          variety: 0,
          duration: Math.max(60, 105 - (attempt - 1) * 15),
        },
      }),
    });
    const taskId = data?.taskId;
    if (typeof taskId !== "string" || !taskId || taskId.length > 256) {
      throw new Error("Kie não retornou o identificador da tarefa.");
    }
    // O callback pode chegar antes desta gravação e vincular a tarefa primeiro.
    await patchOrder(id, { audio_status: "eq.submitting", audio_tentativas: `eq.${attempt}`, kie_task_id: "is.null" }, {
      audio_status: "queued",
      audio_lease_ate: null,
      kie_task_id: taskId,
    });
    return "queued";
  } catch (error) {
    const message = error instanceof Error ? error.message : "Falha desconhecida ao criar o áudio.";
    console.error("Falha ao enviar letra à Kie", { orderId: id, message });
    await patchOrder(id, { audio_status: "eq.submitting", audio_tentativas: `eq.${attempt}`, kie_task_id: "is.null" }, {
      audio_status: "failed",
      audio_lease_ate: null,
      audio_ultimo_erro: message.slice(0, 250),
    });
    return "failed";
  }
}

export async function bindKieTaskFromCallback(orderId: string, taskId: string) {
  const order = await findOrder(orderId);
  if (!order || order.status !== "paid") return false;
  if (order.kie_task_id === taskId) return true;
  if (order.kie_task_id || order.audio_status !== "submitting") return false;
  return patchOrder(orderId, { audio_status: "eq.submitting", kie_task_id: "is.null" }, {
    audio_status: "queued",
    audio_lease_ate: null,
    kie_task_id: taskId,
  });
}

function tracksFromResult(value: unknown): KieTrack[] {
  const object = asObject(value);
  if (!object) return [];
  const nested = [
    object,
    asObject(object.response),
    asObject(object.resultObject),
  ].filter((candidate): candidate is Record<string, unknown> => Boolean(candidate));
  for (const candidate of nested) {
    for (const key of ["data", "sunoData", "tracks", "lyricsData"]) {
      if (Array.isArray(candidate[key])) return candidate[key] as KieTrack[];
    }
  }
  return [];
}

function taskTracks(task: KieTask) {
  const responseTracks = tracksFromResult(task.response);
  if (responseTracks.length) return responseTracks;
  if (typeof task.resultJson === "string") {
    try { return tracksFromResult(JSON.parse(task.resultJson)); } catch { return []; }
  }
  return [];
}

function pickTracks(task: KieTask): SelectedAudioTrack[] {
  const tracks = taskTracks(task);
  const suitable = tracks
    .filter((track) => typeof track.audio_url === "string"
      && typeof track.duration === "number" && Number.isFinite(track.duration)
      && track.duration > 0 && track.duration <= 120)
    .slice(0, maxTracksPerOrder);
  const usedIds = new Set<string>();
  return suitable.map((track, index) => {
    const sourceId = typeof track.id === "string" && /^[A-Za-z0-9_-]{1,128}$/.test(track.id)
      ? track.id
      : `track-${index + 1}`;
    const id = usedIds.has(sourceId) ? `${sourceId}-${index + 1}` : sourceId;
    usedIds.add(id);
    return {
      id,
      title: typeof track.title === "string" && track.title.trim() ? track.title.trim().slice(0, 120) : `Versão ${index + 1}`,
      url: track.audio_url as string,
      duration: track.duration as number,
    };
  });
}

async function downloadMp3(source: string, orderId: string, taskId: string) {
  let url: URL;
  try {
    url = new URL(source);
  } catch {
    logAudio("error", "audio.download.invalid_url", { orderId, taskId });
    throw new Error("KIE returned an invalid audio URL.");
  }
  if (url.protocol !== "https:" || url.username || url.password || url.port
    || url.hostname === "localhost" || url.hostname.endsWith(".local")
    || url.hostname.endsWith(".internal") || /^\d+\.\d+\.\d+\.\d+$/.test(url.hostname)
    || url.hostname.includes(":")) {
    logAudio("error", "audio.download.blocked_url", { orderId, taskId, host: url.hostname, protocol: url.protocol });
    throw new Error("KIE returned a disallowed audio URL.");
  }

  logAudio("info", "audio.download.start", { orderId, taskId, host: url.hostname });
  let response: Response;
  try {
    response = await fetch(url, { cache: "no-store", redirect: "error", signal: AbortSignal.timeout(60_000) });
  } catch (error) {
    const message = safeDiagnosticText(error instanceof Error ? error.message : "unknown download error");
    logAudio("error", "audio.download.request_failed", { orderId, taskId, host: url.hostname, message });
    throw new Error(`Audio download request failed: ${message}`);
  }
  const declaredSize = Number(response.headers.get("content-length"));
  logAudio(response.ok ? "info" : "error", "audio.download.response", {
    orderId,
    taskId,
    host: url.hostname,
    httpStatus: response.status,
    contentType: response.headers.get("content-type"),
    contentLength: Number.isFinite(declaredSize) ? declaredSize : null,
  });
  if (!response.ok) throw new Error(`Audio download returned HTTP ${response.status}.`);
  if (declaredSize > maxAudioBytes) throw new Error("Audio exceeds 20 MB.");
  if (!response.body) throw new Error("Download do áudio não retornou conteúdo.");
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > maxAudioBytes) {
      await reader.cancel();
      throw new Error("Audio exceeds 20 MB.");
    }
    chunks.push(value);
  }
  const data = Buffer.concat(chunks, total);
  if (!data.length || data.length > maxAudioBytes) throw new Error("Audio is empty or exceeds 20 MB.");
  if (data.subarray(0, 3).toString() !== "ID3" && !(data[0] === 0xff && (data[1] & 0xe0) === 0xe0)) {
    logAudio("error", "audio.download.invalid_mp3", {
      orderId,
      taskId,
      bytes: data.length,
      headerHex: data.subarray(0, 4).toString("hex"),
    });
    throw new Error("KIE did not return a valid MP3 file.");
  }
  logAudio("info", "audio.download.complete", { orderId, taskId, bytes: data.length, validMp3Header: true });
  return data;
}

async function uploadMp3(orderId: string, taskId: string, trackId: string, data: Buffer) {
  const path = `${orderId}/${encodeURIComponent(taskId)}-${encodeURIComponent(trackId)}.mp3`;
  logAudio("info", "storage.upload.start", { orderId, taskId, bucket, path, bytes: data.length });
  let response: Response;
  try {
    response = await supabaseAdminFetch(`/storage/v1/object/${bucket}/${path}`, {
      method: "POST",
      headers: { "Content-Type": "audio/mpeg", "x-upsert": "true" },
      body: new Uint8Array(data),
      signal: AbortSignal.timeout(45_000),
    });
  } catch (error) {
    const message = safeDiagnosticText(error instanceof Error ? error.message : "unknown Storage error");
    logAudio("error", "storage.upload.request_failed", { orderId, taskId, bucket, path, message });
    throw new Error(`Supabase Storage upload request failed: ${message}`);
  }
  if (!response.ok) {
    const detail = safeDiagnosticText(await response.text().catch(() => ""));
    logAudio("error", "storage.upload.rejected", {
      orderId,
      taskId,
      bucket,
      path,
      httpStatus: response.status,
      detail: detail || null,
    });
    throw new Error(`Supabase Storage upload returned HTTP ${response.status}${detail ? `: ${detail}` : ""}.`);
  }
  logAudio("info", "storage.upload.complete", { orderId, taskId, bucket, path, httpStatus: response.status });
  return path;
}

export async function syncAudioTask(orderId: string, taskId: string): Promise<"ready" | "queued" | "skipped" | "failed"> {
  if (!orderIdPattern.test(orderId) || !taskId || taskId.length > 256) {
    logAudio("warn", "audio.sync.skipped", { orderId, taskId, reason: "invalid identifiers" });
    return "skipped";
  }
  logAudio("info", "audio.sync.start", { orderId, taskId });
  const order = await findOrder(orderId);
  if (!order) {
    logAudio("warn", "audio.sync.skipped", { orderId, taskId, reason: "order not found" });
    return "skipped";
  }
  if (order.status !== "paid" || order.kie_task_id !== taskId || order.letra_status !== "ready") {
    logAudio("warn", "audio.sync.skipped", {
      orderId,
      taskId,
      reason: "order state or task id mismatch",
      orderStatus: order.status,
      lyricsStatus: order.letra_status,
      audioStatus: order.audio_status,
      hasKieTaskId: Boolean(order.kie_task_id),
    });
    return "skipped";
  }
  if (order.audio_status === "ready" && Array.isArray(order.audio_tracks) && order.audio_tracks.length > 0) {
    logAudio("info", "audio.sync.skipped", { orderId, taskId, reason: "audio already ready" });
    return "skipped";
  }
  if (order.audio_status === "storing"
    && (!order.audio_lease_ate || new Date(order.audio_lease_ate).getTime() > Date.now())) {
    logAudio("info", "audio.sync.skipped", { orderId, taskId, reason: "active storage lease" });
    return "skipped";
  }
  const isLegacyReadyOrder = order.audio_status === "ready"
    && !order.audio_tracks?.length
    && Boolean(order.audio_storage_path);
  if (!["queued", "storing", "failed"].includes(order.audio_status) && !isLegacyReadyOrder) {
    logAudio("warn", "audio.sync.skipped", {
      orderId,
      taskId,
      reason: "audio state is not recoverable",
      audioStatus: order.audio_status,
    });
    return "skipped";
  }

  let task: KieTask | null;
  try {
    task = await kieRequest(`/api/v1/jobs/recordInfo?${new URLSearchParams({ taskId })}`) as KieTask | null;
  } catch (error) {
    logAudio("error", "kie.task.query.failed", {
      orderId,
      taskId,
      message: safeDiagnosticText(error instanceof Error ? error.message : "unknown KIE query error"),
    });
    throw error;
  }
  if (!task || (task.taskId && task.taskId !== taskId)) {
    logAudio("error", "kie.task.query.mismatch", {
      orderId,
      taskId,
      returnedTaskId: typeof task?.taskId === "string" ? task.taskId : null,
      hasTaskData: Boolean(task),
    });
    throw new Error("KIE task response did not match the requested task.");
  }

  const state = String(task.state ?? task.status ?? "").toLowerCase();
  const resultObject = asObject(task.response);
  logAudio("info", "kie.task.status", {
    orderId,
    taskId,
    state: state || null,
    taskFields: Object.keys(task),
    responseFields: resultObject ? Object.keys(resultObject) : [],
    resultJsonType: typeof task.resultJson,
    resultJsonLength: typeof task.resultJson === "string" ? task.resultJson.length : null,
  });

  if (["waiting", "queuing", "generating", "pending", "processing"].includes(state)) {
    if (order.audio_status === "failed") {
      await patchOrder(orderId, { kie_task_id: `eq.${taskId}`, audio_status: "eq.failed" }, {
        audio_status: "queued",
        audio_lease_ate: null,
        audio_ultimo_erro: null,
      });
    }
    logAudio("info", "kie.task.still_processing", { orderId, taskId, state });
    return "queued";
  }
  if (["fail", "failed", "error", "generate_audio_failed"].includes(state)) {
    const detail = safeDiagnosticText(String(task.failMsg ?? task.errorMessage ?? "KIE marked the task as failed."));
    const saved = await patchOrder(orderId, { kie_task_id: `eq.${taskId}`, audio_status: `eq.${order.audio_status}` }, {
      audio_status: "failed",
      audio_lease_ate: null,
      audio_ultimo_erro: detail,
    });
    logAudio("error", "kie.task.terminal_failure", { orderId, taskId, state, databaseUpdated: saved, detail });
    return "failed";
  }

  if (state !== "success" && state !== "complete") {
    logAudio("error", "kie.task.unknown_state", { orderId, taskId, state: state || null });
    throw new Error(`KIE returned an unsupported task state: ${state || "missing"}.`);
  }

  const tracks = taskTracks(task);
  const validTracks = tracks.filter((track) => typeof track.audio_url === "string"
    && typeof track.duration === "number" && Number.isFinite(track.duration)
    && track.duration > 0 && track.duration <= 120);
  logAudio("info", "kie.task.tracks_extracted", {
    orderId,
    taskId,
    trackCount: tracks.length,
    validTrackCount: validTracks.length,
    durations: tracks.map((track) => typeof track.duration === "number" ? track.duration : null),
    tracksWithAudioUrl: tracks.filter((track) => typeof track.audio_url === "string").length,
  });
  const selectedTracks = pickTracks(task);
  if (!selectedTracks.length) {
    const detail = `No valid track under 120 seconds (tracks=${tracks.length}; durations=${tracks
      .map((item) => typeof item.duration === "number" ? item.duration : "unknown").join(",")}).`;
    const saved = await patchOrder(orderId, { kie_task_id: `eq.${taskId}`, audio_status: `eq.${order.audio_status}` }, {
      audio_status: "failed",
      audio_lease_ate: null,
      audio_ultimo_erro: detail,
    });
    logAudio("error", "kie.task.no_eligible_track", { orderId, taskId, databaseUpdated: saved, detail });
    return "failed";
  }
  logAudio("info", "kie.task.tracks_selected", {
    orderId,
    taskId,
    selectedTrackCount: selectedTracks.length,
    tracks: selectedTracks.map((track, index) => {
      let audioHost: string | null = null;
      try { audioHost = new URL(track.url).hostname; } catch { /* the downloader logs invalid URLs without exposing them */ }
      return { index: index + 1, trackId: track.id, durationSeconds: track.duration, audioHost };
    }),
  });

  const filters: Record<string, string> = { kie_task_id: `eq.${taskId}`, audio_status: `eq.${order.audio_status}` };
  if (order.audio_status === "storing") filters.audio_lease_ate = `lt.${new Date().toISOString()}`;
  const claimed = await patchOrder(orderId, filters, {
    audio_status: "storing",
    audio_lease_ate: new Date(Date.now() + 3 * 60_000).toISOString(),
    audio_ultimo_erro: null,
  });
  if (!claimed) {
    logAudio("warn", "audio.storage.claim_failed", { orderId, taskId, expectedAudioStatus: order.audio_status });
    return "skipped";
  }

  let stage = "download";
  try {
    const savedTracks: StoredAudioTrack[] = [];
    for (const [index, track] of selectedTracks.entries()) {
      stage = `download_track_${index + 1}`;
      logAudio("info", "audio.track.download.start", {
        orderId,
        taskId,
        trackId: track.id,
        trackNumber: index + 1,
      });
      const data = await downloadMp3(track.url, orderId, taskId);
      stage = `storage_upload_track_${index + 1}`;
      const path = await uploadMp3(orderId, taskId, track.id, data);
      savedTracks.push({
        id: track.id,
        title: track.title,
        storagePath: path,
        durationSeconds: track.duration,
      });
      logAudio("info", "audio.track.saved", {
        orderId,
        taskId,
        trackId: track.id,
        trackNumber: index + 1,
        storagePath: path,
        durationSeconds: track.duration,
      });
    }
    stage = "database_finalize";
    const primaryTrack = savedTracks[0];
    const saved = await patchOrder(orderId, { kie_task_id: `eq.${taskId}`, audio_status: "eq.storing" }, {
      audio_status: "ready",
      audio_storage_path: primaryTrack.storagePath,
      audio_duration_seconds: primaryTrack.durationSeconds,
      audio_tracks: savedTracks,
      audio_gerado_em: new Date().toISOString(),
      audio_lease_ate: null,
      audio_ultimo_erro: null,
    });
    logAudio(saved ? "info" : "error", "audio.pipeline.complete", {
      orderId,
      taskId,
      trackCount: savedTracks.length,
      tracks: savedTracks.map(({ id, storagePath, durationSeconds }) => ({ id, storagePath, durationSeconds })),
      databaseUpdated: saved,
    });
    return saved ? "ready" : "skipped";
  } catch (error) {
    const message = safeDiagnosticText(error instanceof Error ? error.message : "Unknown audio pipeline error.");
    logAudio("error", "audio.pipeline.failed", { orderId, taskId, stage, message });
    const fallbackStatus = isLegacyReadyOrder ? "ready" : "queued";
    const reset = await patchOrder(orderId, { kie_task_id: `eq.${taskId}`, audio_status: "eq.storing" }, {
      audio_status: fallbackStatus,
      audio_lease_ate: null,
      audio_ultimo_erro: message.slice(0, 250),
    });
    logAudio(reset ? "info" : "error", "audio.pipeline.recovery_state", {
      orderId,
      taskId,
      resetStatus: reset ? fallbackStatus : null,
      retainedTaskId: true,
    });
    return "failed";
  }
}

export async function recoverExistingAudioTask(orderId: string, taskId: string) {
  if (!orderIdPattern.test(orderId) || !taskId || taskId.length > 256) {
    logAudio("warn", "audio.recovery.rejected", { orderId, taskId, reason: "invalid identifiers" });
    return "skipped" as const;
  }

  logAudio("info", "audio.recovery.start", { orderId, taskId });
  const order = await findOrder(orderId);
  if (!order || order.status !== "paid" || order.letra_status !== "ready") {
    logAudio("warn", "audio.recovery.rejected", {
      orderId,
      taskId,
      reason: "order is missing, unpaid, or lyrics are not ready",
      found: Boolean(order),
      orderStatus: order?.status ?? null,
      lyricsStatus: order?.letra_status ?? null,
    });
    return "skipped" as const;
  }
  if (order.audio_status === "ready" && order.audio_tracks?.length) {
    logAudio("info", "audio.recovery.already_ready", { orderId, taskId, storagePath: order.audio_storage_path ?? null });
    return "skipped" as const;
  }
  if (order.kie_task_id && order.kie_task_id !== taskId) {
    logAudio("error", "audio.recovery.task_mismatch", { orderId, requestedTaskId: taskId, storedTaskId: order.kie_task_id });
    return "skipped" as const;
  }

  if (!order.kie_task_id) {
    const allowedStates: AudioStatus[] = ["pending", "submitting", "queued", "storing", "failed"];
    const canRebindLegacyReady = order.audio_status === "ready" && Boolean(order.audio_storage_path);
    if (!allowedStates.includes(order.audio_status) && !canRebindLegacyReady) {
      logAudio("warn", "audio.recovery.rejected", {
        orderId,
        taskId,
        reason: "audio state cannot be rebound",
        audioStatus: order.audio_status,
      });
      return "skipped" as const;
    }
    const rebound = await patchOrder(orderId, {
      audio_status: `eq.${order.audio_status}`,
      kie_task_id: "is.null",
    }, {
      audio_status: canRebindLegacyReady ? "ready" : "queued",
      audio_lease_ate: null,
      kie_task_id: taskId,
      audio_ultimo_erro: null,
    });
    logAudio(rebound ? "info" : "warn", "audio.recovery.task_rebound", {
      orderId,
      taskId,
      rebound,
      previousAudioStatus: order.audio_status,
    });
    if (!rebound) return "skipped" as const;
  }

  return syncAudioTask(orderId, taskId);
}

export async function getAudioRecoverySnapshot(orderId: string) {
  const order = await findOrder(orderId);
  if (!order) return null;
  return {
    orderId: order.id,
    orderStatus: order.status,
    audioStatus: order.audio_status,
    audioAttempts: order.audio_tentativas,
    taskId: order.kie_task_id,
    storagePath: order.audio_storage_path ?? null,
    durationSeconds: order.audio_duration_seconds ?? null,
    lastError: order.audio_ultimo_erro ? safeDiagnosticText(order.audio_ultimo_erro) : null,
  };
}
