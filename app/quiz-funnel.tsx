"use client";

import Image from "next/image";
import { MessageCircle } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import exitStyles from "./quiz-exit-whatsapp.module.css";
import styles from "./quiz-funnel.module.css";

type QuizScreen = "welcome" | "count" | "names" | "details" | "family" | "loading" | "offer";

const checkoutUrl = "https://pay.sereja.com.br/checkout/KYaHLU_M";
const checkoutUtmParams = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term", "utm_id"] as const;
const whatsappUrl = `https://wa.me/558599081516?text=${encodeURIComponent("Olá! Acabei de passar pelo quiz da música de Natal personalizada e tenho uma dúvida antes de comprar. Podem me ajudar?")}`;
const offerAudioSrc = "/audios-funil/etapa%20de%20oferta%20natalina.webm";
const stageAudioFiles = {
  count: "/audios-funil/etapa%2001%20-%20numero%20de%20pessoas.mp3",
  names: "/audios-funil/etapa%2002%20-%20colocar%20o%20nome%20dos%20integrantes.mp3",
  details: "/audios-funil/etapa%2003%20-%20descri%C3%A7%C3%A3o%20dos%20integrantes.webm",
  detailsFallback: "/audios-funil/etapa%2003%20-%20descri%C3%A7%C3%A3o%20dos%20integrantes.mp3",
};

const MIN_MEMBERS = 1;
const MAX_MEMBERS = 12;
const familySuggestions = [
  "tem uma alegria que contagia todo mundo",
  "sempre faz a família rir",
  "tem um coração enorme",
];

function resizeValues(values: string[], length: number) {
  return Array.from({ length }, (_, index) => values[index] ?? "");
}

