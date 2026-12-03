"use client";

import { Check } from "lucide-react";
import { useActivitiesQuiz } from "@/lib/atividades-bilaterais-quiz";
import styles from "./atividades-audience.module.css";

const familyGoals = [
  "Apoiar a coordenação motora com movimentos bilaterais",
  "Estimular o cérebro com desafios de atenção",
  "Ter mais de 100 folhas prontas para imprimir",
  "Praticar junto, respeitando o ritmo da pessoa idosa",
  "Variar as atividades de movimento no dia a dia",
];
const professionalGoals = [
  "Selecionar atividades bilaterais de acordo com os objetivos do atendimento",
  "Oferecer propostas impressas com diferentes desafios de coordenação e atenção",
  "Variar os recursos usados com pacientes idosos",
  "Adaptar cada folha ao perfil e ao ritmo de cada paciente",
  "Ter atividades prontas para escolher e imprimir",
];

export default function AtividadesAudience() {
  const quiz = useActivitiesQuiz();
  const isProfessional = quiz?.relationship === "patients";
  const goals = isProfessional ? professionalGoals : familyGoals;

  return (
    <section className={styles.section} aria-labelledby="audience-title">
      <div className={styles.content}>
        <h2 id="audience-title">
          {isProfessional ? "Este material pode apoiar sua atuação ao:" : "Este material é ideal para você que deseja:"}
        </h2>
        <ul className={styles.grid}>
          {goals.map((goal) => (
            <li className={styles.card} key={goal}>
              <span className={styles.check}><Check size={16} strokeWidth={3} aria-hidden="true" /></span>
              <span>{goal}</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
