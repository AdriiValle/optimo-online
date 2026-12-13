import type { Tx } from "@/lib/db";
import { CATALOG, matchExercise, suggestExercises } from "./import/catalog";
import type { ParseResult, RowIssue } from "./import/parse";

/**
 * Entrenos importados de Strong y Hevy (`workouts`, `workout_sets`). Reglas 8–10 de
 * `workflow/briefs/plan-fatiga-import.md`. La app conecta con BYPASSRLS: quien llama comprueba
 * `canSeeAthlete` (ver `app/api/athletes/[id]/workouts/**`).
 */

export const PAGE_SIZE = 20;
/** Filas saltadas y avisos que viajan a la pantalla (el resto solo se cuenta). */
const MAX_ISSUES = 50;

type Parsed = Extract<ParseResult, { ok: true }>;

const CATALOG_NAME = new Map(CATALOG.map((e) => [e.id, e.name]));
export const isCatalogId = (v: unknown): v is string => typeof v === "string" && CATALOG_NAME.has(v);
export const catalogOptions = () =>
  CATALOG.map((e) => ({ id: e.id, name: e.name })).sort((a, b) => a.name.localeCompare(b.name, "es"));

/** Emparejado por nombre del archivo: `null` = sin músculos. */
export type ExerciseMapping = Record<string, string | null>;

export type ExerciseMatch = {
  name: string;
  sets: number;
  exerciseId: string | null;
  /** `antes`: lo eligió en otra importación; `nombre`: alias exacto; null: falta elegir. */
  how: "antes" | "nombre" | null;
  suggestions: string[];
};

export type ImportPreview = {
  source: Parsed["source"];
  unit: Parsed["unit"];
  unitInFile: boolean;
  workouts: number;
  sets: number;
  from: string | null;
  to: string | null;
  /** Entrenos que ya estaban (mismo minuto): no se tocan. */
  existing: number;
  skipped: RowIssue[];
  skippedCount: number;
  warnings: RowIssue[];
  warningsCount: number;
  exercises: ExerciseMatch[];
};

const startedKeys = (p: Parsed) => p.workouts.map((w) => w.startedAt);

async function existingStarts(tx: Tx, athleteId: string, starts: string[]): Promise<Set<string>> {
  if (!starts.length) return new Set();
  const rows = await tx.unsafe<{ s: string }[]>(
    `select to_char(started_at, 'YYYY-MM-DD HH24:MI') as s from workouts
     where athlete_id = $1 and started_at = any($2::text[]::timestamp[])`,
    [athleteId, starts]
  );
  return new Set(rows.map((r) => r.s));
}

/** Lo que este deportista ya emparejó antes, por nombre tal cual (el más reciente gana). */
async function rememberedMatches(tx: Tx, athleteId: string, names: string[]): Promise<Map<string, string>> {
  if (!names.length) return new Map();
  const rows = await tx.unsafe<{ exercise_name: string; exercise_id: string }[]>(
    `select distinct on (s.exercise_name) s.exercise_name, s.exercise_id
     from workout_sets s join workouts w on w.id = s.workout_id
     where s.athlete_id = $1 and s.exercise_id is not null and s.exercise_name = any($2::text[])
     order by s.exercise_name, w.created_at desc`,
    [athleteId, names]
  );
  return new Map(rows.filter((r) => isCatalogId(r.exercise_id)).map((r) => [r.exercise_name, r.exercise_id]));
}

function exerciseCounts(p: Parsed): Map<string, number> {
  const counts = new Map<string, number>();
  for (const w of p.workouts) for (const s of w.sets) counts.set(s.exerciseName, (counts.get(s.exerciseName) ?? 0) + 1);
  return counts;
}

/** Emparejado automático (regla 9): primero lo ya elegido por este deportista, luego el alias exacto. */
async function autoMatches(tx: Tx, athleteId: string, p: Parsed): Promise<ExerciseMatch[]> {
  const counts = exerciseCounts(p);
  const remembered = await rememberedMatches(tx, athleteId, [...counts.keys()]);
  return [...counts].map(([name, sets]) => {
    const before = remembered.get(name);
    const byName = before ? null : matchExercise(name);
    return {
      name,
      sets,
      exerciseId: before ?? byName?.id ?? null,
      how: before ? "antes" : byName ? "nombre" : null,
      suggestions: before || byName ? [] : suggestExercises(name).map((e) => e.id)
    };
  });
}

