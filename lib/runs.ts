import type { Tx } from "@/lib/db";
import type { Run } from "@/lib/types";
import { isoDate } from "@/lib/dates";

/**
 * Consultas de `runs` (carreras, varias por día). La app conecta con BYPASSRLS: quien llama
 * comprueba `canSeeAthlete` sobre el `athlete_id` de la fila guardada (ver `app/api/runs/**`).
 */

type RunRow = {
  id: string;
  athlete_id: string;
  date: string;
  distance_km: string | number;
  duration_s: number;
  avg_hr: number | null;
  max_hr: number | null;
  rpe: number;
  z1_s: number | null;
  z2_s: number | null;
  z3_s: number | null;
  z4_s: number | null;
  z5_s: number | null;
  pain: boolean;
  pain_zone: string | null;
  pain_note: string | null;
  note: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
};

/** Lo que se escribe en una carrera (alta o edición completa tras fusionar). */
export type RunInput = {
  date: string;
  distanceKm: number;
  durationS: number;
  avgHr: number | null;
  maxHr: number | null;
  rpe: number;
  zones: Run["zones"];
  pain: boolean;
  painZone: string | null;
  painNote: string | null;
  note: string | null;
};

const COLUMNS = `id, athlete_id, date::text, distance_km, duration_s, avg_hr, max_hr, rpe,
  z1_s, z2_s, z3_s, z4_s, z5_s, pain, pain_zone, pain_note, note, created_by, created_at::text, updated_at::text`;

function mapRun(r: RunRow): Run {
  const z = [r.z1_s, r.z2_s, r.z3_s, r.z4_s, r.z5_s];
  return {
    id: r.id,
    athleteId: r.athlete_id,
    date: isoDate(r.date),
    distanceKm: Number(r.distance_km),
    durationS: r.duration_s,
    avgHr: r.avg_hr,
    maxHr: r.max_hr,
    rpe: r.rpe,
    zones: z.every((v) => v !== null) ? (z as [number, number, number, number, number]) : null,
    pain: r.pain,
    painZone: r.pain_zone,
    painNote: r.pain_note,
    note: r.note,
    createdBy: r.created_by,
    createdAt: r.created_at,
    updatedAt: r.updated_at
  };
}

/** Carreras de un deportista entre dos fechas (incluidas), por fecha y hora de alta. */
export async function runsBetween(tx: Tx, athleteId: string, from: string, to: string): Promise<Run[]> {
  const rows = await tx.unsafe<RunRow[]>(
    `select ${COLUMNS} from runs
     where athlete_id = $1 and date between $2::date and $3::date
     order by date asc, created_at asc`,
    [athleteId, from, to]
  );
  return rows.map(mapRun);
}

/** Una carrera por id (sin filtrar por deportista: el permiso se mira sobre la fila devuelta). */
export async function runById(tx: Tx, id: string): Promise<Run | null> {
  const rows = await tx.unsafe<RunRow[]>(`select ${COLUMNS} from runs where id = $1 limit 1`, [id]);
  return rows[0] ? mapRun(rows[0]) : null;
}

export async function insertRun(tx: Tx, athleteId: string, input: RunInput, createdBy: string | null): Promise<Run> {
  const z = input.zones ?? [null, null, null, null, null];
  const rows = await tx.unsafe<RunRow[]>(
    `insert into runs (
       athlete_id, date, distance_km, duration_s, avg_hr, max_hr, rpe,
       z1_s, z2_s, z3_s, z4_s, z5_s, pain, pain_zone, pain_note, note, created_by
     ) values ($1, $2::date, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17)
     returning ${COLUMNS}`,
    [
      athleteId,
      input.date,
      input.distanceKm,
      input.durationS,
      input.avgHr,
      input.maxHr,
      input.rpe,
      z[0],
      z[1],
      z[2],
      z[3],
      z[4],
      input.pain,
      input.painZone,
      input.painNote,
      input.note,
      createdBy
    ]
  );
  return mapRun(rows[0]);
}

/** Reescribe la carrera entera (el PATCH fusiona antes con la fila guardada). `athleteId` ata el update a su dueño. */
export async function updateRun(tx: Tx, id: string, athleteId: string, input: RunInput): Promise<Run | null> {
  const z = input.zones ?? [null, null, null, null, null];
  const rows = await tx.unsafe<RunRow[]>(
    `update runs set
       date = $3::date, distance_km = $4, duration_s = $5, avg_hr = $6, max_hr = $7, rpe = $8,
       z1_s = $9, z2_s = $10, z3_s = $11, z4_s = $12, z5_s = $13,
       pain = $14, pain_zone = $15, pain_note = $16, note = $17, updated_at = now()
     where id = $1 and athlete_id = $2
     returning ${COLUMNS}`,
    [
      id,
      athleteId,
      input.date,
      input.distanceKm,
      input.durationS,
      input.avgHr,
      input.maxHr,
      input.rpe,
      z[0],
      z[1],
      z[2],
      z[3],
      z[4],
      input.pain,
      input.painZone,
      input.painNote,
      input.note
    ]
  );
  return rows[0] ? mapRun(rows[0]) : null;
}

export async function deleteRun(tx: Tx, id: string, athleteId: string): Promise<boolean> {
  const rows = await tx.unsafe<{ id: string }[]>(`delete from runs where id = $1 and athlete_id = $2 returning id`, [id, athleteId]);
  return rows.length > 0;
}
