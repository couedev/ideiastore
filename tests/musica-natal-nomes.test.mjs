import assert from "node:assert/strict";
import test from "node:test";
import { missingNamesFromLyrics, personForLyrics } from "../lib/musica-natal-nomes.ts";

test("separa a observação do nome sem perder o detalhe", () => {
  assert.deepEqual(personForLyrics("Lia, nossa mãe", "Uma homenagem especial"), {
    nome: "Lia",
    detalhe: "Uma homenagem especial",
    observacao: "nossa mãe",
  });
  assert.deepEqual(personForLyrics("José Inácio", "Gosta de cantar"), {
    nome: "José Inácio",
    detalhe: "Gosta de cantar",
  });
});

test("confere os nomes citados sem exigir a observação como parte do nome", () => {
  const people = [personForLyrics("Lia, nossa mãe", ""), personForLyrics("Naír", "")];
  assert.deepEqual(missingNamesFromLyrics(people.map((person) => person.nome), "Naí rima com Natal; Lia vive em nossa memória."), ["Naír"]);
  assert.deepEqual(missingNamesFromLyrics(people.map((person) => person.nome), "Lia e Nair celebram o Natal."), []);
});

test("não confunde parte de uma palavra com o nome completo", () => {
  assert.deepEqual(missingNamesFromLyrics(["Ana Maria"], "Ana celebra com Maria."), ["Ana Maria"]);
});
