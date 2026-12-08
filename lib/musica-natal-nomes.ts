export type LyricPerson = { nome: string; detalhe: string; observacao?: string };

export function personForLyrics(rawName: string, detail: string): LyricPerson {
  const value = rawName.trim();
  const separator = /,|\(|\s[–—-]\s/u.exec(value);
  if (!separator || separator.index === 0) return { nome: value, detalhe: detail };

  const nome = value.slice(0, separator.index).trim();
  const observacao = value.slice(separator.index + separator[0].length).replace(/\)+$/, "").trim();
  return {
    nome,
    detalhe: detail,
    ...(observacao ? { observacao } : {}),
  };
}

function normalizeForMatch(value: string) {
  return value.normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("pt-BR")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim()
    .replace(/\s+/g, " ");
}

export function missingNamesFromLyrics(names: string[], lyrics: string) {
  const normalizedLyrics = ` ${normalizeForMatch(lyrics)} `;
  return names.filter((name) => !normalizedLyrics.includes(` ${normalizeForMatch(name)} `));
}
