import { connection, NextResponse } from "next/server";
import { buyerAudioTracks, loadBuyerMusicOrders, MusicAccessError, requireMusicBuyer } from "../../../../lib/musica-natal-acesso";

export async function GET() {
  await connection();
  try {
    const userId = await requireMusicBuyer();
    const { orders, hasSorteio } = await loadBuyerMusicOrders(userId);
    return NextResponse.json({
      hasSorteio,
      orders: orders.map((order) => ({
        id: order.id,
        names: order.nomes,
        familyName: order.nome_familia,
        createdAt: order.criado_em,
        lyrics: order.letra_status === "ready" ? order.letra : null,
        lyricsStatus: order.letra_status,
        audioStatus: order.audio_status,
        audioTracks: order.audio_status === "ready"
          ? buyerAudioTracks(order).map(({ id, title, durationSeconds }) => ({ id, title, durationSeconds }))
          : [],
        needsReview: (order.letra_status === "failed" && order.letra_tentativas >= 3)
          || (order.audio_status === "failed" && order.audio_tentativas >= 3),
        durationSeconds: order.audio_status === "ready" ? order.audio_duration_seconds : null,
      })),
    }, { headers: { "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" } });
  } catch (error) {
    if (error instanceof MusicAccessError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("Falha ao carregar músicas do comprador", error);
    return NextResponse.json({ error: "Não foi possível carregar suas músicas agora." }, { status: 503 });
  }
}
