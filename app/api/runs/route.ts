import { z } from "zod";
import { NextResponse } from "next/server";
import { currentUser, rlsFrom } from "@/lib/auth";
import { withRls } from "@/lib/rls";
import { canSeeAthlete } from "@/lib/access";
import { apiError, notFound, unauthenticated } from "@/lib/errors";
import { addDays, dateKey, parseDateLocal, todayKey } from "@/lib/dates";
import { insertRun, runsBetween } from "@/lib/runs";
import { CreateSchema, IsoDate, crossCheck, crossError, pgError, toRunInput } from "./schema";

/**
 * Carreras del deportista (running). GET lista un rango; POST da de alta una.
 * BYPASSRLS: el permiso es `canSeeAthlete` sobre el deportista pedido (404 si no lo ve).
 */

const GetSchema = z.object({
  athleteId: z.string().uuid(),
  from: IsoDate.optional(),
  to: IsoDate.optional()
});

const MAX_SPAN_DAYS = 400;
const shift = (iso: string, n: number) => dateKey(addDays(parseDateLocal(iso), n));

export async function GET(req: Request) {
  const user = await currentUser();
  if (!user) return unauthenticated();
  const url = new URL(req.url);
  const parsed = GetSchema.safeParse({
    athleteId: url.searchParams.get("athleteId") ?? undefined,
    from: url.searchParams.get("from") ?? undefined,
    to: url.searchParams.get("to") ?? undefined
  });
  if (!parsed.success) return apiError(422, "VALIDATION_ERROR", "Invalid query", parsed.error.flatten());
  if (!canSeeAthlete(user, parsed.data.athleteId)) return notFound();

  const to = parsed.data.to ?? todayKey();
  const from = parsed.data.from ?? shift(to, -27);
  if (from > to || shift(from, MAX_SPAN_DAYS) < to) {
    return apiError(422, "VALIDATION_ERROR", "Invalid range");
  }
  const runs = await withRls(rlsFrom(user), (tx) => runsBetween(tx, parsed.data.athleteId, from, to));
  return NextResponse.json({ data: runs });
}

export async function POST(req: Request) {
  const user = await currentUser();
  if (!user) return unauthenticated();
  const json = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  // Permiso antes que validación: un deportista ajeno da 404 aunque el cuerpo sea inválido.
  const athleteId = typeof json?.athleteId === "string" ? json.athleteId : null;
  if (athleteId && z.string().uuid().safeParse(athleteId).success && !canSeeAthlete(user, athleteId)) {
    return notFound();
  }
  const parsed = CreateSchema.safeParse(json);
  if (!parsed.success) return apiError(422, "VALIDATION_ERROR", "Invalid run", parsed.error.flatten());
  if (!canSeeAthlete(user, parsed.data.athleteId)) return notFound();

  const input = toRunInput(parsed.data);
  if (!input) return apiError(422, "VALIDATION_ERROR", "Invalid run");
  const issue = crossCheck(input);
  if (issue) return crossError(issue);

  try {
    const run = await withRls(rlsFrom(user), (tx) => insertRun(tx, parsed.data.athleteId, input, user.id));
    return NextResponse.json({ data: run }, { status: 201 });
  } catch (e) {
    const res = pgError(e);
    if (res) return res;
    throw e;
  }
}
