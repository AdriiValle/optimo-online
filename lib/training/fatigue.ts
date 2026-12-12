/**
 * Fatiga por músculo: cuánto lleva cargado cada músculo según los últimos 10 días.
 * Solo funciones puras: no lee BD ni la hora; recibe los datos y la fecha de hoy (`YYYY-MM-DD`).
 *
 * Reglas (plan `workflow/briefs/plan-fatiga-import.md`, «Decidido» 1–5):
 * 1. Cuenta el plan de días pasados (como hecho), las carreras y las series importadas. Hoy solo cuenta
 *    si hay algo registrado hoy (RPE del diario, carrera o serie importada). El futuro no cuenta. Un día
 *    con entreno de fuerza importado no suma la sesión del plan (gana lo real), pero sí el partido.
 * 2. Unidad: serie efectiva. Principal 1, secundario 0,5. `ninguno` 0, `activacion` media serie.
 *    Series del bloque: «N series/serie/vez» manda; si no, `N×M` → N; si no, 1; las líneas suman;
 *    `/ pierna` y `/ lado` no multiplican.
 * 3. Esfuerzo (fuerza): RPE ÷ 7 acotado a 0,5–1,4; sin RPE, 1. Plan: RPE del diario de ese día.
 * 4. Carrera y partido: minutos × RPE ÷ 60 (sin el factor de la regla 3). Partido sin RPE: 90 min a 7.
 *    Cardio importado sin RPE: esfuerzo 5. Carrera con RPE 0 suma 0.
 * 5. Cada día se queda el 63 % del anterior; 15 series equivalentes = 100 % (tope).
 */
import protocolsJson from "../plan-data/protocols.json";
import { daysBetweenIso, type IsoDate } from "../run-analysis";
import type { DayPlanBlock, Protocol } from "../types";
import { MUSCLES, type ExerciseKind, type ExerciseMuscles, type MuscleId } from "./muscles";

// ---------------------------------------------------------------------------
// Constantes (todas aquí, con nombre)
// ---------------------------------------------------------------------------

/** Parte de la carga que queda de un día al siguiente (vida media ≈ 36 h). */
export const DAILY_RETAIN = 0.63;
/** Días que mira el cálculo, hoy incluido. */
export const WINDOW_DAYS = 10;
/** Series equivalentes que valen 100 %. */
export const FULL_SETS = 15;
/** Peso del músculo secundario. */
export const ASSIST_WEIGHT = 0.5;
/** Cuánto vale una serie según el tipo de ejercicio. */
export const KIND_FACTOR: Record<ExerciseKind, number> = { fuerza: 1, activacion: 0.5, cardio: 1, ninguno: 0 };
/** Esfuerzo de fuerza = RPE ÷ 7, entre estos límites. */
export const RPE_REF = 7;
export const EFFORT_MIN = 0.5;
export const EFFORT_MAX = 1.4;
export const MATCH_MINUTES = 90;
export const MATCH_DEFAULT_RPE = 7;
export const CARDIO_DEFAULT_RPE = 5;
/** Músculos de carrera y partido. */
export const RUN_MUSCLES: ExerciseMuscles = {
  kind: "cardio",
  main: ["cuadriceps", "isquios", "gemelo"],
  assist: ["gluteo", "aductores"]
};
/** Límites inferiores (%) de cada nivel. */
export const LEVEL_ALGO = 10;
export const LEVEL_CARGADO = 40;
export const LEVEL_MUY = 70;

// ---------------------------------------------------------------------------
// Tipos
// ---------------------------------------------------------------------------

export type FatiguePlanDay = { date: IsoDate; blocks: DayPlanBlock[]; matchOpponent?: string | null };
export type FatigueDiary = { date: IsoDate; rpe: number | null };
export type FatigueRun = { date: IsoDate; durationS: number; rpe: number };
export type FatigueImportedSet = {
  date: IsoDate;
  /** `null` = ejercicio sin emparejar: no suma a ningún músculo, pero el día cuenta como registrado. */
  muscles: ExerciseMuscles | null;
  warmup: boolean;
  rpe: number | null;
  seconds: number | null;
};
export type FatigueInput = {
  today: IsoDate;
  plans: FatiguePlanDay[];
  diaries: FatigueDiary[];
  runs: FatigueRun[];
  sets: FatigueImportedSet[];
};

