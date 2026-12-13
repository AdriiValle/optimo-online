import { NextResponse } from "next/server";
import { z } from "zod";
import { rlsFrom } from "@/lib/auth";
import { withRls } from "@/lib/rls";
import { apiError, notFound } from "@/lib/errors";
import { importWorkouts, isCatalogId, workoutHistory, type ExerciseMapping } from "@/lib/training/workouts";
import { guard, readUpload, type Params } from "./upload";

/**
 * Historial de entrenos importados. GET: página de 20 (`?page=0`). POST: guarda un CSV de Strong o Hevy
 * (`file`, `unit`, `mapping` JSON nombre → id del catálogo o null). BYPASSRLS: el permiso es `canSeeAthlete`.
 */

const Page = z.coerce.number().int().min(0).max(10_000);
const Mapping = z.record(
  z.string().max(200),
  z.string().max(100).refine(isCatalogId).nullable()
);

export async function GET(req: Request, ctx: Params) {
  const g = await guard(ctx);
  if (g instanceof Response) return g;
  const page = Page.safeParse(new URL(req.url).searchParams.get("page") ?? 0);
  if (!page.success) return apiError(422, "VALIDATION_ERROR", "Invalid page");
  const data = await withRls(rlsFrom(g.user), (tx) => workoutHistory(tx, g.athleteId, page.data));
  return NextResponse.json({ data });
}

export async function POST(req: Request, ctx: Params) {
  const g = await guard(ctx);
  if (g instanceof Response) return g;
  const up = await readUpload(req);
  if (up instanceof Response) return up;
  if (!up.parsed.unit) return apiError(422, "VALIDATION_ERROR", "Elige si los pesos están en kg o en lb.");

  let mapping: ExerciseMapping = {};
  if (typeof up.mapping === "string" && up.mapping) {
    let json: unknown = null;
    try {
      json = JSON.parse(up.mapping);
    } catch {}
    const m = Mapping.safeParse(json);
    if (!m.success) return apiError(422, "VALIDATION_ERROR", "Hay un ejercicio elegido que no existe.");
    mapping = m.data;
  }

  try {
    const data = await withRls(rlsFrom(g.user), (tx) =>
      importWorkouts(tx, g.athleteId, g.user.id, up.parsed, mapping)
    );
    return NextResponse.json({ data }, { status: 201 });
  } catch (e) {
    // 23503: el deportista no existe (admin con un id cualquiera).
    if ((e as { code?: string })?.code === "23503") return notFound();
    throw e;
  }
}
