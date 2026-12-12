/**
 * Lector de los CSV que exportan Strong y Hevy. Código puro: no lee BD ni escribe nada.
 * Formatos y reglas: `workflow/briefs/plan-fatiga-import.md` («Formatos reales», regla 8).
 */

export const MAX_BYTES = 4 * 1024 * 1024;
export const MAX_ROWS = 60_000;
export const MAX_WORKOUTS = 5_000;
const MAX_TITLE = 200;
const MAX_NAME = 200;
const MAX_NOTE = 2_000;
const LB_KG = 0.45359237;
const MI_M = 1609.344;

export type ImportSource = "strong" | "hevy";
export type ImportUnit = "kg" | "lb";
export type SetType = "normal" | "warmup" | "dropset" | "failure"; // mismos valores que workout_sets.set_type

export type ImportedSet = {
  /** 1, 2, 3… dentro del entreno, en el orden del archivo. */
  order: number;
  /** Nombre tal cual viene en el archivo. */
  exerciseName: string;
  setType: SetType;
  weightKg: number | null;
  reps: number | null;
  rpe: number | null;
  distanceM: number | null;
  seconds: number | null;
  /** Línea del archivo (la primera es la cabecera). */
  line: number;
};

export type ImportedWorkout = {
  /** Hora local del archivo truncada al minuto, `YYYY-MM-DD HH:MM` (para `timestamp` sin zona). */
  startedAt: string;
  title: string;
  durationS: number | null;
  note: string | null;
  sets: ImportedSet[];
};

export type RowIssue = { line: number; reason: string };

export type ParseResult =
  | {
      ok: true;
      source: ImportSource;
      /** Unidad con la que se leyeron los pesos; null = el archivo no lo dice y hay que preguntar. */
      unit: ImportUnit | null;
      /** true si la unidad sale del propio archivo (entonces `opts.unit` no se usa). */
      unitInFile: boolean;
      workouts: ImportedWorkout[];
      /** Filas que no entran. */
      skipped: RowIssue[];
      /** Filas que entran con algún dato vaciado. */
      warnings: RowIssue[];
    }
  | { ok: false; error: "vacio" | "no-reconocido" | "grande" | "filas" | "entrenos"; message: string };

const MESSAGES = {
  vacio: "El archivo está vacío.",
  "no-reconocido": "No parece un archivo de Strong ni de Hevy. Expórtalo desde la app (CSV) y vuelve a probar.",
  grande: "El archivo pasa de 4 MB. Exporta un periodo más corto.",
  filas: "El archivo tiene más de 60 000 filas. Exporta un periodo más corto.",
  entrenos: "El archivo tiene más de 5 000 entrenos. Exporta un periodo más corto."
} as const;

const fail = (error: keyof typeof MESSAGES): ParseResult => ({ ok: false, error, message: MESSAGES[error] });

/** CSV con comillas, comillas dobladas y saltos de línea dentro de comillas. Espera `\n` como fin de línea. */
function readCsv(text: string, delim: string) {
  const rows: { cells: string[]; line: number }[] = [];
  let cells: string[] = [];
  let cell = "";
  let quoted = false;
  let line = 1;
  let start = 1;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c !== '"') {
        cell += c;
        if (c === "\n") line++;
      } else if (text[i + 1] === '"') {
        cell += '"';
        i++;
      } else quoted = false;
    } else if (c === '"' && cell === "") quoted = true;
    else if (c === delim) {
      cells.push(cell);
      cell = "";
    } else if (c === "\n") {
      cells.push(cell);
      rows.push({ cells, line: start });
      cells = [];
      cell = "";
      start = ++line;
    } else cell += c;
  }
  if (cell || cells.length) {
    cells.push(cell);
    rows.push({ cells, line: start });
  }
  return rows;
}

const MONTHS: Record<string, number> = {
  jan: 1, ene: 1, feb: 2, mar: 3, apr: 4, abr: 4, may: 5, jun: 6,
  jul: 7, aug: 8, ago: 8, sep: 9, oct: 10, nov: 11, dec: 12, dic: 12
};
const pad = (n: number) => String(n).padStart(2, "0");
const AMPM = "(?: ?([ap])\\.? ?m\\.?)?";
const ISO = /^(\d{4})-(\d{1,2})-(\d{1,2})[ T](\d{1,2}):(\d{2})(?::[0-5]\d(?:\.\d+)?)?(?:Z|[+-]\d{2}:?\d{2})?$/;
const DAY_FIRST = new RegExp(`^(\\d{1,2}) ([a-z]+)\\.? (\\d{4}),? (\\d{1,2}):(\\d{2})(?::[0-5]\\d)?${AMPM}$`, "i");
const MONTH_FIRST = new RegExp(`^([a-z]+)\\.? (\\d{1,2}),? (\\d{4}),? (\\d{1,2}):(\\d{2})(?::[0-5]\\d)?${AMPM}$`, "i");

