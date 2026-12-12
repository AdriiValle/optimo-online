import { NextResponse } from "next/server";
import { rlsFrom } from "@/lib/auth";
import { withRls } from "@/lib/rls";
import { previewImport } from "@/lib/training/workouts";
import { guard, readUpload, type Params } from "../upload";

/** Vista previa de un CSV de Strong o Hevy (`file`, `unit`). No escribe nada. */
export async function POST(req: Request, ctx: Params) {
  const g = await guard(ctx);
  if (g instanceof Response) return g;
  const up = await readUpload(req);
  if (up instanceof Response) return up;
  const data = await withRls(rlsFrom(g.user), (tx) => previewImport(tx, g.athleteId, up.parsed));
  return NextResponse.json({ data });
}