/** Vista previa: no escribe nada. */
export async function previewImport(tx: Tx, athleteId: string, p: Parsed): Promise<ImportPreview> {
  const starts = startedKeys(p).sort();
  const existing = await existingStarts(tx, athleteId, starts);
  const exercises = await autoMatches(tx, athleteId, p);
  return {
    source: p.source,
    unit: p.unit,
    unitInFile: p.unitInFile,
    workouts: p.workouts.length,
    sets: p.workouts.reduce((n, w) => n + w.sets.length, 0),
    from: starts[0] ?? null,
    to: starts.at(-1) ?? null,
    existing: existing.size,
    skipped: p.skipped.slice(0, MAX_ISSUES),
    skippedCount: p.skipped.length,
    warnings: p.warnings.slice(0, MAX_ISSUES),
    warningsCount: p.warnings.length,
    // Sin emparejar primero; dentro, los que más series tienen.
    exercises: exercises.sort((a, b) => Number(!!a.how) - Number(!!b.how) || b.sets - a.sets)
  };
}

export type ImportResult = { importId: string; inserted: number; existing: number; sets: number };

/**
 * Guarda en una transacción (regla 8): `INSERT … ON CONFLICT DO NOTHING RETURNING` y series solo de
 * los entrenos devueltos. Un entreno que ya estaba no se toca. `mapping` manda sobre lo automático.
 */
export async function importWorkouts(
  tx: Tx,
  athleteId: string,
  accountId: string | null,
  p: Parsed,
  mapping: ExerciseMapping
): Promise<ImportResult> {
  const importId = crypto.randomUUID();
  // Orden fijo por inicio: dos importaciones a la vez bloquean las mismas claves en el mismo orden.
  const workouts = [...p.workouts].sort((a, b) => (a.startedAt < b.startedAt ? -1 : 1));
  if (!workouts.length) return { importId, inserted: 0, existing: 0, sets: 0 };

  const auto = new Map((await autoMatches(tx, athleteId, p)).map((m) => [m.name, m.exerciseId]));
  const idFor = (name: string) => (Object.hasOwn(mapping, name) ? mapping[name] : auto.get(name)) ?? null;

  const rows = await tx.unsafe<{ id: string; s: string }[]>(
    `insert into workouts (athlete_id, source, started_at, title, duration_s, note, import_id, created_by)
     select $1, $2, u.s::timestamp, u.t, u.d, u.n, $3, $4
     -- text[] y cast en SQL: con ::timestamp[] postgres.js pasa el texto por new Date() (hora del servidor → UTC).
     from unnest($5::text[], $6::text[], $7::int[], $8::text[]) as u(s, t, d, n)
     on conflict (athlete_id, started_at) do nothing
     returning id, to_char(started_at, 'YYYY-MM-DD HH24:MI') as s`,
    [
      athleteId,
      p.source,
      importId,
      accountId,
      workouts.map((w) => w.startedAt),
      workouts.map((w) => w.title),
      workouts.map((w) => w.durationS),
      workouts.map((w) => w.note)
    ]
  );
  const newId = new Map(rows.map((r) => [r.s, r.id]));

  const sets = workouts.flatMap((w) => {
    const id = newId.get(w.startedAt);
    return id ? w.sets.map((s) => ({ ...s, workoutId: id })) : [];
  });
  if (sets.length) {
    await tx.unsafe(
      `insert into workout_sets (workout_id, athlete_id, position, exercise_name, exercise_id, set_type,
         weight_kg, reps, rpe, distance_m, duration_s)
       select u.w, $1, u.p, u.n, u.e, u.t, u.kg, u.r, u.rpe, u.m, u.sec
       from unnest($2::uuid[], $3::int[], $4::text[], $5::text[], $6::text[], $7::numeric[], $8::int[],
         $9::numeric[], $10::numeric[], $11::int[]) as u(w, p, n, e, t, kg, r, rpe, m, sec)`,
      [
        athleteId,
        sets.map((s) => s.workoutId),
        sets.map((s) => s.order),
        sets.map((s) => s.exerciseName),
        sets.map((s) => idFor(s.exerciseName)),
        sets.map((s) => s.setType),
        // numeric(7,2): se redondea aquí para que lb → kg no deje decimales largos.
        sets.map((s) => (s.weightKg === null ? null : Math.round(s.weightKg * 100) / 100)),
        sets.map((s) => s.reps),
        sets.map((s) => s.rpe),
        sets.map((s) => (s.distanceM === null ? null : Math.round(s.distanceM * 100) / 100)),
        sets.map((s) => s.seconds)
      ]
    );
  }
  return { importId, inserted: rows.length, existing: workouts.length - rows.length, sets: sets.length };
}

