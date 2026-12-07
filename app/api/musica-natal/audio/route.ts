import { NextResponse } from "next/server";
import { findBuyerAudio, isMusicOrderId, MusicAccessError, requireMusicBuyer } from "../../../../lib/musica-natal-acesso";
import { supabaseAdminFetch } from "../../../../lib/supabase-admin";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const orderId = url.searchParams.get("pedido") ?? "";
  if (!isMusicOrderId(orderId)) return NextResponse.json({ error: "Pedido inválido." }, { status: 400 });

  try {
    const userId = await requireMusicBuyer();
    const requestedTrackId = url.searchParams.get("faixa") ?? undefined;
    const audio = await findBuyerAudio(userId, orderId, requestedTrackId);
    if (!audio) return NextResponse.json({ error: "Música indisponível para esta conta." }, { status: 404 });

    const range = request.headers.get("range");
    if (range && !/^bytes=\d*-\d*$/.test(range)) {
      return NextResponse.json({ error: "Intervalo inválido." }, { status: 416 });
    }
    const storageResponse = await supabaseAdminFetch(`/storage/v1/object/authenticated/musicas-natalinas/${audio.path}`, {
      headers: range ? { Range: range } : undefined,
    });
    if (!storageResponse.ok && storageResponse.status !== 416) {
      throw new Error(`Download privado retornou ${storageResponse.status}.`);
    }
    const headers = new Headers({
      "Content-Type": "audio/mpeg",
      "Cache-Control": "private, no-store",
      "Referrer-Policy": "no-referrer",
      "X-Content-Type-Options": "nosniff",
    });
    for (const name of ["Content-Length", "Content-Range", "Accept-Ranges"]) {
      const value = storageResponse.headers.get(name);
      if (value) headers.set(name, value);
    }
    if (url.searchParams.get("download") === "1") {
      headers.set("Content-Disposition", `attachment; filename="musica-de-natal-${orderId}-${audio.trackId}.mp3"`);
    }
    return new Response(storageResponse.body, { status: storageResponse.status, headers });
  } catch (error) {
    if (error instanceof MusicAccessError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("Falha ao entregar música privada", {
      orderId,
      message: error instanceof Error ? error.message : "erro desconhecido",
    });
    return NextResponse.json({ error: "Não foi possível reproduzir sua música agora." }, { status: 503 });
  }
}
