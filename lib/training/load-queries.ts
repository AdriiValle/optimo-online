/**
 * Lecturas para el mapa de músculos de la ficha: los últimos `WINDOW_DAYS` días hasta hoy.
 * Devuelve la entrada de `computeFatigue` (lib/training/fatigue.ts) tal cual; no calcula nada.
 */
import type { Tx } from "@/lib/db";
import type { RlsContext } from "@/lib/rls";
import { withRls } from "@/lib/rls";
import { addDays, dateKey, parseDateLocal } from "@/lib/dates";
import type { DayPlanBlock } from "@/lib/types";
import { CATALOG } from "./import/catalog";
import { WINDOW_DAYS, type FatigueImportedSet, type FatigueInput } from "./fatigue";

const MUSCLES_BY_ID = new Map(CATALOG.map((e) => [e.id, e.muscles]));

async function planDiaryRuns(tx: Tx, athleteId: string, from: string, to: string) {
  const plans = await tx<{ date: string; blocks: DayPlanBlock[] | null; match_opponent: string | null }[]>`
    select date::text, blocks, match_opponent from day_plans
    where athlete_id = ${athleteId} and date between ${from}::date and ${to}::date`;
  const diaries = await tx<{ date: string; rpe: number | null }[]>`
    select date::text, rpe from diaries
    where athlete_id = ${athleteId} and date between ${from}::date and ${to}::date`;
  const runs = await tx<{ date: string; duration_s: number; rpe: number }[]>`
    select date::text, duration_s, rpe from runs
    where athlete_id = ${athleteId} and date between ${from}::date and ${to}::date`;
  return {
    plans: plans.map((p) => ({ date: p.date, blocks: p.blocks ?? [], matchOpponent: p.match_opponent })),
    diaries: diaries.map((d) => ({ date: d.date, rpe: d.rpe })),
    runs: runs.map((r) => ({ date: r.date, durationS: r.duration_s, rpe: r.rpe }))
  };
}

async function importedSets(tx: Tx, athleteId: string, from: string, to: string): Promise<FatigueImportedSet[]> {
  const rows = await tx<{ date: string; exercise_id: string | null; set_type: string; rpe: string | null; duration_s: number | null }[]>`
    select w.started_at::date::text as date, s.exercise_id, s.set_type, s.rpe, s.duration_s
    from workout_sets s join workouts w on w.id = s.workout_id
    where w.athlete_id = ${athleteId} and w.started_at >= ${from}::date and w.started_at < ${to}::date + 1`;
  return rows.map((r) => ({
    date: r.date,
    muscles: (r.exercise_id && MUSCLES_BY_ID.get(r.exercise_id)) || null,
    warmup: r.set_type === "warmup",
    rpe: r.rpe === null ? null : Number(r.rpe),
    seconds: r.duration_s
  }));
}

/**
 * Datos del mapa. `null` si aún no existen las tablas de entrenos importados (error 42P01: localhost contra
 * una BD sin migrar): la ficha se abre igual y la tarjeta no sale. Cualquier otro error sube.
 */
export async function loadFatigueInput(ctx: RlsContext, athleteId: string, today: string): Promise<FatigueInput | null> {
  const from = dateKey(addDays(parseDateLocal(today), -(WINDOW_DAYS - 1)));
  const [base, sets] = await Promise.all([
    withRls(ctx, (tx) => planDiaryRuns(tx, athleteId, from, today)),
    withRls(ctx, (tx) => importedSets(tx, athleteId, from, today)).catch((e: unknown) => {
      if ((e as { code?: string })?.code === "42P01") return null;
      throw e;
    })
  ]);
  return sets === null ? null : { today, ...base, sets };
}
