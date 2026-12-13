/**
 * Catálogo de ejercicios para emparejar lo importado de Strong y Hevy (`lib/training/exercises.json`).
 * Automático solo por nombre exacto normalizado (regla 9 del plan); lo demás, sugerencias.
 */
import raw from "../exercises.json";
import type { CatalogExercise } from "../muscles";

export const CATALOG = raw as unknown as CatalogExercise[];

/** Minúsculas, sin tildes y sin signos: «Extensión de Pierna» → «extension de pierna». */
export const normalizeName = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

const BY_KEY = new Map<string, CatalogExercise>();
for (const e of CATALOG) {
  for (const n of [e.name, ...e.aliases]) {
    const k = normalizeName(n);
    if (!BY_KEY.has(k)) BY_KEY.set(k, e);
  }
}

/** Ejercicio cuyo nombre o alias coincide exacto tras normalizar; si no, null. */
export const matchExercise = (name: string): CatalogExercise | null => BY_KEY.get(normalizeName(name)) ?? null;

const STOP = new Set(["de", "del", "la", "el", "los", "las", "con", "a", "al", "en", "y", "the", "on", "with", "and", "of"]);
const words = (s: string) => normalizeName(s).split(" ").filter((w) => w && !STOP.has(w));

/** Hasta `limit` ejercicios con más palabras en común con `name` (empate: orden del catálogo). */
export function suggestExercises(name: string, limit = 3): CatalogExercise[] {
  const mine = new Set(words(name));
  if (!mine.size) return [];
  return CATALOG.map((e, i) => {
    let score = 0;
    for (const n of [e.name, ...e.aliases]) {
      const common = new Set(words(n).filter((w) => mine.has(w))).size;
      if (common > score) score = common;
    }
    return { e, i, score };
  })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score || a.i - b.i)
    .slice(0, limit)
    .map((x) => x.e);
}