export type LoadSource = "plan" | "carrera" | "partido" | "importado";
export type FatigueLevel = "sin_datos" | "descansado" | "algo" | "cargado" | "muy";

export const LEVEL_LABEL: Record<FatigueLevel, string> = {
  sin_datos: "Sin datos",
  descansado: "Descansado",
  algo: "Algo cargado",
  cargado: "Cargado",
  muy: "Muy cargado"
};

export type MuscleFatigue = {
  muscle: MuscleId;
  label: string;
  percent: number;
  level: FatigueLevel;
  /** Series equivalentes que quedan hoy (ya con la recuperación), 2 decimales. */
  sets: number;
  /** Último día que sumó carga a este músculo. */
  lastDay: IsoDate | null;
  /** De dónde sale la carga, de más a menos. */
  sources: LoadSource[];
};

export type FatigueResult = {
  hasData: boolean;
  muscles: MuscleFatigue[];
  summary: string;
  /** Registros que no se pudieron pasar a carga: ejercicio sin músculos o cardio sin duración. */
  skipped: number;
};

// ---------------------------------------------------------------------------
// Piezas
// ---------------------------------------------------------------------------

const PROTOCOLS = protocolsJson as Record<string, Protocol>;

export const protocolMuscles = (protocolId: string): ExerciseMuscles | null =>
  PROTOCOLS[protocolId]?.muscles ?? null;

const EXPLICIT_SETS = /(\d+)\s*(?:series|serie|veces|vez)\b/i;
const N_BY_M = /(\d+)\s*[×x]\s*\d/i;

/** Series de un texto de cantidad (regla 2). Vacío o sin número de series → 1. */
export function setsFromQty(qty: string | null | undefined): number {
  const lines = (qty ?? "").split(/\r?\n/).filter((l) => l.trim() !== "");
  if (lines.length === 0) return 1;
  return lines.reduce((sum, line) => {
    const m = EXPLICIT_SETS.exec(line) ?? N_BY_M.exec(line);
    return sum + (m ? Number(m[1]) : 1);
  }, 0);
}

/** Factor de esfuerzo de fuerza (regla 3). */
export function effortFactor(rpe: number | null | undefined): number {
  if (rpe == null || !Number.isFinite(rpe)) return 1;
  return Math.min(EFFORT_MAX, Math.max(EFFORT_MIN, rpe / RPE_REF));
}

/** Series equivalentes de minutos a un RPE (regla 4). */
export const timedSets = (minutes: number, rpe: number) => Math.max(0, (minutes * rpe) / 60);

export function levelFor(percent: number): FatigueLevel {
  if (percent >= LEVEL_MUY) return "muy";
  if (percent >= LEVEL_CARGADO) return "cargado";
  if (percent >= LEVEL_ALGO) return "algo";
  return "descansado";
}

// ---------------------------------------------------------------------------
// Cálculo
// ---------------------------------------------------------------------------

type Acc = { sets: number; lastDay: IsoDate | null; bySource: Map<LoadSource, number> };

