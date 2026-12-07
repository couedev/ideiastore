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
  kie_task_id: string | null;
};
type KieTrack = { id?: unknown; audio_url?: unknown; duration?: unknown };
type KieTask = {
  taskId?: unknown;
  state?: unknown;
  failMsg?: unknown;
  response?: unknown;
  resultJson?: unknown;
};

const bucket = "musicas-natalinas";
const maxAttempts = 3;
const maxAudioBytes = 20 * 1024 * 1024;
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

async function findOrder(id: string): Promise<MusicOrder | null> {
  const params = new URLSearchParams({
    select: "id,status,nome_familia,letra,letra_status,audio_status,audio_tentativas,audio_lease_ate,kie_task_id",
    id: `eq.${id}`,
    limit: "1",
  });
  const response = await supabaseAdminFetch(`/rest/v1/musicas_natalinas?${params}`);
  if (!response.ok) throw new Error(`Consulta do áudio retornou ${response.status}.`);
  const rows = await response.json() as MusicOrder[];
  return rows[0] ?? null;
}

async function patchOrder(id: string, filters: Record<string, string>, fields: Record<string, unknown>) {
  const params = new URLSearchParams({ select: "id", id: `eq.${id}`, status: "eq.paid", ...filters });
  const response = await supabaseAdminFetch(`/rest/v1/musicas_natalinas?${params}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", Prefer: "return=representation" },
    body: JSON.stringify(fields),
  });
  if (!response.ok) throw new Error(`Atualização do áudio retornou ${response.status}.`);
  const rows = await response.json() as Array<{ id: string }>;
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
  const response = await fetch(`https://api.kie.ai${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${kieKey()}`,
      ...(init.body ? { "Content-Type": "application/json" } : {}),
    },
    cache: "no-store",
    signal: AbortSignal.timeout(30_000),
  });
  if (!response.ok) throw new Error(`Kie respondeu HTTP ${response.status}.`);
  const payload = await response.json() as { code?: unknown; msg?: unknown; data?: unknown };
  if (payload.code !== 200) throw new Error(`Kie respondeu código ${String(payload.code)}.`);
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
  const nested = asObject(object.response) ?? asObject(object.resultObject) ?? object;
  return Array.isArray(nested.data) ? nested.data as KieTrack[] : [];
}

function pickTrack(task: KieTask): { url: string; duration: number } | null {
  let tracks = tracksFromResult(task.response);
  if (!tracks.length && typeof task.resultJson === "string") {
    try { tracks = tracksFromResult(JSON.parse(task.resultJson)); } catch { tracks = []; }
  }
  const suitable = tracks
    .filter((track) => typeof track.audio_url === "string"
      && typeof track.duration === "number" && Number.isFinite(track.duration)
      && track.duration > 0 && track.duration <= 120)
    .sort((a, b) => Number(b.duration) - Number(a.duration));
  const selected = suitable[0];
  return selected ? {
    url: selected.audio_url as string,
    duration: selected.duration as number,
  } : null;
}

async function downloadMp3(source: string) {
  const url = new URL(source);
  if (url.protocol !== "https:" || url.username || url.password || url.port
    || url.hostname === "localhost" || url.hostname.endsWith(".local")
    || url.hostname.endsWith(".internal") || /^\d+\.\d+\.\d+\.\d+$/.test(url.hostname)
    || url.hostname.includes(":")) throw new Error("URL do áudio retornada pela Kie é inválida.");
  const response = await fetch(url, { cache: "no-store", redirect: "error", signal: AbortSignal.timeout(60_000) });
  if (!response.ok) throw new Error(`Download do áudio retornou ${response.status}.`);
  const size = Number(response.headers.get("content-length"));
  if (size > maxAudioBytes) throw new Error("Áudio maior que 20 MB.");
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
      throw new Error("Áudio maior que 20 MB.");
    }
    chunks.push(value);
  }
  const data = Buffer.concat(chunks, total);
  if (!data.length || data.length > maxAudioBytes) throw new Error("Áudio vazio ou maior que 20 MB.");
  if (data.subarray(0, 3).toString() !== "ID3" && !(data[0] === 0xff && (data[1] & 0xe0) === 0xe0)) {
    throw new Error("A Kie não retornou um arquivo MP3 válido.");
  }
  return data;
}

