"use client";

import { Check, Download, Headphones, Music2, RefreshCw, Sparkles } from "lucide-react";
import styles from "./music-dashboard.module.css";

export type MusicOrderView = {
  id: string;
  names: string[];
  familyName: string;
  createdAt: string;
  lyrics: string | null;
  lyricsStatus: "pending" | "generating" | "ready" | "failed";
  audioStatus: "pending" | "submitting" | "queued" | "storing" | "ready" | "failed";
  needsReview: boolean;
  durationSeconds: number | null;
};

type Props = {
  orders: MusicOrderView[];
  onRefresh: () => void;
  refreshing: boolean;
};

function statusText(order: MusicOrderView) {
  if (order.audioStatus === "ready") return "Sua música está pronta para ouvir";
  if (order.needsReview) return "Não conseguimos concluir sua música automaticamente.";
  if (order.audioStatus === "failed" || order.lyricsStatus === "failed") {
    return "Encontramos uma dificuldade na criação. Estamos tentando novamente.";
  }
  if (order.audioStatus === "storing") return "Sua música está quase pronta";
  if (order.audioStatus === "queued" || order.audioStatus === "submitting") {
    return "A música está sendo produzida";
  }
  if (order.lyricsStatus === "ready") return "A letra ficou pronta. Vamos criar o áudio";
  if (order.lyricsStatus === "generating") return "Estamos escrevendo sua letra";
  return "Seu pedido foi recebido. A criação vai começar";
}

function formatDuration(seconds: number | null) {
  if (!seconds || !Number.isFinite(seconds)) return null;
  const rounded = Math.round(seconds);
  return `${Math.floor(rounded / 60)}:${String(rounded % 60).padStart(2, "0")}`;
}

function MusicCard({ order }: { order: MusicOrderView }) {
  const ready = order.audioStatus === "ready";
  const lyricsReady = order.lyricsStatus === "ready" && Boolean(order.lyrics);
  const title = order.familyName ? `Natal da família ${order.familyName}` : "Sua música de Natal";
  const audioUrl = `/api/musica-natal/audio?pedido=${encodeURIComponent(order.id)}`;
  const date = new Date(order.createdAt);

  return (
    <article className={styles.card}>
      <div className={styles.cardTop}>
        <span className={styles.recordIcon}><Music2 size={25} aria-hidden="true" /></span>
        <div className={styles.cardTitle}>
          <p className={styles.cardEyebrow}>Sua canção personalizada</p>
          <h2>{title}</h2>
          <p className={styles.people}>Feita para {order.names.join(", ")}</p>
        </div>
      </div>

      <ol className={styles.progress} aria-label="Etapas da criação">
        <li className={styles.done}><Check size={15} aria-hidden="true" /><span>Pedido aprovado</span></li>
        <li className={lyricsReady ? styles.done : styles.waiting}>
          {lyricsReady ? <Check size={15} aria-hidden="true" /> : <span className={styles.dot} />}
          <span>Letra pronta</span>
        </li>
        <li className={ready ? styles.done : styles.waiting}>
          {ready ? <Check size={15} aria-hidden="true" /> : <span className={styles.dot} />}
          <span>Música pronta</span>
        </li>
      </ol>

      {ready ? (
        <div className={styles.playerBox}>
          <div className={styles.playerHeading}>
            <Headphones size={19} aria-hidden="true" />
            <strong>Ouça sua música</strong>
            {formatDuration(order.durationSeconds) && <span>{formatDuration(order.durationSeconds)}</span>}
          </div>
          <audio className={styles.audio} controls preload="metadata" src={audioUrl} aria-label={title} />
          <a className={styles.download} href={`${audioUrl}&download=1`} download>
            <Download size={18} aria-hidden="true" /> Baixar minha música
          </a>
        </div>
      ) : (
        <div className={styles.pendingBox} role="status">
          <span className={styles.pendingIcon}><Sparkles size={20} aria-hidden="true" /></span>
          <div>
            <strong>{statusText(order)}</strong>
            <p>{order.needsReview
              ? `Solicite ajuda informando o pedido ${order.id}.`
              : "Você pode voltar a esta página para acompanhar o andamento."}</p>
          </div>
        </div>
      )}

      {lyricsReady && (
        <details className={styles.lyrics}>
          <summary>Ver a letra da música</summary>
          <div className={styles.lyricsText}>{order.lyrics}</div>
        </details>
      )}
      {Number.isFinite(date.getTime()) && (
        <p className={styles.orderDate}>Pedido de {date.toLocaleDateString("pt-BR")}</p>
      )}
    </article>
  );
}

export default function MusicDashboard({ orders, onRefresh, refreshing }: Props) {
  const pending = orders.some((order) => order.audioStatus !== "ready");
  const allReady = orders.every((order) => order.audioStatus === "ready");
  const needsReview = orders.some((order) => order.needsReview);
  return (
    <div className={styles.dashboard}>
      <div className={styles.hero}>
        <div className={styles.heroContent}>
          <p className={styles.eyebrow}><Sparkles size={16} aria-hidden="true" /> Um presente feito só para vocês</p>
          <h1>{allReady ? "Sua música de Natal está aqui."
            : needsReview ? "Precisamos concluir sua música."
              : "Sua música de Natal está a caminho."}</h1>
          <p>Uma canção criada com os nomes e detalhes que você compartilhou no quiz.</p>
        </div>
        <span className={styles.heroNote} aria-hidden="true">♫</span>
      </div>

      <div className={styles.listHeader}>
        <div>
          <p className={styles.listEyebrow}>Meu espaço</p>
          <h2>{orders.length === 1 ? "Minha canção" : "Minhas canções"}</h2>
        </div>
        {pending && (
          <button type="button" className={styles.refresh} onClick={onRefresh} disabled={refreshing}>
            <RefreshCw size={17} aria-hidden="true" className={refreshing ? styles.spinning : ""} />
            Atualizar
          </button>
        )}
      </div>

      <div className={styles.cards}>
        {orders.map((order) => <MusicCard key={order.id} order={order} />)}
      </div>
    </div>
  );
}