export function computeFatigue(input: FatigueInput): FatigueResult {
  const { today } = input;
  const acc = new Map<MuscleId, Acc>(
    MUSCLES.map((m) => [m.id, { sets: 0, lastDay: null, bySource: new Map() }])
  );
  const ageOf = (date: IsoDate) => daysBetweenIso(date, today);
  const inWindow = (date: IsoDate) => {
    const age = ageOf(date);
    return age >= 0 && age < WINDOW_DAYS;
  };
  let hasData = false;
  let skipped = 0;

  const add = (date: IsoDate, muscles: ExerciseMuscles, amount: number, source: LoadSource) => {
    if (!(amount > 0)) return;
    const kept = amount * DAILY_RETAIN ** ageOf(date);
    const put = (id: MuscleId, w: number) => {
      const a = acc.get(id)!;
      a.sets += w;
      a.bySource.set(source, (a.bySource.get(source) ?? 0) + w);
      if (a.lastDay === null || date > a.lastDay) a.lastDay = date;
    };
    for (const id of muscles.main) put(id, kept);
    for (const id of muscles.assist) put(id, kept * ASSIST_WEIGHT);
  };

  const diaryRpe = new Map<IsoDate, number>();
  for (const d of input.diaries) {
    if (d.rpe == null || !inWindow(d.date)) continue;
    diaryRpe.set(d.date, d.rpe);
    hasData = true;
  }
  const runs = input.runs.filter((r) => inWindow(r.date));
  const sets = input.sets.filter((s) => inWindow(s.date));
  const registeredToday =
    diaryRpe.has(today) || runs.some((r) => r.date === today) || sets.some((s) => s.date === today);
  const importedStrengthDays = new Set(sets.filter((s) => s.muscles?.kind !== "cardio").map((s) => s.date));

  for (const day of input.plans) {
    if (!inWindow(day.date) || (day.date === today && !registeredToday)) continue;
    const hasMatch = day.matchOpponent != null || day.blocks.some((b) => b.kind === "match");
    if (day.blocks.length > 0 || hasMatch) hasData = true;
    const rpe = diaryRpe.get(day.date) ?? null;
    if (hasMatch) add(day.date, RUN_MUSCLES, timedSets(MATCH_MINUTES, rpe ?? MATCH_DEFAULT_RPE), "partido");
    if (importedStrengthDays.has(day.date)) continue;
    for (const b of day.blocks) {
      if (b.kind !== "protocol") continue;
      const m = protocolMuscles(b.protocolId);
      if (!m) {
        skipped++;
        continue;
      }
      add(day.date, m, setsFromQty(b.qty) * KIND_FACTOR[m.kind] * effortFactor(rpe), "plan");
    }
  }

  for (const r of runs) {
    hasData = true;
    add(r.date, RUN_MUSCLES, timedSets(r.durationS / 60, r.rpe), "carrera");
  }

  for (const s of sets) {
    hasData = true;
    if (s.warmup) continue;
    const cardio = s.muscles?.kind === "cardio";
    if (!s.muscles || (cardio && !(s.seconds != null && s.seconds > 0))) {
      skipped++;
      continue;
    }
    const amount = cardio
      ? timedSets(s.seconds! / 60, s.rpe ?? CARDIO_DEFAULT_RPE)
      : KIND_FACTOR[s.muscles.kind] * effortFactor(s.rpe);
    add(s.date, s.muscles, amount, "importado");
  }

  const muscles: MuscleFatigue[] = MUSCLES.map(({ id, label }) => {
    const a = acc.get(id)!;
    const percent = hasData ? Math.min(100, Math.round((a.sets / FULL_SETS) * 100)) : 0;
    return {
      muscle: id,
      label,
      percent,
      level: hasData ? levelFor(percent) : "sin_datos",
      sets: Math.round(a.sets * 100) / 100,
      lastDay: a.lastDay,
      sources: [...a.bySource.entries()].sort((x, y) => y[1] - x[1]).map(([src]) => src)
    };
  });

  return { hasData, muscles, summary: summarize(hasData, muscles), skipped };
}

/** «a, b y c»; «e» ante palabra que suena «i» (glúteo e isquios). */
function joinEs(words: string[]): string {
  if (words.length <= 1) return words.join("");
  const last = words[words.length - 1];
  const and = /^h?i(?![aeo])/i.test(last) ? "e" : "y";
  return `${words.slice(0, -1).join(", ")} ${and} ${last}`;
}

/** Frase corta para la persona: los músculos del nivel más alto (hasta 3). */
function summarize(hasData: boolean, muscles: MuscleFatigue[]): string {
  if (!hasData) return "Sin datos todavía.";
  const loaded = muscles.filter((m) => m.percent >= LEVEL_ALGO).sort((a, b) => b.percent - a.percent);
  if (loaded.length === 0) return "Descansado: ningún músculo cargado.";
  const top = loaded.filter((m) => m.level === loaded[0].level).slice(0, 3);
  return `Más cargado: ${joinEs(top.map((m) => m.label.toLowerCase()))}.`;
}