export default function QuizFunnel() {
  const [screen, setScreen] = useState<QuizScreen>("welcome");
  const [memberCount, setMemberCount] = useState(4);
  const [names, setNames] = useState<string[]>(["", "", "", ""]);
  const [details, setDetails] = useState<string[]>(["", "", "", ""]);
  const [familyName, setFamilyName] = useState("");
  const [personIndex, setPersonIndex] = useState(1);
  const [error, setError] = useState("");
  const [checkoutBusy, setCheckoutBusy] = useState(false);
  const [checkoutError, setCheckoutError] = useState("");
  const [exitOpen, setExitOpen] = useState(false);
  const stageAudioRef = useRef<HTMLAudioElement | null>(null);
  const offerAudioRef = useRef<HTMLAudioElement | null>(null);
  const exitDialogRef = useRef<HTMLDialogElement>(null);
  const exitPrompted = useRef(false);
  const checkoutInProgress = useRef(false);
  const checkoutAbort = useRef<AbortController | null>(null);

  function playStageAudio(nextScreen: QuizScreen) {
    const audio = stageAudioRef.current;
    if (!audio) return;

    const source = nextScreen === "count"
      ? stageAudioFiles.count
      : nextScreen === "names"
        ? stageAudioFiles.names
        : nextScreen === "details"
          ? stageAudioFiles.details
          : null;

    audio.pause();
    audio.onerror = null;
    if (!source) {
      audio.removeAttribute("src");
      audio.load();
      return;
    }

    const fallbackToMp3 = nextScreen === "details";
    let fallbackStarted = false;
    const playFallback = () => {
      if (!fallbackToMp3 || fallbackStarted) return;
      fallbackStarted = true;
      audio.onerror = null;
      audio.src = stageAudioFiles.detailsFallback;
      audio.load();
      const playAttempt = audio.play();
      if (playAttempt) void playAttempt.catch(() => {});
    };

    if (fallbackToMp3) audio.onerror = playFallback;
    audio.src = source;
    audio.load();
    const playAttempt = audio.play();
    if (playAttempt) {
      void playAttempt.catch((playError: unknown) => {
        if (playError instanceof DOMException && playError.name === "NotSupportedError") {
          playFallback();
        }
      });
    }
  }

  function goToScreen(nextScreen: QuizScreen) {
    playStageAudio(nextScreen);
    setScreen(nextScreen);
  }

  useEffect(() => {
    const audio = offerAudioRef.current;
    if (!audio) return;

    if (screen === "family") {
      audio.preload = "auto";
      audio.load();
    } else if (screen === "offer") {
      audio.preload = "auto";
      audio.currentTime = 0;
      const playAttempt = audio.play();
      if (playAttempt) void playAttempt.catch(() => {});
      return () => audio.pause();
    } else if (screen !== "loading") {
      audio.pause();
      audio.preload = "none";
    }
  }, [screen]);

  useEffect(() => {
    if (screen !== "loading") return;
    const timeout = window.setTimeout(() => setScreen("offer"), 1800);
    return () => window.clearTimeout(timeout);
  }, [screen]);

  useEffect(() => {
    if (screen !== "offer") return;
    const guardKey = "__musicaNatalOfferExitGuard";

    if (!window.history.state?.[guardKey]) {
      window.history.pushState({ ...window.history.state, [guardKey]: true }, "", window.location.href);
    }

    function handleBack(event: PopStateEvent) {
      if (window.location.pathname !== "/" || event.state?.[guardKey] || exitPrompted.current) return;
      exitPrompted.current = true;
      offerAudioRef.current?.pause();
      setExitOpen(true);
    }

    window.addEventListener("popstate", handleBack);
    return () => window.removeEventListener("popstate", handleBack);
  }, [screen]);

  useEffect(() => {
    const dialog = exitDialogRef.current;
    if (!dialog) return;
    if (exitOpen && !dialog.open) dialog.showModal();
    if (!exitOpen && dialog.open) dialog.close();
  }, [exitOpen]);

  const stepCount = memberCount + 3;
  const currentStep = screen === "count" ? 1
    : screen === "names" ? 2
      : screen === "details" ? personIndex + 2
        : screen === "family" ? memberCount + 2
          : screen === "offer" ? stepCount
        : 0;
  const progress = currentStep ? (currentStep / stepCount) * 100 : 0;
  const currentName = names[personIndex]?.trim() || "essa pessoa";
  const trimmedFamilyName = familyName.trim();
  const familyLabel = trimmedFamilyName
    ? (/^fam[ií]lia\b/i.test(trimmedFamilyName) ? trimmedFamilyName : `família ${trimmedFamilyName}`)
    : "";
  const detailDescription = `Conte uma curiosidade sobre ${currentName}. O que faz essa pessoa sorrir ou deixa a família mais alegre? Tem alguma mania querida ou história especial?`;
  const detailPlaceholder = `Ex.: ${currentName} sempre anima os encontros da família com seu bom humor.`;
  const namesReady = resizeValues(names, memberCount).every((name) => name.trim().length > 0);
  const detailReady = Boolean(details[personIndex]?.trim());
  const featuredNames = names.slice(1, 4).map((name) => name.trim()).filter(Boolean);
  const hasMoreFeaturedNames = names.slice(4).some((name) => name.trim().length > 0);
  const featuredNamesText = featuredNames.length > 1
    ? `${featuredNames.slice(0, -1).join(", ")} e ${featuredNames[featuredNames.length - 1]}`
    : featuredNames[0] ?? "";

  function changeMemberCount(nextCount: number) {
    const safeCount = Math.min(MAX_MEMBERS, Math.max(MIN_MEMBERS, nextCount));
    setMemberCount(safeCount);
    setNames((current) => resizeValues(current, safeCount));
    setDetails((current) => resizeValues(current, safeCount));
    setError("");
  }

  function goBack() {
    setError("");

    if (screen === "loading" || screen === "offer") {
      checkoutAbort.current?.abort();
      checkoutAbort.current = null;
      checkoutInProgress.current = false;
      setCheckoutBusy(false);
      goToScreen("family");
      setCheckoutError("");
    } else if (screen === "family") {
      if (memberCount > 1) {
        goToScreen("details");
        setPersonIndex(memberCount - 1);
      } else {
        goToScreen("names");
      }
    } else if (screen === "details" && personIndex > 1) {
      playStageAudio("details");
      setPersonIndex((current) => current - 1);
    } else if (screen === "details") {
      goToScreen("names");
    } else if (screen === "names") {
      goToScreen("count");
    } else if (screen === "count") {
      goToScreen("welcome");
    }
  }

  function leaveOffer() {
    setExitOpen(false);
    if (window.history.length > 2) {
      window.history.back();
    } else {
      window.location.replace("/");
    }
  }

  function continueWithNames() {
    const nextNames = resizeValues(names, memberCount).map((name) => name.trim());
    if (nextNames.some((name) => !name)) {
      setError("Preencha o nome de cada pessoa para continuar.");
      return;
    }

    setNames(nextNames);
    setDetails((current) => ["", ...resizeValues(current, memberCount).slice(1)]);
    setPersonIndex(1);
    setError("");
    goToScreen(memberCount > 1 ? "details" : "family");
  }

  function continueWithDetails() {
    if (!details[personIndex]?.trim()) {
      setError(`Conte uma curiosidade sobre ${currentName} para continuar.`);
      return;
    }

    setError("");
    if (personIndex < memberCount - 1) {
      playStageAudio("details");
      setPersonIndex((current) => current + 1);
      return;
    }

    goToScreen("family");
  }

  function continueWithFamilyName() {
    setFamilyName((current) => current.trim());
    goToScreen("loading");
  }

  function skipFamilyName() {
    setFamilyName("");
    goToScreen("loading");
  }

  function updateName(index: number, value: string) {
    setNames((current) => {
      const nextNames = resizeValues(current, memberCount);
      nextNames[index] = value;
      return nextNames;
    });
    setError("");
  }

  function updateDetail(value: string) {
    setDetails((current) => {
      const nextDetails = resizeValues(current, memberCount);
      nextDetails[personIndex] = value;
      return nextDetails;
    });
    setError("");
  }

  function applySuggestion(suggestion: string) {
    const sentence = `${names[personIndex].trim()} ${suggestion}`;
    updateDetail(sentence.charAt(0).toUpperCase() + sentence.slice(1));
  }

  async function openCheckout() {
    if (checkoutInProgress.current) return;
    checkoutInProgress.current = true;
    setCheckoutBusy(true);
    setCheckoutError("");
    const controller = new AbortController();
    checkoutAbort.current = controller;
    let navigating = false;
    const campaignParams = new URLSearchParams(window.location.search);

    try {
      const response = await fetch("/api/musica-natal/rascunho", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          names: resizeValues(names, memberCount),
          details: ["", ...resizeValues(details, memberCount).slice(1)],
          familyName,
        }),
        signal: controller.signal,
      });
      const result = await response.json().catch(() => null);
      if (controller.signal.aborted) return;
      if (!response.ok || typeof result?.externalRef !== "string") {
        throw new Error(result?.error || "Não foi possível preparar seu checkout.");
      }

      const destination = new URL(checkoutUrl);
      for (const key of checkoutUtmParams) {
        const value = campaignParams.get(key);
        if (value) destination.searchParams.set(key, value);
      }
      destination.searchParams.set("external_ref", result.externalRef);
      window.location.assign(destination.toString());
      navigating = true;
    } catch (checkoutFailure) {
      if (!controller.signal.aborted) {
        setCheckoutError(checkoutFailure instanceof Error ? checkoutFailure.message : "Não foi possível preparar seu checkout.");
      }
    } finally {
      if (checkoutAbort.current === controller && !navigating) {
        checkoutAbort.current = null;
        checkoutInProgress.current = false;
        setCheckoutBusy(false);
      }
    }
  }

  return (
    <main className={styles.screen}>
      <audio ref={stageAudioRef} preload="auto" aria-hidden="true" hidden />
      <audio ref={offerAudioRef} src={offerAudioSrc} preload="none" aria-hidden="true" hidden />
      <section className={styles.shell} aria-labelledby="quiz-title">
        <header className={styles.header}>
          <div className={styles.brand}>
            <span className={styles.brandMark} aria-hidden="true" />
            <span>Música de Natal</span>
          </div>

          {screen !== "welcome" && (
            <button className={styles.backButton} type="button" onClick={goBack} aria-label="Voltar">
              <span>Voltar</span>
            </button>
          )}
        </header>

        {currentStep > 0 && (
          <div className={styles.progress}>
            <div className={styles.progressMeta}>
              <span>Vamos criar sua música</span>
              <span>Etapa {currentStep} de {stepCount}</span>
            </div>
            <div
              className={styles.progressTrack}
              role="progressbar"
              aria-label="Progresso do quiz"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(progress)}
            >
              <span className={styles.progressFill} style={{ width: `${progress}%` }} />
            </div>
          </div>
        )}

        {screen === "welcome" && (
          <div className={`${styles.content} ${styles.welcome}`}>
            <div className={styles.welcomeImageFrame}>
              <Image
                className={styles.welcomeImage}
                src="/Música de Natal Personalizada.webp"
                alt="Família reunida para ouvir uma música personalizada de Natal."
                width={1672}
                height={920}
                sizes="(max-width: 620px) 100vw, 600px"
                fetchPriority="high"
              />
            </div>
            <p className={styles.eyebrow}>Um presente com a cara da sua família</p>
            <h1 id="quiz-title" className={styles.title}>Vamos criar uma música de Natal personalizada?</h1>
            <p className={styles.description}>
              Conte um pouquinho sobre quem faz parte da sua família. Vamos transformar essas histórias em uma lembrança musical especial.
            </p>
            <button className={`${styles.primaryButton} natal-shinne`} type="button" onClick={() => goToScreen("count")}>
              Começar
            </button>
            <p className={styles.reassurance}>Feita para celebrar quem você ama</p>
          </div>
        )}

        {screen === "count" && (
          <div className={styles.content}>
            <p className={styles.eyebrow}>Primeiro, vamos conhecer sua família</p>
            <h1 id="quiz-title" className={styles.title}>Quantas pessoas vão fazer parte da música, incluindo você?</h1>
            <p className={styles.description}>Conte seu nome e o de cada pessoa que você gostaria de homenagear nessa canção.</p>

            <div className={styles.counter} aria-label="Quantidade de pessoas na música">
              <button
                className={styles.counterButton}
                type="button"
                onClick={() => changeMemberCount(memberCount - 1)}
                disabled={memberCount <= MIN_MEMBERS}
                aria-label="Diminuir quantidade de pessoas"
              >
                <span aria-hidden="true">−</span>
              </button>
              <div className={styles.counterValue} aria-live="polite">
                <span>{memberCount}</span>
                <small>{memberCount === 1 ? "pessoa" : "pessoas"}</small>
              </div>
              <button
                className={styles.counterButton}
                type="button"
                onClick={() => changeMemberCount(memberCount + 1)}
                disabled={memberCount >= MAX_MEMBERS}
                aria-label="Aumentar quantidade de pessoas"
              >
                <span aria-hidden="true">+</span>
              </button>
            </div>
            <p className={styles.counterHint}>Você pode incluir de {MIN_MEMBERS} a {MAX_MEMBERS} pessoas.</p>

            <button className={`${styles.primaryButton} natal-shinne`} type="button" onClick={() => { setError(""); goToScreen("names"); }}>
              Continuar
            </button>
          </div>
        )}

        {screen === "names" && (
          <div className={styles.content}>
            <p className={styles.eyebrow}>Agora, os nomes</p>
            <h1 id="quiz-title" className={styles.title}>Quais são os nomes de vocês?</h1>
            <p className={styles.description}>Coloque seu nome primeiro e depois os nomes das outras pessoas da família.</p>

            <div className={styles.nameGrid}>
              {Array.from({ length: memberCount }, (_, index) => (
                <label className={styles.field} key={index}>
                  <span>{index === 0 ? "Você" : `${index + 1}ª pessoa`}</span>
                  <input
                    className={styles.input}
                    type="text"
                    autoComplete="off"
                    maxLength={60}
                    placeholder={index === 0 ? "Seu nome" : `Nome da ${index + 1}ª pessoa`}
                    value={names[index] ?? ""}
                    onChange={(event) => updateName(index, event.target.value)}
                    aria-invalid={Boolean(error) && !(names[index] ?? "").trim()}
                  />
                </label>
              ))}
            </div>

            {error && <p className={styles.error} role="alert">{error}</p>}
            <button className={`${styles.primaryButton} natal-shinne`} type="button" onClick={continueWithNames} disabled={!namesReady}>
              Começar
            </button>
          </div>
        )}

        {screen === "details" && (
          <div className={styles.content}>
            <div className={styles.personStep}>
              <span className={styles.personNumber} aria-hidden="true">{personIndex + 1}</span>
              <span>{personIndex + 1}ª pessoa · {currentName}</span>
            </div>
            <p className={styles.eyebrow}>Um detalhe que deixa a música única</p>
            <h1 id="quiz-title" className={styles.title}>O que torna <span className={styles.memberName}>{currentName}</span> especial?</h1>
            <p className={styles.description}>{detailDescription}</p>

            <label className={styles.field} htmlFor="person-detail">
              <span>Conte um pouquinho sobre {currentName}</span>
              <textarea
                className={styles.textarea}
                id="person-detail"
                maxLength={280}
                placeholder={detailPlaceholder}
                value={details[personIndex] ?? ""}
                onChange={(event) => updateDetail(event.target.value)}
                aria-invalid={Boolean(error)}
                aria-describedby="detail-hint"
              />
            </label>
            <div className={styles.inputMeta} id="detail-hint">
              <span>Uma ou duas frases já ajudam a contar essa história.</span>
              <span>{(details[personIndex] ?? "").length}/280</span>
            </div>

            <div className={styles.suggestions}>
              <span className={styles.suggestionLabel}>IDEIAS PARA COMEÇAR</span>
              <div className={styles.suggestionList}>
                {familySuggestions.map((suggestion) => (
                  <button className={styles.suggestion} key={suggestion} type="button" onClick={() => applySuggestion(suggestion)}>
                    {suggestion.charAt(0).toUpperCase() + suggestion.slice(1)}
                  </button>
                ))}
              </div>
            </div>

            {error && <p className={styles.error} role="alert">{error}</p>}
            <button className={`${styles.primaryButton} natal-shinne`} type="button" onClick={continueWithDetails} disabled={!detailReady}>
              Continuar
            </button>
          </div>
        )}

        {screen === "family" && (
          <div className={`${styles.content} ${styles.familyNameStep}`}>
            <p className={styles.eyebrow}>Um toque pessoal</p>
            <h1 id="quiz-title" className={styles.title}>Quer dar um nome à sua família?</h1>
            <p className={styles.description}>
              Se quiser, inclua o sobrenome ou nome pelo qual vocês são conhecidos. Vamos usá-lo na letra da música.
            </p>
            <label className={styles.field} htmlFor="music-family-name">
              <span>Nome da família <span className={styles.optional}>(opcional)</span></span>
              <input
                className={styles.input}
                id="music-family-name"
                type="text"
                maxLength={80}
                autoComplete="off"
                placeholder="Ex.: Família Almeida"
                value={familyName}
                onChange={(event) => setFamilyName(event.target.value)}
              />
            </label>
            <button className={`${styles.primaryButton} natal-shinne`} type="button" onClick={continueWithFamilyName}>
              Continuar
            </button>
            <button className={styles.secondaryButton} type="button" onClick={skipFamilyName}>
              Pular esta etapa
            </button>
          </div>
        )}

        {screen === "loading" && (
          <div className={`${styles.content} ${styles.loading}`} role="status" aria-live="polite">
            <div className={styles.loaderSpinner} aria-hidden="true" />
            <p className={styles.eyebrow}>Histórias reunidas</p>
            <h1 id="quiz-title" className={styles.title}>Estamos preparando sua oferta</h1>
            <p className={styles.description}>
              {memberCount > 1
                ? "Os nomes e detalhes da família estão prontos para acompanhar seu pedido."
                : "Seu nome está pronto para acompanhar seu pedido."}
            </p>
            <div className={styles.loadingTrack} aria-hidden="true"><span /></div>
            <div className={styles.familyPreview}>
              <span>Uma música para</span>
              <div className={styles.namePills}>
                {names.map((name, index) => <span key={`${name}-${index}`}>{name}</span>)}
              </div>
            </div>
          </div>
        )}

        {screen === "offer" && (
          <div className={`${styles.content} ${styles.offer}`}>
            <p className={styles.eyebrow}>{familyLabel ? `Uma canção para a ${familyLabel}` : "Uma canção só de vocês"}</p>
            <h1 id="quiz-title" className={styles.title}>
              <span className={styles.offerCreatorName}>{names[0]?.trim()},</span>
              Vamos surpreender todo mundo no dia 25!
            </h1>
            <Image
              className={styles.offerBanner}
              src="/Personalized Christmas Song Banner.webp"
              alt="Música de Natal personalizada e prévia do aplicativo para ouvir e baixar a canção."
              width={1774}
              height={887}
              sizes="(max-width: 620px) 100vw, 532px"
            />
            <p className={styles.description}>
              Uma música de Natal personalizada de até 2 minutos, criada com {memberCount > 1 ? "os nomes e detalhes" : "o nome"} que você compartilhou.
            </p>
            {featuredNames.length > 0 && (
              <div className={styles.offerMoment}>
                <span className={styles.offerMomentIcon} aria-hidden="true">♪</span>
                <p>
                  <strong>{featuredNamesText}</strong>{hasMoreFeaturedNames ? " e todos os outros" : ""} {featuredNames.length === 1 ? "vai amar" : "vão amar"} ouvir {featuredNames.length === 1 ? "seu nome" : "seus nomes"} nessa música de Natal quando você tocar no dia 25.
                </p>
              </div>
            )}
            <div className={styles.offerCard}>
              <p className={styles.offerLabel}>Música de Natal personalizada</p>
              <p className={styles.offerOriginalPrice}>De <del>R$ 39,90</del></p>
              <div className={styles.offerPrice}><small>R$</small><strong>17</strong><span>,00</span></div>
              <p className={styles.offerPayment}>Pagamento único</p>
              <ul className={styles.offerList}>
                <li>
                  <span className={styles.offerCheck} aria-hidden="true"><svg viewBox="0 0 20 20"><path d="m4.5 10.2 3.4 3.4 7.6-7.2" /></svg></span>
                  <span>{memberCount === 1 ? "Com seu nome na música" : `Com os nomes de ${memberCount} pessoas da sua família`}</span>
                </li>
                <li>
                  <span className={styles.offerCheck} aria-hidden="true"><svg viewBox="0 0 20 20"><path d="m4.5 10.2 3.4 3.4 7.6-7.2" /></svg></span>
                  <span>{memberCount > 1 ? "Com os detalhes que tornam seus familiares especiais" : "Uma homenagem de Natal feita para você"}</span>
                </li>
                <li>
                  <span className={styles.offerCheck} aria-hidden="true"><svg viewBox="0 0 20 20"><path d="m4.5 10.2 3.4 3.4 7.6-7.2" /></svg></span>
                  <span>Letra e música preparadas após a aprovação da compra</span>
                </li>
              </ul>
              <button className={`${styles.primaryButton} natal-shinne`} type="button" onClick={() => void openCheckout()} disabled={checkoutBusy}>
                {checkoutBusy ? "Preparando checkout..." : "Baixa minha musica agora"}
              </button>
              <p className={styles.offerDeliveryNote}>Você recebe no seu e-mail e baixa no seu celular com 1 clique.</p>
              {checkoutError && <p className={styles.error} role="alert">{checkoutError}</p>}
            </div>
          </div>
        )}
      </section>
      <dialog
        ref={exitDialogRef}
        className={exitStyles.dialog}
        aria-labelledby="quiz-exit-title"
        aria-describedby="quiz-exit-description"
        onCancel={(event) => {
          event.preventDefault();
          leaveOffer();
        }}
      >
        <div className={exitStyles.icon}><MessageCircle size={26} aria-hidden="true" /></div>
        <p className={exitStyles.eyebrow}>Estamos aqui para ajudar</p>
        <h2 id="quiz-exit-title">Espera, ficou alguma dúvida?</h2>
        <p id="quiz-exit-description" className={exitStyles.description}>
          Quer saber mais sobre sua música de Natal? Chama a gente no WhatsApp e vamos te ajudar.
        </p>
        <a
          className={exitStyles.whatsappButton}
          href={whatsappUrl}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => setExitOpen(false)}
        >
          <MessageCircle size={19} aria-hidden="true" /> Mandar mensagem
        </a>
        <button className={exitStyles.leaveButton} type="button" onClick={leaveOffer}>Quero sair</button>
      </dialog>
    </main>
  );
}
