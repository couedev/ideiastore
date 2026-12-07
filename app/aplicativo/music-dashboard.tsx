"use client";

import Image from "next/image";
import { useRef, useState } from "react";
import {
  Check,
  ChevronDown,
  Download,
  FastForward,
  FileText,
  Headphones,
  Pause,
  Play,
  RefreshCw,
  Repeat,
  Rewind,
  Sparkles,
} from "lucide-react";
import styles from "./music-dashboard.module.css";

type AudioTrackView = { id: string; title: string; durationSeconds: number };

export type MusicOrderView = {
  id: string;
  names: string[];
  familyName: string;
  createdAt: string;
  lyrics: string | null;
  lyricsStatus: "pending" | "generating" | "ready" | "failed";
  audioStatus: "pending" | "submitting" | "queued" | "storing" | "ready" | "failed";
  audioTracks: AudioTrackView[];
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

function formatTime(seconds: number) {
  if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
  const rounded = Math.floor(seconds);
  return `${Math.floor(rounded / 60)}:${String(rounded % 60).padStart(2, "0")}`;
}

function orderTitle(familyName: string) {
  const name = familyName.trim().replace(/^fam[ií]lia\s+/i, "");
  if (!name) return "Sua música de Natal";
  return `Natal da família ${name.charAt(0).toLocaleUpperCase("pt-BR")}${name.slice(1)}`;
}

function TrackPlayer({
  orderId,
  albumTitle,
  track,
  index,
  total,
}: {
  orderId: string;
  albumTitle: string;
  track: AudioTrackView;
  index: number;
  total: number;
}) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [repeating, setRepeating] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(track.durationSeconds || 0);
  const [playbackError, setPlaybackError] = useState(false);
  const audioUrl = `/api/musica-natal/audio?pedido=${encodeURIComponent(orderId)}&faixa=${encodeURIComponent(track.id)}`;
  const versionLabel = total > 1 ? `Versão ${index + 1}` : "Sua música";
  const trackTitle = albumTitle;

  function togglePlayback() {
    const audio = audioRef.current;
    if (!audio) return;

    if (audio.paused) {
      setPlaybackError(false);
      void audio.play().then(() => setPlaying(true)).catch(() => {
        setPlaying(false);
        setPlaybackError(true);
      });
    } else {
      audio.pause();
      setPlaying(false);
    }
  }

  function seek(seconds: number) {
    const audio = audioRef.current;
    if (!audio) return;
    const limit = Number.isFinite(audio.duration) ? audio.duration : duration;
    audio.currentTime = Math.max(0, Math.min(limit || 0, audio.currentTime + seconds));
    setCurrentTime(audio.currentTime);
  }

  function changePosition(value: string) {
    const audio = audioRef.current;
    const nextTime = Number(value);
    setCurrentTime(nextTime);
    if (audio && Number.isFinite(nextTime)) audio.currentTime = nextTime;
  }

  return (
    <section className={styles.trackCard} aria-label={`${versionLabel}: ${trackTitle}`}>
      <div className={styles.trackMedia}>
        <Image
          className={styles.albumArt}
          src="/icon%20da%20musica.webp"
          width={220}
          height={220}
          alt=""
        />
        <div className={styles.playerContent}>
          <div className={styles.trackHeading}>
            <div className={styles.trackName}>
              {total > 1 && <p className={styles.versionLabel}>{versionLabel}</p>}
              <h3>{trackTitle}</h3>
            </div>
            <span className={styles.duration}>{formatTime(duration)}</span>
          </div>

          <input
            className={styles.seekBar}
            type="range"
            min={0}
            max={duration || 1}
            step={0.1}
            value={Math.min(currentTime, duration || 0)}
            onChange={(event) => changePosition(event.currentTarget.value)}
            aria-label={`Posição de reprodução: ${trackTitle}`}
          />
          <div className={styles.timeLabels} aria-hidden="true">
            <span>{formatTime(currentTime)}</span>
            <span>{formatTime(duration)}</span>
          </div>

          <div className={styles.controls}>
            <button
              className={`${styles.controlButton} ${repeating ? styles.controlActive : ""}`}
              type="button"
              onClick={() => setRepeating((value) => !value)}
              aria-label={repeating ? "Desativar repetição" : "Repetir música"}
              aria-pressed={repeating}
            >
              <Repeat size={20} aria-hidden="true" />
            </button>
            <button className={styles.controlButton} type="button" onClick={() => seek(-10)} aria-label="Voltar 10 segundos">
              <Rewind size={21} aria-hidden="true" />
            </button>
            <button className={styles.playRound} type="button" onClick={togglePlayback} aria-label={playing ? "Pausar música" : "Reproduzir música"}>
              {playing ? <Pause size={24} fill="currentColor" aria-hidden="true" /> : <Play size={24} fill="currentColor" aria-hidden="true" />}
            </button>
            <button className={styles.controlButton} type="button" onClick={() => seek(10)} aria-label="Avançar 10 segundos">
              <FastForward size={21} aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>

      <div className={styles.trackActions}>
        <button className={styles.listenButton} type="button" onClick={togglePlayback}>
          {playing ? <Pause size={19} fill="currentColor" aria-hidden="true" /> : <Play size={19} fill="currentColor" aria-hidden="true" />}
          {playing ? "Pausar" : "Ouvir agora"}
        </button>
        <a className={styles.downloadButton} href={`${audioUrl}&download=1`} download>
          <Download size={20} aria-hidden="true" />
          {total > 1 ? `Baixar ${versionLabel.toLowerCase()}` : "Baixar música"}
        </a>
      </div>

      {playbackError && <p className={styles.playbackError} role="status">Não foi possível reproduzir agora. Tente novamente.</p>}
      <audio
        ref={audioRef}
        src={audioUrl}
        preload="metadata"
        loop={repeating}
        aria-label={trackTitle}
        onTimeUpdate={(event) => setCurrentTime(event.currentTarget.currentTime)}
        onLoadedMetadata={(event) => setDuration(event.currentTarget.duration || track.durationSeconds || 0)}
        onEnded={() => {
          if (!repeating) {
            setPlaying(false);
            setCurrentTime(0);
          }
        }}
        onPause={() => setPlaying(false)}
        onPlay={() => setPlaying(true)}
        onError={() => {
          setPlaying(false);
          setPlaybackError(true);
        }}
      />
    </section>
  );
}