/**
 * Fecha y hora del archivo → `YYYY-MM-DD HH:MM`, truncando segundos (18:51:59 → 18:51). Null si no se entiende o no existe.
 * shortcut: una hora ISO con `Z` u offset se toma tal cual escrita (sin pasar a hora local); ni Strong ni Hevy la usan en sus exports.
 */
export function parseLocalMinute(raw: string): string | null {
  const t = raw.replace(/[\s  ]+/g, " ").trim();
  let y: number, mo: number, d: number, h: number, mi: number;
  let ap: string | undefined;
  let m: RegExpExecArray | null;
  if ((m = ISO.exec(t))) [y, mo, d, h, mi] = m.slice(1, 6).map(Number);
  else if ((m = DAY_FIRST.exec(t))) {
    [d, mo, y, h, mi] = [+m[1], MONTHS[m[2].toLowerCase().slice(0, 3)], +m[3], +m[4], +m[5]];
    ap = m[6];
  } else if ((m = MONTH_FIRST.exec(t))) {
    [mo, d, y, h, mi] = [MONTHS[m[1].toLowerCase().slice(0, 3)], +m[2], +m[3], +m[4], +m[5]];
    ap = m[6];
  } else return null;
  if (!mo || mi > 59 || y < 1990 || y > 2099) return null; // rango del CHECK de workouts.started_at
  if (ap) {
    if (h < 1 || h > 12) return null;
    h = (h % 12) + (ap.toLowerCase() === "p" ? 12 : 0);
  }
  if (h > 23) return null;
  const date = new Date(Date.UTC(y, mo - 1, d));
  if (date.getUTCFullYear() !== y || date.getUTCMonth() !== mo - 1 || date.getUTCDate() !== d) return null;
  return `${y}-${pad(mo)}-${pad(d)} ${pad(h)}:${pad(mi)}`;
}

const minutesOf = (s: string) =>
  Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10), +s.slice(11, 13), +s.slice(14, 16)) / 60_000;

/** «1h 43m», «38min», «45s» o segundos sueltos («600»). */
function durationSeconds(raw: string): number | null {
  const t = raw.trim().toLowerCase();
  if (/^\d+$/.test(t)) return Number(t);
  const h = /(\d+)\s*h/.exec(t);
  const m = /(\d+)\s*m/.exec(t);
  const s = /(\d+)\s*s/.exec(t);
  if (!h && !m && !s) return null;
  return (h ? +h[1] * 3600 : 0) + (m ? +m[1] * 60 : 0) + (s ? +s[1] : 0);
}

/** Número con punto o coma decimal; "" → null; cualquier otra cosa (texto, 0x10, 1e9) → NaN. */
function num(raw: string | undefined): number | null {
  const t = (raw ?? "").trim();
  if (!t) return null;
  return /^-?\d+([.,]\d+)?$/.test(t) ? Number(t.replace(",", ".")) : NaN;
}

const round2 = (n: number) => Math.round(n * 100) / 100;
/** Sin caracteres de control (Postgres rechaza \0) y recortado a `max` caracteres sin partir emojis. */
const text = (raw: string | undefined, max: number) =>
  Array.from((raw ?? "").replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "").trim())
    .slice(0, max)
    .join("")
    .trim();

