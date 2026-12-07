import { cookies } from "next/headers";
import { getSupabaseConfig, supabaseAdminFetch } from "./supabase-admin";

export class MusicAccessError extends Error {
  constructor(message: string, public status: number) {
    super(message);
  }
}

type PaidPurchase = { sereja_venda_id: string | null };
export type BuyerAudioTrack = {
  id: string;
  title: string;
  storagePath: string;
  durationSeconds: number;
};
export type BuyerMusicOrder = {
  id: string;
  nomes: string[];
  nome_familia: string;
  sereja_venda_id: string | null;
  criado_em: string;
  letra: string | null;
  letra_status: "pending" | "generating" | "ready" | "failed";
  letra_tentativas: number;
  audio_status: "pending" | "submitting" | "queued" | "storing" | "ready" | "failed";
  audio_tentativas: number;
  audio_duration_seconds: number | null;
  audio_storage_path: string | null;
  audio_tracks: BuyerAudioTrack[] | null;
};

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function isMusicOrderId(id: string) {
  return uuidPattern.test(id);
}

export async function requireMusicBuyer() {
  const token = (await cookies()).get("ideastore-access-token")?.value;
  if (!token) throw new MusicAccessError("Entre na sua conta para continuar.", 401);

  const { url, publishableKey } = getSupabaseConfig();
  const response = await fetch(`${url}/auth/v1/user`, {
    headers: { apikey: publishableKey, Authorization: `Bearer ${token}` },
    cache: "no-store",
  });
  if (response.status >= 500) throw new MusicAccessError("Não foi possível verificar sua conta agora.", 503);
  const user = await response.json().catch(() => null) as { id?: unknown } | null;
  if (!response.ok || typeof user?.id !== "string" || !uuidPattern.test(user.id)) {
    throw new MusicAccessError("Sua sessão expirou. Entre novamente.", 401);
  }
  return user.id;
}

export async function loadBuyerMusicOrders(userId: string) {
  const purchaseParams = new URLSearchParams({
    select: "sereja_venda_id",
    usuario_id: `eq.${userId}`,
    status: "eq.paid",
    limit: "500",
  });
  const musicParams = new URLSearchParams({
    select: "id,nomes,nome_familia,sereja_venda_id,criado_em,letra,letra_status,letra_tentativas,audio_status,audio_tentativas,audio_duration_seconds,audio_storage_path,audio_tracks",
    usuario_id: `eq.${userId}`,
    status: "eq.paid",
    order: "criado_em.desc",
    limit: "100",
  });
  const [purchaseResponse, musicResponse] = await Promise.all([
    supabaseAdminFetch(`/rest/v1/compras?${purchaseParams}`),
    supabaseAdminFetch(`/rest/v1/musicas_natalinas?${musicParams}`),
  ]);
  if (!purchaseResponse.ok || !musicResponse.ok) {
    throw new Error(`Consulta das músicas retornou ${purchaseResponse.status}/${musicResponse.status}.`);
  }
  const purchases = await purchaseResponse.json() as PaidPurchase[];
  const musicOrders = await musicResponse.json() as BuyerMusicOrder[];
  const paidSaleIds = new Set(purchases.map((purchase) => purchase.sereja_venda_id).filter(Boolean));
  const orders = musicOrders.filter((order) => order.sereja_venda_id && paidSaleIds.has(order.sereja_venda_id));
  const musicSaleIds = new Set(orders.map((order) => order.sereja_venda_id));
  const hasSorteio = purchases.some((purchase) => !musicSaleIds.has(purchase.sereja_venda_id));
  return { orders, hasSorteio };
}

export function buyerAudioTracks(order: Pick<BuyerMusicOrder, "audio_tracks" | "audio_storage_path" | "audio_duration_seconds">): BuyerAudioTrack[] {
  const tracks = Array.isArray(order.audio_tracks) ? order.audio_tracks : [];
  const validTracks = tracks.filter((track) => track
    && typeof track.id === "string" && /^[A-Za-z0-9_-]{1,128}$/.test(track.id)
    && typeof track.title === "string"
    && typeof track.storagePath === "string"
    && typeof track.durationSeconds === "number" && Number.isFinite(track.durationSeconds));
  if (validTracks.length) return validTracks;
  if (!order.audio_storage_path) return [];
  return [{
    id: "legacy",
    title: "Versão 1",
    storagePath: order.audio_storage_path,
    durationSeconds: order.audio_duration_seconds ?? 0,
  }];
}

export async function findBuyerAudio(userId: string, orderId: string, requestedTrackId?: string) {
  const musicParams = new URLSearchParams({
    select: "id,sereja_venda_id,audio_storage_path,audio_duration_seconds,audio_tracks,audio_status",
    id: `eq.${orderId}`,
    usuario_id: `eq.${userId}`,
    status: "eq.paid",
    audio_status: "eq.ready",
    limit: "1",
  });
  const musicResponse = await supabaseAdminFetch(`/rest/v1/musicas_natalinas?${musicParams}`);
  if (!musicResponse.ok) throw new Error(`Consulta do pedido retornou ${musicResponse.status}.`);
  const rows = await musicResponse.json() as Array<Pick<BuyerMusicOrder, "id" | "sereja_venda_id" | "audio_storage_path" | "audio_duration_seconds" | "audio_tracks" | "audio_status">>;
  const order = rows[0];
  if (!order?.sereja_venda_id) return null;

  const purchaseParams = new URLSearchParams({
    select: "sereja_venda_id",
    usuario_id: `eq.${userId}`,
    sereja_venda_id: `eq.${order.sereja_venda_id}`,
    status: "eq.paid",
    limit: "1",
  });
  const purchaseResponse = await supabaseAdminFetch(`/rest/v1/compras?${purchaseParams}`);
  if (!purchaseResponse.ok) throw new Error(`Consulta da compra retornou ${purchaseResponse.status}.`);
  const purchases = await purchaseResponse.json() as PaidPurchase[];
  if (!purchases.length) return null;

  const tracks = buyerAudioTracks(order);
  const selectedTrack = requestedTrackId
    ? tracks.find((track) => track.id === requestedTrackId)
    : tracks[0];
  if (!selectedTrack) return null;
  const path = selectedTrack.storagePath;
  if (!path.startsWith(`${orderId}/`) || !/^[-A-Za-z0-9_%/.]+\.mp3$/.test(path)
    || path.includes("..") || path.slice(orderId.length + 1, -4).includes("/")) {
    throw new Error("Caminho do áudio inválido.");
  }
  return { path, trackId: selectedTrack.id };
}