function MusicCard({ order }: { order: MusicOrderView }) {
  const ready = order.audioStatus === "ready";
  const lyricsReady = order.lyricsStatus === "ready" && Boolean(order.lyrics);
  const title = orderTitle(order.familyName);
  const audioTracks = order.audioTracks.length ? order.audioTracks : order.durationSeconds
    ? [{ id: "legacy", title, durationSeconds: order.durationSeconds }]
    : [];
  const date = new Date(order.createdAt);

  return (
    <article className={styles.card}>
      <div className={styles.cardTop}>
        <span className={styles.recordIcon} aria-hidden="true"><Headphones size={25} /></span>
        <div className={styles.cardTitle}>
          <p className={styles.cardEyebrow}>Sua canção personalizada</p>
          <h2>{title}</h2>
          <p className={styles.people}>Feita para {order.names.join(", ")}</p>
        </div>
      </div>

      <ol className={styles.progress} aria-label="Etapas da criação">
        <li className={styles.done}><Check size={18} aria-hidden="true" /><span>Pedido aprovado</span></li>
        <li className={lyricsReady ? styles.done : styles.waiting}>
          {lyricsReady ? <Check size={18} aria-hidden="true" /> : <span className={styles.dot} />}
          <span>Letra pronta</span>
        </li>
        <li className={ready ? styles.done : styles.waiting}>
          {ready ? <Check size={18} aria-hidden="true" /> : <span className={styles.dot} />}
          <span>Música pronta</span>
        </li>
      </ol>

      {ready ? (
        <div className={styles.trackList}>
          {audioTracks.map((track, index) => (
            <TrackPlayer
              key={track.id}
              orderId={order.id}
              albumTitle={title}
              track={track}
              index={index}
              total={audioTracks.length}
            />
          ))}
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
          <summary>
            <FileText size={22} aria-hidden="true" />
            <span>Ver letra da música</span>
            <ChevronDown className={styles.lyricsChevron} size={22} aria-hidden="true" />
          </summary>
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
  const allReady = orders.length > 0 && orders.every((order) => order.audioStatus === "ready");
  const needsReview = orders.some((order) => order.needsReview);

  return (
    <div className={styles.dashboard}>
      {allReady ? (
        <div className={styles.heroBanner}>
          <Image
            src="/banner-natal.webp"
            width={1680}
            height={900}
            alt="Sua música de Natal está pronta, criada com os nomes e detalhes que você compartilhou."
            preload
            sizes="(max-width: 900px) 100vw, 820px"
          />
        </div>
      ) : (
        <div className={styles.pendingHero}>
          <div>
            <p className={styles.eyebrow}><Sparkles size={16} aria-hidden="true" /> Um presente feito só para vocês</p>
            <h1>{needsReview ? "Precisamos concluir sua música." : "Sua música de Natal está a caminho."}</h1>
            <p>Uma canção criada com os nomes e detalhes que você compartilhou no quiz.</p>
          </div>
          <span className={styles.heroNote} aria-hidden="true">♫</span>
        </div>
      )}

      <div className={styles.listHeader}>
        <h2>{orders.length === 1 ? "Meu pedido" : "Meus pedidos"}</h2>
        <span className={styles.headerRule} aria-hidden="true" />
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
