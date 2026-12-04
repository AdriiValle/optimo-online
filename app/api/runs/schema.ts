import { z } from "zod";
import { apiError, notFound } from "@/lib/errors";
import type { RunInput } from "@/lib/runs";

/**
 * Validación de carreras = los CHECK de `runs` (db/schema.sql, bloque «Francisco Gago»), para responder
 * 422 antes de que la BD lo rechace. RPE obligatorio; zonas: las 5 o ninguna y suma ≤ duración + 60 s.
 */

export const IsoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((v) => {
    const [y, m, d] = v.split("-").map(Number);
    const t = new Date(Date.UTC(y, m - 1, d));
    return t.getUTCFullYear() === y && t.getUTCMonth() === m - 1 && t.getUTCDate() === d;
  }, "Fecha no válida");

const Hr = z.number().int().min(30).max(240);
/** Texto opcional: recortado; vacío = null. */
const Text = (max: number) =>
  z
    .string()
    .max(max)
    .transform((v) => (v.trim() === "" ? null : v.trim()));

export const RunFields = z.object({
  date: IsoDate,
  /** numeric(6,2): se redondea a 2 decimales aquí para validar lo que se guardará. */
  distanceKm: z
    .number()
    .finite()
    .transform((v) => Math.round(v * 100) / 100)
    .pipe(z.number().gt(0).max(300)),
  durationS: z.number().int().min(1).max(86400),
  avgHr: Hr.nullable().optional(),
  maxHr: Hr.nullable().optional(),
  /** Obligatorio y no nulo: sin RPE la carrera no cargaría (sRPE). */
  rpe: z.number().int().min(0).max(10),
  zones: z.array(z.number().int().min(0).max(86400)).length(5).nullable().optional(),
  pain: z.boolean().optional(),
  painZone: Text(80).nullable().optional(),
  painNote: Text(2000).nullable().optional(),
  note: Text(2000).nullable().optional()
});

export const CreateSchema = RunFields.extend({ athleteId: z.string().uuid() }).strict();
/** PATCH: todo opcional; `athleteId` no se cambia (strict → 422). */
export const PatchSchema = RunFields.partial().strict();

export type RunFieldsIn = z.infer<typeof RunFields>;

/** Reglas entre campos, sobre la carrera ya completa. Devuelve el motivo o null. */
export function crossCheck(r: RunInput): { field: string; message: string } | null {
  if (r.avgHr !== null && r.maxHr !== null && r.maxHr < r.avgHr) {
    return { field: "maxHr", message: "La FC máxima no puede ser menor que la media" };
  }
  if (r.zones) {
    const sum = r.zones.reduce((a, b) => a + b, 0);
    if (sum > r.durationS + 60) {
      return { field: "zones", message: "El tiempo por zonas suma más que la duración" };
    }
  }
  return null;
}

export function toRunInput(d: Partial<RunFieldsIn>, base?: RunInput): RunInput | null {
  const pick = <K extends keyof RunInput>(k: K, v: RunInput[K] | undefined): RunInput[K] | undefined =>
    v !== undefined ? v : base?.[k];
  const date = pick("date", d.date);
  const distanceKm = pick("distanceKm", d.distanceKm);
  const durationS = pick("durationS", d.durationS);
  const rpe = pick("rpe", d.rpe);
  if (date === undefined || distanceKm === undefined || durationS === undefined || rpe === undefined) return null;
  return {
    date,
    distanceKm,
    durationS,
    rpe,
    avgHr: pick("avgHr", d.avgHr) ?? null,
    maxHr: pick("maxHr", d.maxHr) ?? null,
    zones: (pick("zones", d.zones as RunInput["zones"] | undefined) ?? null) as RunInput["zones"],
    pain: pick("pain", d.pain) ?? false,
    painZone: pick("painZone", d.painZone) ?? null,
    painNote: pick("painNote", d.painNote) ?? null,
    note: pick("note", d.note) ?? null
  };
}

export function crossError(issue: { field: string; message: string }) {
  return apiError(422, "VALIDATION_ERROR", issue.message, { fieldErrors: { [issue.field]: [issue.message] } });
}

/** Errores de Postgres que no son 500: CHECK → 422; FK (deportista inexistente) → 404. */
export function pgError(e: unknown) {
  const code = typeof e === "object" && e !== null ? (e as { code?: string }).code : undefined;
  if (code === "23514") return apiError(422, "VALIDATION_ERROR", "Invalid run");
  if (code === "23503") return notFound();
  return null;
}

export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
