import type { Metadata } from "next";
import "./secretonatalino/shinne.css";
import QuizFunnel from "./quiz-funnel";

export const metadata: Metadata = {
  title: "Crie sua música de Natal personalizada",
  description: "Transforme os nomes e as histórias da sua família em uma música especial de Natal.",
};

export default function Home() {
  return <QuizFunnel />;
}
