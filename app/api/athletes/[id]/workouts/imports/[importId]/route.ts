import { NextResponse } from "next/server";
import { rlsFrom } from "@/lib/auth";
import { withRls } from "@/lib/rls";
import { notFound } from "@/lib/errors";
import { deleteImport } from "@/lib/training/workouts";
import { guard } from "../../upload";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Quita una importación entera con sus series (regla 10). 404 si no es de este deportista. */
export async function DELETE(_req: Request, ctx: { params: Promise<{ id: string; importId: string }> }) {
  const g = await guard(ctx);
  if (g instanceof Response) return g;
  const { importId } = await ctx.params;
  if (!UUID.test(importId)) return notFound();
  const removed = await withRls(rlsFrom(g.user), (tx) => deleteImport(tx, g.athleteId, importId));
  if (!removed) return notFound();
  return NextResponse.json({ data: { removed } });
}
