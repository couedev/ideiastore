export type MusicQuizInput = { names: string[]; details: string[]; familyName: string };

export function parseMusicQuizInput(body: unknown): { ok: true; value: MusicQuizInput } | { ok: false; error: string } {
  if (!body || typeof body !== "object") return { ok: false, error: "Dados do quiz inválidos." };
  const candidate = body as { names?: unknown; details?: unknown; familyName?: unknown };
  if (!Array.isArray(candidate.names) || !Array.isArray(candidate.details)
    || candidate.names.length < 1 || candidate.names.length > 12
    || candidate.details.length !== candidate.names.length
    || !candidate.names.every((name) => typeof name === "string")
    || !candidate.details.every((detail) => typeof detail === "string")) {
    return { ok: false, error: "Informe de 1 a 12 pessoas e os detalhes dos demais integrantes." };
  }

  const clean = (value: string) => value.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim();
  const names = (candidate.names as string[]).map(clean);
  const details = (candidate.details as string[]).map(clean);
  const familyName = typeof candidate.familyName === "string" ? clean(candidate.familyName) : "";
  if (names.some((name) => !name || name.length > 60)
    || details[0].length > 280
    || details.slice(1).some((detail) => !detail || detail.length > 280)
    || familyName.length > 80) {
    return { ok: false, error: "Confira os nomes e os detalhes da família." };
  }

  details[0] = "";
  return { ok: true, value: { names, details, familyName } };
}
