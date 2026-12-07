"use client";

import { useEffect, useState } from "react";
import { ChevronRight, Gift, LockKeyhole, LogOut, Music2, RefreshCw } from "lucide-react";
import PasswordForm from "./password-form";
import SecretSantaDashboard from "./secret-santa-dashboard";
import MusicDashboard, { type MusicOrderView } from "./music-dashboard";
import AppTabBar from "./app-tabbar";
import { signOut } from "../login/actions";

type PasswordSetup = "checking" | "required" | "complete" | "error";
type ProductData = { hasSorteio: boolean; orders: MusicOrderView[] };

async function fetchProductData(): Promise<ProductData> {
  const response = await fetch("/api/musica-natal/meus-pedidos", { cache: "no-store" });
  const result = await response.json().catch(() => null) as (ProductData & { error?: string }) | null;
  if (!response.ok || !result || !Array.isArray(result.orders)) {
    throw new Error(result?.error || "Não foi possível carregar seus produtos.");
  }
  return result;
}

export default function AplicativoPage() {
  const [passwordSetup, setPasswordSetup] = useState<PasswordSetup>("checking");
  const [productData, setProductData] = useState<ProductData | null>(null);
  const [productError, setProductError] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  const [activeProduct, setActiveProduct] = useState<"musica" | "sorteio">("musica");

  useEffect(() => {
    let active = true;
    void fetchProductData()
      .then((result) => {
        if (!active) return;
        setProductData(result);
        setProductError("");
        const requested = new URLSearchParams(window.location.search).get("aba");
        setActiveProduct(requested === "sorteio" && result.hasSorteio ? "sorteio"
          : result.orders.length ? "musica" : "sorteio");
      })
      .catch((error) => {
        if (active) setProductError(error instanceof Error ? error.message : "Não foi possível carregar seus produtos.");
      });
    return () => { active = false; };
  }, []);

  const hasPendingMusic = Boolean(productData?.orders.some((order) => order.audioStatus !== "ready" && !order.needsReview));
  useEffect(() => {
    if (!hasPendingMusic) return;
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        void fetchProductData().then((result) => {
          setProductData(result);
          setProductError("");
        }).catch(() => undefined);
      }
    }, 20_000);
    return () => window.clearInterval(timer);
  }, [hasPendingMusic]);

  async function refreshNow() {
    setRefreshing(true);
    try {
      const result = await fetchProductData();
      setProductData(result);
      setProductError("");
    } catch (error) {
      setProductError(error instanceof Error ? error.message : "Não foi possível atualizar sua música.");
    } finally {
      setRefreshing(false);
    }
  }

  function selectProduct(tab: "musica" | "sorteio") {
    setActiveProduct(tab);
    const url = new URL(window.location.href);
    url.searchParams.set("aba", tab);
    window.history.replaceState(null, "", url);
  }

  const hasMusic = Boolean(productData?.orders.length);
  const hasSorteio = Boolean(productData?.hasSorteio);
  const showingMusic = hasMusic && (activeProduct === "musica" || !hasSorteio);

  useEffect(() => {
    let active = true;

    void fetch("/api/auth/password-status", { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) throw new Error("Não foi possível verificar o acesso.");
        return response.json() as Promise<{ needsPassword: boolean }>;
      })
      .then(({ needsPassword }) => {
        if (active) setPasswordSetup(needsPassword ? "required" : "complete");
      })
      .catch(() => {
        if (active) setPasswordSetup("error");
      });

    return () => {
      active = false;
    };
  }, []);

  return (
    <>
    <main className={`flex min-h-screen items-center justify-center text-foreground ${showingMusic
      ? "bg-white px-0 pt-0 sm:bg-background sm:px-5 sm:pt-10"
      : "bg-background px-5 pt-10"} ${passwordSetup === "complete" ? "pb-32" : "pb-10"}`}>
      <section
        className={showingMusic && passwordSetup === "complete"
          ? "min-h-screen w-full max-w-4xl bg-white p-4 sm:min-h-0 sm:rounded-[2rem] sm:border sm:border-[#15362C]/10 sm:p-10 sm:shadow-[0_24px_80px_rgba(21,54,44,0.10)]"
          : `w-full rounded-[2rem] border border-[#15362C]/10 bg-white p-7 shadow-[0_24px_80px_rgba(21,54,44,0.10)] sm:p-10 ${passwordSetup === "complete" ? "max-w-3xl" : "max-w-lg"}`}
        aria-live="polite"
      >
        <div className={`mb-8 flex items-center ${showingMusic ? "gap-4 sm:gap-5" : "gap-3"}`}>
          <span className={`grid place-items-center bg-[#15362C] text-[#F8F5EA] ${showingMusic ? "size-16 rounded-[20px] sm:size-[76px]" : "size-12 rounded-2xl"}`}>
            {showingMusic ? <Music2 size={34} aria-hidden="true" /> : <Gift size={24} aria-hidden="true" />}
          </span>
          <div>
            <p className={showingMusic
              ? "text-xl font-extrabold tracking-tight text-[#15362C] sm:text-[27px]"
              : "text-xs font-bold uppercase tracking-[0.18em] text-[#721218]"}>
              {showingMusic ? "Música personalizada" : hasSorteio ? "Amigo Secreto" : "Ideia Store"}
            </p>
            <p className={showingMusic ? "mt-1 text-base font-medium text-[#5f665f] sm:text-xl" : "text-sm font-semibold text-[#15362C]/65"}>
              Seu espaço de Natal
            </p>
          </div>
        </div>

        {passwordSetup === "checking" && (
          <div className="py-6 text-center">
            <p className="text-lg font-semibold">Preparando seu acesso</p>
            <p className="mt-2 text-sm leading-6 text-[#15362C]/65">
              Estamos conferindo sua conta. Isso leva só um instante.
            </p>
          </div>
        )}

        {passwordSetup === "error" && (
          <div className="py-4 text-center">
            <h1 className="text-2xl font-bold tracking-tight">Não conseguimos confirmar seu acesso</h1>
            <p className="mt-3 text-sm leading-6 text-[#15362C]/65">
              Confira sua conexão e tente novamente.
            </p>
            <button
              className="mt-6 inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-[#15362C] px-5 font-semibold text-white transition hover:bg-[#15362C]/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#721218]"
              type="button"
              onClick={() => window.location.reload()}
            >
              <RefreshCw size={17} aria-hidden="true" />
              Tentar novamente
            </button>
          </div>
        )}

        {passwordSetup === "required" && (
          <div>
            <p className="mb-2 text-xs font-bold uppercase tracking-[0.16em] text-[#721218]">
              Quase lá
            </p>
            <h1 className="text-2xl font-bold tracking-tight">Crie uma senha para sua conta</h1>
            <p className="mt-3 mb-6 text-sm leading-6 text-[#15362C]/65">
              Use sua senha para voltar aos seus produtos com facilidade.
            </p>
            <PasswordForm
              variant="onboarding"
              onComplete={() => setPasswordSetup("complete")}
            />
          </div>
        )}

        {passwordSetup === "complete" && !productData && !productError && (
          <div className="py-6 text-center">
            <p className="text-lg font-semibold">Carregando seus produtos</p>
            <p className="mt-2 text-sm text-[#15362C]/65">Estamos preparando sua área.</p>
          </div>
        )}

        {passwordSetup === "complete" && productError && !productData && (
          <div className="py-4 text-center" role="alert">
            <h1 className="text-2xl font-bold tracking-tight">Não conseguimos carregar seus produtos</h1>
            <p className="mt-3 text-sm leading-6 text-[#15362C]/65">{productError}</p>
            <button className="mt-6 inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-[#15362C] px-5 font-semibold text-white" type="button" onClick={() => void refreshNow()}>
              <RefreshCw size={17} aria-hidden="true" /> Tentar novamente
            </button>
          </div>
        )}

        {passwordSetup === "complete" && productData && (
          <div>
            {showingMusic ? (
              <MusicDashboard orders={productData.orders} onRefresh={() => void refreshNow()} refreshing={refreshing} />
            ) : hasSorteio ? (
              <SecretSantaDashboard />
            ) : (
              <p className="py-6 text-center text-sm text-[#15362C]/65">Não encontramos produtos disponíveis nesta conta.</p>
            )}

            {productError && <p className="mt-4 text-sm text-[#721218]" role="alert">{productError}</p>}

            <details className={`mt-10 rounded-2xl border border-[#15362C]/10 p-4 ${showingMusic ? "bg-white shadow-[0_10px_24px_rgba(21,54,44,0.06)]" : "bg-[#F8F5EA]/70"}`}>
              <summary className="flex min-h-12 cursor-pointer list-none items-center gap-3 font-semibold marker:hidden">
                <LockKeyhole size={17} aria-hidden="true" />
                <span>Configurações da conta</span>
                <ChevronRight className="ml-auto" size={21} aria-hidden="true" />
              </summary>
              <div className="mt-5 border-t border-[#15362C]/10 pt-5">
                <PasswordForm />
                <form action={signOut} className="mt-5">
                  <button
                    className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-[#15362C]/20 px-4 text-sm font-semibold text-[#15362C] transition hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#721218]"
                    type="submit"
                  >
                    <LogOut size={16} aria-hidden="true" />
                    Sair da conta
                  </button>
                </form>
              </div>
            </details>
          </div>
        )}
      </section>
    </main>
    {passwordSetup === "complete" && productData && hasSorteio && (
      <AppTabBar
        active={showingMusic ? "musica" : "sorteio"}
        hasMusic={hasMusic}
        onSelect={selectProduct}
      />
    )}
    </>
  );
}