/** Quita una importación entera (las series caen en cascada). Devuelve cuántos entrenos quitó. */
export async function deleteImport(tx: Tx, athleteId: string, importId: string): Promise<number> {
  const rows = await tx.unsafe(`delete from workouts where athlete_id = $1 and import_id = $2 returning id`, [
    athleteId,
    importId
  ]);
  return rows.length;
}

export type WorkoutSetView = {
  exercise: string;
  /** Nombre del catálogo si está emparejado y distinto del original. */
  matched: string | null;
  setType: string;
  weightKg: number | null;
  reps: number | null;
  rpe: number | null;
  distanceM: number | null;
  seconds: number | null;
};

export type WorkoutView = {
  id: string;
  startedAt: string;
  source: "strong" | "hevy";
  title: string;
  durationS: number | null;
  importId: string;
  sets: WorkoutSetView[];
};

export type ImportSummary = { importId: string; source: "strong" | "hevy"; createdAt: string; workouts: number; from: string; to: string };

export type HistoryPage = { workouts: WorkoutView[]; hasMore: boolean; imports: ImportSummary[] };

const num = (v: string | number | null) => (v === null ? null : Number(v));

/** Página `page` (desde 0) del historial, del más reciente al más antiguo, con sus series. */
export async function workoutHistory(tx: Tx, athleteId: string, page: number): Promise<HistoryPage> {
  const list = await tx.unsafe<
    { id: string; s: string; source: "strong" | "hevy"; title: string; duration_s: number | null; import_id: string }[]
  >(
    `select id, to_char(started_at, 'YYYY-MM-DD HH24:MI') as s, source, title, duration_s, import_id
     from workouts where athlete_id = $1 order by started_at desc limit $2 offset $3`,
    [athleteId, PAGE_SIZE + 1, page * PAGE_SIZE]
  );
  const shown = list.slice(0, PAGE_SIZE);
  const setRows = shown.length
    ? await tx.unsafe<
        {
          workout_id: string;
          exercise_name: string;
          exercise_id: string | null;
          set_type: string;
          weight_kg: string | null;
          reps: number | null;
          rpe: string | null;
          distance_m: string | null;
          duration_s: number | null;
        }[]
      >(
        `select workout_id, exercise_name, exercise_id, set_type, weight_kg, reps, rpe, distance_m, duration_s
         from workout_sets where athlete_id = $1 and workout_id = any($2::uuid[]) order by workout_id, position`,
        [athleteId, shown.map((w) => w.id)]
      )
    : [];
  const imports =
    page === 0
      ? await tx.unsafe<{ import_id: string; source: "strong" | "hevy"; c: string; n: number; f: string; t: string }[]>(
          `select import_id, min(source) as source, min(created_at)::text as c, count(*)::int as n,
             to_char(min(started_at), 'YYYY-MM-DD') as f, to_char(max(started_at), 'YYYY-MM-DD') as t
           from workouts where athlete_id = $1 group by import_id order by min(created_at) desc`,
          [athleteId]
        )
      : [];

  const byWorkout = new Map<string, WorkoutSetView[]>();
  for (const r of setRows) {
    const matched = r.exercise_id ? CATALOG_NAME.get(r.exercise_id) ?? null : null;
    const list = byWorkout.get(r.workout_id) ?? [];
    list.push({
      exercise: r.exercise_name,
      matched: matched && matched !== r.exercise_name ? matched : null,
      setType: r.set_type,
      weightKg: num(r.weight_kg),
      reps: r.reps,
      rpe: num(r.rpe),
      distanceM: num(r.distance_m),
      seconds: r.duration_s
    });
    byWorkout.set(r.workout_id, list);
  }
  return {
    workouts: shown.map((w) => ({
      id: w.id,
      startedAt: w.s,
      source: w.source,
      title: w.title,
      durationS: w.duration_s,
      importId: w.import_id,
      sets: byWorkout.get(w.id) ?? []
    })),
    hasMore: list.length > PAGE_SIZE,
    imports: imports.map((i) => ({ importId: i.import_id, source: i.source, createdAt: i.c, workouts: i.n, from: i.f, to: i.t }))
  };
}
