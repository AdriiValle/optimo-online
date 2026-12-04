import { NextResponse } from "next/server";
import { currentUser, rlsFrom } from "@/lib/auth";
import { withRls } from "@/lib/rls";
import { canSeeAthlete } from "@/lib/access";
import { apiError, notFound, unauthenticated } from "@/lib/errors";
import { deleteRun, runById, updateRun } from "@/lib/runs";
import { PatchSchema, UUID, crossCheck, crossError, pgError, toRunInput } from "../schema";

/**
 * Editar o borrar una carrera. El permiso se mira sobre el `athlete_id` de la FILA GUARDADA
 * (no sobre nada que mande el cliente): si quien llama no ve a ese deportista, 404 como si no existiera.
 */

type Ctx = { params: Promise<{ id: string }> };

export async function PATCH(req: Request, { params }: Ctx) {
  const user = await currentUser();
  if (!user) return unauthenticated();
  const { id } = await params;
  if (!UUID.test(id)) return notFound();
  const json = (await req.json().catch(() => null)) as unknown;

  const ctx = rlsFrom(user);
  return withRls(ctx, async (tx) => {
    const current = await runById(tx, id);
    if (!current || !canSeeAthlete(user, current.athleteId)) return notFound();

    const parsed = PatchSchema.safeParse(json);
    if (!parsed.success) return apiError(422, "VALIDATION_ERROR", "Invalid run", parsed.error.flatten());
    const input = toRunInput(parsed.data, current);
    if (!input) return apiError(422, "VALIDATION_ERROR", "Invalid run");
    const issue = crossCheck(input);
    if (issue) return crossError(issue);

    try {
      const run = await updateRun(tx, id, current.athleteId, input);
      if (!run) return notFound();
      return NextResponse.json({ data: run });
    } catch (e) {
      const res = pgError(e);
      if (res) return res;
      throw e;
    }
  });
}

export async function DELETE(_req: Request, { params }: Ctx) {
  const user = await currentUser();
  if (!user) return unauthenticated();
  const { id } = await params;
  if (!UUID.test(id)) return notFound();

  return withRls(rlsFrom(user), async (tx) => {
    const current = await runById(tx, id);
    if (!current || !canSeeAthlete(user, current.athleteId)) return notFound();
    const ok = await deleteRun(tx, id, current.athleteId);
    if (!ok) return notFound();
    return NextResponse.json({ data: { id } });
  });
}
