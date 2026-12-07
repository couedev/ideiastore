"use client";

import { useSyncExternalStore } from "react";

export const quizStorageKey = "atividades-bilaterais-quiz";

export const practiceAreas = [
  { value: "occupational-therapy", label: "Terapia ocupacional" },
  { value: "physiotherapy", label: "Fisioterapia" },
  { value: "psychology", label: "Psicologia ou neuropsicologia" },
  { value: "psychopedagogy", label: "Psicopedagogia" },
  { value: "elder-care", label: "Cuidados com idosos" },
  { value: "other", label: "Outra área" },
] as const;

export type PracticeArea = (typeof practiceAreas)[number]["value"];
export type AgeBand = "under60" | "60s" | "70s" | "80plus";
export type QuizRelationship = "patients" | "mother" | "father" | "grandparents" | "other" | "self";

export type SavedActivitiesQuiz = {
  relationship: QuizRelationship;
  ageBand?: AgeBand;
  ageLabel?: string;
  personName: string;
  familyName: string;
  practiceArea?: PracticeArea;
  practiceAreaLabel?: string;
};

export type ActivitiesQuizAnswers = Omit<SavedActivitiesQuiz, "personName" | "familyName"> & {
  personName?: string;
  familyName?: string;
};

export function formatFamilyName(value: string) {
  const name = value.trim();
  if (!name) return "";
  return /^fam[ií]lia\b/i.test(name) ? name : `família ${name}`;
}

function isRelationship(value: unknown): value is QuizRelationship {
  return value === "patients"
    || value === "mother"
    || value === "father"
    || value === "grandparents"
    || value === "other"
    || value === "self";
}

function isAgeBand(value: unknown): value is AgeBand {
  return value === "under60" || value === "60s" || value === "70s" || value === "80plus";
}

function isPracticeArea(value: unknown): value is PracticeArea {
  return typeof value === "string"
    && practiceAreas.some((area) => area.value === value);
}

function getQuizSnapshot() {
  try {
    return window.sessionStorage.getItem(quizStorageKey)
      ?? window.localStorage.getItem(quizStorageKey);
  } catch {
    return null;
  }
}

function subscribeToQuizChanges(onStoreChange: () => void) {
  window.addEventListener("storage", onStoreChange);
  window.addEventListener("atividades-bilaterais-quiz-change", onStoreChange);
  return () => {
    window.removeEventListener("storage", onStoreChange);
    window.removeEventListener("atividades-bilaterais-quiz-change", onStoreChange);
  };
}

function parseQuiz(rawData: string | null): SavedActivitiesQuiz | null {
  try {
    if (!rawData) return null;

    const value: unknown = JSON.parse(rawData);
    if (!value || typeof value !== "object") return null;

    const data = value as Record<string, unknown>;
    if (!isRelationship(data.relationship)) return null;

    return {
      relationship: data.relationship,
      ageBand: isAgeBand(data.ageBand) ? data.ageBand : undefined,
      ageLabel: typeof data.ageLabel === "string" ? data.ageLabel : undefined,
      personName: typeof data.personName === "string" ? data.personName.trim() : "",
      familyName: typeof data.familyName === "string" ? data.familyName.trim() : "",
      practiceArea: isPracticeArea(data.practiceArea) ? data.practiceArea : undefined,
      practiceAreaLabel: typeof data.practiceAreaLabel === "string" ? data.practiceAreaLabel : undefined,
    };
  } catch {
    return null;
  }
}

export function saveActivitiesQuiz(answers: ActivitiesQuizAnswers) {
  const serializedData = JSON.stringify({
    ...answers,
    personName: answers.personName?.trim() ?? "",
    familyName: answers.familyName?.trim() ?? "",
  });

  try {
    window.sessionStorage.setItem(quizStorageKey, serializedData);
  } catch {
    // O quiz segue para a oferta mesmo se o navegador bloquear o armazenamento da sessão.
  }

  try {
    window.localStorage.setItem(quizStorageKey, serializedData);
  } catch {
    // A sessão atual ainda pode usar a resposta salva no sessionStorage.
  }

  window.dispatchEvent(new Event("atividades-bilaterais-quiz-change"));
}

export function useActivitiesQuiz() {
  const snapshot = useSyncExternalStore(subscribeToQuizChanges, getQuizSnapshot, () => null);
  return parseQuiz(snapshot);
}
