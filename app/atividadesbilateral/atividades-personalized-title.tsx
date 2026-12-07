"use client";

import { formatFamilyName, useActivitiesQuiz } from "@/lib/atividades-bilaterais-quiz";

export default function AtividadesPersonalizedTitle() {
  const quiz = useActivitiesQuiz();
  const personName = quiz?.relationship === "patients" ? "" : quiz?.personName ?? "";
  const familyName = quiz?.relationship === "patients" ? "" : formatFamilyName(quiz?.familyName ?? "");
  const displayName = personName
    ? `${personName[0].toLocaleUpperCase("pt-BR")}${personName.slice(1)}`
    : "";
  const practiceArea = quiz?.relationship === "patients" ? quiz.practiceAreaLabel : undefined;

  return (
    <>
      <h3 id="variety-title">
        {practiceArea
          ? `Para sua atuação em ${practiceArea.toLowerCase()}`
          : familyName ? `Para a ${familyName}`
            : displayName ? `Personalizadas para ${displayName}` : "Personalizadas para você"}
      </h3>
      <p>
        {practiceArea
          ? "Explore as propostas e selecione as que combinam com os objetivos do atendimento."
          : familyName ? "Veja as propostas bilaterais que podem fazer parte da rotina da família."
            : displayName ? `Selecionamos essas atividades para ${displayName}.` : "Selecionamos essas atividades para você."}
      </p>
    </>
  );
}