async function uploadMp3(orderId: string, taskId: string, data: Buffer) {
  const path = `${orderId}/${encodeURIComponent(taskId)}.mp3`;
  const response = await supabaseAdminFetch(`/storage/v1/object/${bucket}/${path}`, {
    method: "POST",
    headers: { "Content-Type": "audio/mpeg", "x-upsert": "true" },
    body: new Uint8Array(data),
    signal: AbortSignal.timeout(45_000),
  });
  if (!response.ok) throw new Error(`Upload do áudio retornou ${response.status}.`);
  return path;
}

export async function syncAudioTask(orderId: string, taskId: string): Promise<"ready" | "queued" | "skipped" | "failed"> {
  if (!orderIdPattern.test(orderId) || !taskId || taskId.length > 256) return "skipped";
  const order = await findOrder(orderId);
  if (!order || order.status !== "paid" || order.kie_task_id !== taskId
    || order.letra_status !== "ready" || order.audio_status === "ready") return "skipped";
  if (order.audio_status === "storing"
    && (!order.audio_lease_ate || new Date(order.audio_lease_ate).getTime() > Date.now())) return "skipped";
  if (order.audio_status !== "queued" && order.audio_status !== "storing") return "skipped";

  const task = await kieRequest(`/api/v1/jobs/recordInfo?${new URLSearchParams({ taskId })}`) as KieTask | null;
  if (!task || (task.taskId && task.taskId !== taskId)) throw new Error("Resposta da Kie não corresponde à tarefa.");
  if (["waiting", "queuing", "generating"].includes(String(task.state))) return "queued";
  if (task.state === "fail") {
    await patchOrder(orderId, { kie_task_id: `eq.${taskId}`, audio_status: `eq.${order.audio_status}` }, {
      audio_status: "failed",
      audio_lease_ate: null,
      kie_task_id: null,
      audio_ultimo_erro: typeof task.failMsg === "string" ? task.failMsg.slice(0, 250) : "A Kie não conseguiu gerar o áudio.",
    });
    return "failed";
  }
  if (task.state !== "success") throw new Error("Estado desconhecido da tarefa na Kie.");
  const track = pickTrack(task);
  if (!track) {
    await patchOrder(orderId, { kie_task_id: `eq.${taskId}`, audio_status: `eq.${order.audio_status}` }, {
      audio_status: "failed",
      audio_lease_ate: null,
      kie_task_id: null,
      audio_ultimo_erro: "Nenhuma faixa gerada ficou dentro do limite de dois minutos.",
    });
    return "failed";
  }

  const filters: Record<string, string> = { kie_task_id: `eq.${taskId}`, audio_status: `eq.${order.audio_status}` };
  if (order.audio_status === "storing") filters.audio_lease_ate = `lt.${new Date().toISOString()}`;
  const claimed = await patchOrder(orderId, filters, {
    audio_status: "storing",
    audio_lease_ate: new Date(Date.now() + 3 * 60_000).toISOString(),
    audio_ultimo_erro: null,
  });
  if (!claimed) return "skipped";

  try {
    const data = await downloadMp3(track.url);
    const path = await uploadMp3(orderId, taskId, data);
    const saved = await patchOrder(orderId, { kie_task_id: `eq.${taskId}`, audio_status: "eq.storing" }, {
      audio_status: "ready",
      audio_storage_path: path,
      audio_duration_seconds: track.duration,
      audio_gerado_em: new Date().toISOString(),
      audio_lease_ate: null,
      audio_ultimo_erro: null,
    });
    return saved ? "ready" : "skipped";
  } catch (error) {
    const message = error instanceof Error ? error.message : "Falha desconhecida ao salvar o áudio.";
    console.error("Falha ao salvar áudio da Kie", { orderId, message });
    await patchOrder(orderId, { kie_task_id: `eq.${taskId}`, audio_status: "eq.storing" }, {
      audio_status: "queued",
      audio_lease_ate: null,
      audio_ultimo_erro: message.slice(0, 250),
    });
    return "failed";
  }
}
