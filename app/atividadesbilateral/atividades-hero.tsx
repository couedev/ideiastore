"use client";

import Image from "next/image";
import { ArrowDown } from "lucide-react";
import { formatFamilyName, useActivitiesQuiz, type SavedActivitiesQuiz } from "@/lib/atividades-bilaterais-quiz";
import styles from "./atividades-hero.module.css";

function getPersonalizedOpening(quiz: SavedActivitiesQuiz | null) {
  if (!quiz) return "Seu plano de atividades está pronto!";

  if (quiz.relationship === "patients") {
    const area = quiz.practiceAreaLabel ?? "sua área de atuação";
    return `Materiais para apoiar sua prática em ${area.toLowerCase()}`;
  }

  if (quiz.familyName) {
    return `As atividades para a ${formatFamilyName(quiz.familyName)} estão prontas!`;
  }

  const named = quiz.personName ? `, ${quiz.personName}` : "";
  switch (quiz.relationship) {
    case "self":
      return quiz.personName ? `${quiz.personName}, suas atividades estão prontas!` : "Suas atividades estão prontas!";
    case "mother":
      return `As atividades para sua mãe${named} estão prontas!`;
    case "father":
      return `As atividades para seu pai${named} estão prontas!`;
    case "grandparents":
      return `As atividades para seus avós${named} estão prontas!`;
    case "other":
      return quiz.personName
        ? `As atividades para ${quiz.personName} estão prontas!`
        : "As atividades para essa pessoa estão prontas!";
  }
}

export default function AtividadesHero() {
  const quiz = useActivitiesQuiz();
  const isProfessional = quiz?.relationship === "patients";

  return (
    <div className={styles.page}>
      <section className={styles.hero} aria-labelledby="hero-title">
        <div className={styles.decorativeGlow} aria-hidden="true" />
        <div className={styles.content}>
          <p className={styles.opening}>
            {getPersonalizedOpening(quiz)}
          </p>

          <h1 id="hero-title" className={styles.title}>
            <span className={styles.titleCount}>+100 FOLHAS</span>
            <span className={styles.titleProduct}>DE ATIVIDADES<br /><span>BILATERAIS</span></span>
          </h1>

          <p className={styles.subtitle}>
            {isProfessional ? (
              <>
                Atividades bilaterais para selecionar e adaptar ao trabalho com <span>pacientes</span>.
                {quiz.ageLabel ? <> Faixa etária média informada: <span>{quiz.ageLabel.toLowerCase()}</span>.</> : null}
              </>
            ) : (
              <>Para exercitar a <span>coordenação motora</span> e estimular o <span>cérebro</span> na terceira idade.</>
            )}
          </p>

          <div className={styles.mockupSpace}>
            <Image
              className={styles.mockupImage}
              src="/mockup-idoso.webp"
              alt="Prévia das folhas de atividades bilaterais para imprimir"
              fill
              sizes="(max-width: 520px) 100vw, 620px"
              preload
            />
          </div>

          <p className={styles.description}>
            {isProfessional
              ? "Tenha mais de 100 folhas prontas para imprimir e escolha propostas com movimentos bilaterais, atenção e coordenação de acordo com os objetivos do atendimento."
              : "Você receberá mais de 100 folhas de exercícios bilaterais, com propostas que envolvem os dois lados do corpo e desafiam o cérebro com movimentos, atenção e coordenação."}
          </p>

          <a className={styles.cta} href="#oferta">
            {isProfessional ? "Ver recursos para minha prática" : "Quero conhecer a oferta"}
            <ArrowDown size={19} aria-hidden="true" />
          </a>
        </div>
      </section>
    </div>
  );
}
