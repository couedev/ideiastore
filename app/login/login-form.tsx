"use client";

import { useState, type FormEvent } from "react";
import { LockKeyhole, Mail } from "lucide-react";
import styles from "./page.module.css";

type Feedback = { kind: "error" | "success"; message: string };

export default function LoginForm() {
  const [email, setEmail] = useState("");
  const [pending, setPending] = useState(false);
  const [feedback, setFeedback] = useState<Feedback | null>(null);

  async function requestAccessLink(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    setFeedback(null);

    const normalizedEmail = email.trim().toLowerCase();
    if (!/^\S+@\S+\.\S+$/.test(normalizedEmail)) {
      setFeedback({ kind: "error", message: "Digite um e-mail válido para receber o link." });
      return;
    }

    setPending(true);
    const response = await fetch("/api/auth/request-link", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: normalizedEmail }),
    }).catch(() => null);
    setPending(false);

    if (!response?.ok) {
      setFeedback({ kind: "error", message: "Não foi possível solicitar o link agora. Tente novamente em instantes." });
      return;
    }

    setFeedback({ kind: "success", message: "Se este e-mail tiver uma compra aprovada, enviaremos um link para acessar sua conta." });
  }

  return (
    <form className={styles.form} onSubmit={(event) => void requestAccessLink(event)}>
      <label className={styles.label} htmlFor="email">Seu e-mail</label>
      <div className={styles.inputWrap}>
        <Mail className={styles.inputIcon} size={18} aria-hidden="true" />
        <input
          className={styles.input}
          id="email"
          name="email"
          type="email"
          placeholder="E-mail usado na compra"
          value={email}
          onChange={(event) => { setEmail(event.target.value); setFeedback(null); }}
          autoComplete="email"
          autoCapitalize="none"
          disabled={pending}
          required
        />
      </div>

      <button className={styles.submit} type="submit" disabled={pending}>
        {pending ? <><span className={styles.spinner} /> Enviando link...</> : <>Receber link de acesso <span aria-hidden="true">→</span></>}
      </button>
      {feedback && (
        <p className={feedback.kind === "error" ? styles.error : styles.magicLinkMessage} role={feedback.kind === "error" ? "alert" : "status"}>
          {feedback.message}
        </p>
      )}

      <p className={styles.secureNote}>
        <LockKeyhole size={13} aria-hidden="true" /> Acesso seguro e protegido
      </p>
    </form>
  );
}