export function parseWorkoutCsv(input: string, opts: { unit?: ImportUnit } = {}): ParseResult {
  if (new TextEncoder().encode(input).byteLength > MAX_BYTES) return fail("grande");
  const body = input.replace(/^﻿/, "").replace(/\r\n?/g, "\n");
  if (!body.trim()) return fail("vacio");

  const nl = body.indexOf("\n");
  const firstLine = nl < 0 ? body : body.slice(0, nl);
  const delim = firstLine.split(";").length > firstLine.split(",").length ? ";" : ",";
  const [head, ...rest] = readCsv(body, delim);
  const header = head.cells.map((h) => h.trim().toLowerCase());
  const has = (name: string) => header.includes(name);
  const colOf = (...names: string[]) => header.findIndex((h) => names.includes(h));

  let source: ImportSource;
  if (has("exercise_title") && has("start_time")) source = "hevy";
  else if (has("exercise name") && has("date") && has("set order")) source = "strong";
  else return fail("no-reconocido");

  const rows = rest.filter((r) => r.cells.some((c) => c.trim() !== ""));
  if (rows.length > MAX_ROWS) return fail("filas");

  // Unidad de peso y de distancia, por columnas.
  const kgCol = colOf("weight (kg)", "kg", "weight_kg");
  const lbCol = colOf("weight (lbs)", "weight (lb)", "lbs", "lb", "weight_lbs");
  const anyWeightCol = colOf("weight");
  const unitInFile = kgCol >= 0 || lbCol >= 0;
  const unit: ImportUnit | null = unitInFile ? (kgCol >= 0 ? "kg" : "lb") : (opts.unit ?? null);
  const mCol = colOf("distance (meters)", "distance (m)");
  const kmCol = colOf("distance (km)", "km", "distance_km");
  const miCol = colOf("distance (miles)", "mi.", "mi", "miles", "distance_miles");
  // Strong clásico: «Distance» va en km o millas según la misma preferencia que el peso.
  const plainDistCol = colOf("distance");

  const c = (name: string) => header.indexOf(name);
  const col =
    source === "strong"
      ? {
          start: c("date"), title: c("workout name"), duration: colOf("duration", "duration (sec)"),
          exercise: c("exercise name"), order: c("set order"), reps: c("reps"), rpe: c("rpe"),
          seconds: c("seconds"), note: c("workout notes"), end: -1, type: -1
        }
      : {
          start: c("start_time"), title: c("title"), duration: -1, exercise: c("exercise_title"), order: -1,
          reps: c("reps"), rpe: c("rpe"), seconds: c("duration_seconds"), note: c("description"),
          end: c("end_time"), type: c("set_type")
        };

  const skipped: RowIssue[] = [];
  const warnings: RowIssue[] = [];
  const byStart = new Map<string, ImportedWorkout>();

  for (const row of rows) {
    let cells = row.cells;
    // Strong antiguo: cada fila entera entre comillas, con los campos dentro.
    if (cells.length === 1 && header.length > 1 && cells[0].includes(delim)) cells = readCsv(cells[0], delim)[0].cells;
    const line = row.line;
    if (cells.length < header.length) {
      skipped.push({ line, reason: "Faltan columnas" });
      continue;
    }
    const at = (i: number) => (i >= 0 ? cells[i] : undefined);

    let setType: SetType = "normal";
    if (source === "strong") {
      const o = (at(col.order) ?? "").trim().toLowerCase();
      if (o === "rest timer" || o === "note") continue; // no son series
      setType = o === "w" ? "warmup" : o === "d" ? "dropset" : o === "f" ? "failure" : "normal";
    } else {
      const t = (at(col.type) ?? "").trim().toLowerCase();
      if (t === "warmup" || t === "dropset" || t === "failure") setType = t;
    }

    const startedAt = parseLocalMinute(at(col.start) ?? "");
    if (!startedAt) {
      skipped.push({ line, reason: "Fecha no válida" });
      continue;
    }
    const exerciseName = text(at(col.exercise), MAX_NAME);
    if (!exerciseName) {
      skipped.push({ line, reason: "Sin nombre de ejercicio" });
      continue;
    }

    /** 0 o vacío → null sin aviso; fuera de [min, max] o no numérico → null con aviso. */
    const checked = (v: number | null, min: number, max: number, label: string) => {
      if (v === null || v === 0) return null;
      if (v >= min && v <= max) return v;
      warnings.push({ line, reason: `${label}: valor no válido, se guarda vacío` });
      return null;
    };

    let weight: number | null;
    const kg = num(at(kgCol));
    const lb = num(at(lbCol));
    if (kg) weight = kg;
    else if (lb) weight = lb * LB_KG;
    else if (anyWeightCol >= 0 && unit) weight = (num(at(anyWeightCol)) ?? 0) * (unit === "lb" ? LB_KG : 1);
    else weight = null;
    const weightKg = checked(weight === null ? null : round2(weight), 0, 1000, "Peso");

    let dist: number | null = null;
    const m = num(at(mCol));
    const km = num(at(kmCol));
    const mi = num(at(miCol));
    const plain = num(at(plainDistCol));
    if (m) dist = m;
    else if (km) dist = km * 1000;
    else if (mi) dist = mi * MI_M;
    else if (plain && unit) dist = plain * (unit === "lb" ? MI_M : 1000);
    const distanceM = checked(dist === null ? null : Math.round(dist), 0, 1_000_000, "Distancia");

    const repsRaw = num(at(col.reps));
    const reps = checked(repsRaw === null ? null : Math.round(repsRaw), 0, 1_000, "Repeticiones");
    const rpe = checked(num(at(col.rpe)), 1, 10, "Esfuerzo (RPE)");
    const secondsRaw = num(at(col.seconds));
    const seconds = checked(secondsRaw === null ? null : Math.round(secondsRaw), 0, 86_400, "Tiempo");

    let w = byStart.get(startedAt);
    if (!w) {
      let durationS: number | null = null;
      if (col.duration >= 0) durationS = durationSeconds(at(col.duration) ?? "");
      else {
        const end = parseLocalMinute(at(col.end) ?? "");
        if (end && end >= startedAt) durationS = (minutesOf(end) - minutesOf(startedAt)) * 60;
      }
      durationS = checked(durationS, 0, 604_800, "Duración"); // tope del CHECK de workouts.duration_s

      w = { startedAt, title: text(at(col.title), MAX_TITLE), durationS, note: null, sets: [] };
      byStart.set(startedAt, w);
      if (byStart.size > MAX_WORKOUTS) return fail("entrenos");
    }
    if (!w.note) w.note = text(at(col.note), MAX_NOTE) || null;
    w.sets.push({ order: w.sets.length + 1, exerciseName, setType, weightKg, reps, rpe, distanceM, seconds, line });
  }

  const workouts = [...byStart.values()].sort((a, b) => (a.startedAt < b.startedAt ? -1 : 1));
  return { ok: true, source, unit, unitInFile, workouts, skipped, warnings };
}
