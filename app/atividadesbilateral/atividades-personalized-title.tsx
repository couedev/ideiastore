"use client";

import { useActivitiesQuiz } from "@/lib/atividades-bilaterais-quiz";

export default function AtividadesPersonalizedTitle() {
  const quiz = useActivitiesQuiz();
  const personName = quiz?.relationship === "patients" ? "" : quiz?.personName ?? "";
  const displayName = personName
    ? `${personName[0].toLocaleUpperCase("pt-BR")}${personName.slice(1)}`
    : "";
  const practiceArea = quiz?.relationship === "patients" ? quiz.practiceAreaLabel : undefined;

  return (
    <>
      <h3 id="variety-title">
        {practiceArea
          ? `Para sua atuação em ${practiceArea.toLowerCase()}`
          : displayName ? `Personalizadas para ${displayName}` : "Personalizadas para você"}
      </h3>
      <p>
        {practiceArea
          ? "Explore as propostas e selecione as que combinam com os objetivos do atendimento."
          : displayName ? `Selecionamos essas atividades para ${displayName}.` : "Selecionamos essas atividades para você."}
      </p>
    </>
  );
}
