"use client";

import { ArrowLeftRight, BadgeCheck, Brain, Printer } from "lucide-react";
import { useActivitiesQuiz } from "@/lib/atividades-bilaterais-quiz";
import styles from "./atividades-benefits.module.css";

const benefits = [
  {
    icon: Printer,
    title: "Prontas para imprimir",
    description: "Mais de 100 folhas com atividades para imprimir e usar com facilidade.",
  },
  {
    icon: ArrowLeftRight,
    title: "Coordenação bilateral estimulada",
    description: "Propostas que envolvem os dois lados do corpo em movimentos coordenados.",
  },
  {
    icon: BadgeCheck,
    title: "Aplicação simples e prática",
    description: "Escolha uma folha, imprima e pratique com a pessoa idosa no ritmo dela.",
  },
  {
    icon: Brain,
    title: "Movimento e estímulo cognitivo",
    description: "Atividades com movimento, atenção e coordenação para exercitar o cérebro.",
  },
];

export default function AtividadesBenefits() {
  const quiz = useActivitiesQuiz();
  const isProfessional = quiz?.relationship === "patients";

  return (
    <section className={styles.section} aria-labelledby="benefits-title">
      <div className={styles.content}>
        <h2 id="benefits-title">
          {isProfessional ? "Como o material pode apoiar sua prática:" : "O que os exercícios bilaterais oferecem:"}
        </h2>

        <div className={styles.grid}>
          {benefits.map(({ icon: Icon, title, description }) => (
            <article className={styles.card} key={title}>
              <Icon className={styles.icon} size={25} strokeWidth={2.2} aria-hidden="true" />
              <div>
                <h3>{title}</h3>
                <p>
                  {isProfessional && title === "Aplicação simples e prática"
                    ? "Escolha as folhas que fazem sentido para os objetivos do atendimento e adapte a condução a cada paciente."
                    : isProfessional && title === "Prontas para imprimir"
                      ? "Mais de 100 folhas para selecionar, imprimir e usar como recurso complementar."
                      : description}
                </p>
              </div>
            </article>
          ))}
        </div>

        <a className={styles.cta} href="#oferta">Quero os exercícios agora</a>
      </div>
    </section>
  );
}
