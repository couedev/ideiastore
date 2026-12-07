import type { Metadata } from "next";
import { Music2 } from "lucide-react";
import LoginForm from "./login-form";
import styles from "./page.module.css";

export const instant = false;

export const metadata: Metadata = {
  title: "Entrar | Música Natalina Personalizada",
  description: "Acesse sua música de Natal personalizada.",
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ acesso?: string }>;
}) {
  const { acesso } = await searchParams;

  return (
    <main className={styles.screen}>
      <section className={styles.phone} aria-labelledby="login-title">
        <div className={styles.glow} aria-hidden="true" />
        <header className={styles.header}>
          <a className={styles.brand} href="/login" aria-label="Música Natalina Personalizada">
            <span className={styles.brandMark} aria-hidden="true"><Music2 size={20} /></span>
            <span>Música de Natal</span>
          </a>
          <span className={styles.headerLabel}>ACESSO À SUA MÚSICA</span>
        </header>

        <div className={styles.content}>
          <div className={styles.art} aria-hidden="true">
            <Music2 className={styles.appIcon} />
          </div>

          <div className={styles.intro}>
            <p className={styles.eyebrow}>Sua música natalina</p>
            <h1 id="login-title" className={styles.title}>Acesse sua música de Natal</h1>
            <p className={styles.subtitle}>
              Entre na sua conta para encontrar a música personalizada que preparamos para você.
            </p>
          </div>

          {acesso === "compra" && (
            <p className={styles.accessNotice} role="status">
              Não encontramos uma compra aprovada vinculada a esta conta. Se você acabou de comprar, aguarde alguns instantes e tente novamente.
            </p>
          )}
          {acesso === "verificar" && (
            <p className={styles.accessNotice} role="status">
              Não conseguimos validar seu acesso agora. Aguarde um momento e tente novamente.
            </p>
          )}

          <LoginForm />

          <p className={styles.footer}>Acesso à sua música natalina personalizada</p>
        </div>

        <div className={styles.bottomNote}>
          <span aria-hidden="true">✦</span> Uma lembrança musical para celebrar o seu Natal
        </div>
      </section>
    </main>
  );
}
