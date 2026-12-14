export type DayType = "rest" | "training" | "match";

/** Etiquetas de las sesiones del club en vacaciones (PLAN_CLUB_INVIERNO, calendar.ts). */
const CLUB_TAGS = ["RESIST.", "FUERZA", "INTERV."];

/** Tipo de día para las raciones: MD → partido; MD±n o entreno → entreno; libre / sin plan → descanso. */
export function dayTypeFromMdTag(mdTag: string | null | undefined): DayType {
  const tag = mdTag?.trim().toUpperCase().replace(/\s+/g, "") ?? "";
  if (tag === "MD") return "match";
  if (/^MD[+-]\d+$/.test(tag) || tag === "ENTRENO" || CLUB_TAGS.includes(tag)) return "training";
  return "rest";
}
