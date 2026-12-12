import { currentUser, validAthleteId } from "@/lib/auth";
import { canSeeAthlete } from "@/lib/access";
import { apiError, notFound, unauthenticated } from "@/lib/errors";
import { MAX_BYTES, parseWorkoutCsv, type ImportUnit } from "@/lib/training/import/parse";
import type { SessionUser } from "@/lib/types";

/** Cuerpo entero: el CSV (4 MB) + unidad + emparejado + cabeceras multipart. Vercel corta en 4,5 MB. */
const MAX_BODY = MAX_BYTES + 256 * 1024;
const TOO_BIG = "El archivo pasa de 4 MB. Exporta un periodo más corto.";

export type Params = { params: Promise<{ id: string }> };

/** Sesión y permiso sobre el deportista de la URL (patrón de `app/api/runs/route.ts`). */
export async function guard({ params }: Params): Promise<{ user: SessionUser; athleteId: string } | Response> {
  const user = await currentUser();
  if (!user) return unauthenticated();
  const athleteId = validAthleteId((await params).id);
  if (!athleteId || !canSeeAthlete(user, athleteId)) return notFound();
  return { user, athleteId };
}

/** Lee el cuerpo cortando al pasar de `limit` bytes (la cabecera Content-Length puede faltar o mentir). */
async function readCapped(req: Request, limit: number): Promise<Blob | null> {
  const reader = req.body?.getReader();
  if (!reader) return new Blob();
  const chunks: Uint8Array<ArrayBuffer>[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > limit) {
      await reader.cancel().catch(() => {});
      return null;
    }
    chunks.push(value);
  }
  return new Blob(chunks);
}

/**
 * Formulario de subida (`file`, `unit`, `mapping`) ya leído y el CSV interpretado.
 * 413 por tamaño (cabecera, cuerpo real y archivo), 422 si no es un CSV de Strong o Hevy.
 */
export async function readUpload(req: Request) {
  const declared = Number(req.headers.get("content-length"));
  if (declared > MAX_BODY) return apiError(413, "PAYLOAD_TOO_LARGE", TOO_BIG);
  const body = await readCapped(req, MAX_BODY);
  if (!body) return apiError(413, "PAYLOAD_TOO_LARGE", TOO_BIG);

  const form = await new Response(body, { headers: { "content-type": req.headers.get("content-type") ?? "" } })
    .formData()
    .catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) return apiError(422, "VALIDATION_ERROR", "Elige un archivo CSV.");
  if (file.size > MAX_BYTES) return apiError(413, "PAYLOAD_TOO_LARGE", TOO_BIG);

  const rawUnit = form?.get("unit");
  const unit: ImportUnit | undefined = rawUnit === "kg" || rawUnit === "lb" ? rawUnit : undefined;
  const parsed = parseWorkoutCsv(await file.text(), { unit });
  if (!parsed.ok) {
    const wrongFile = parsed.error === "vacio" || parsed.error === "no-reconocido";
    return wrongFile
      ? apiError(422, "VALIDATION_ERROR", parsed.message)
      : apiError(413, "PAYLOAD_TOO_LARGE", parsed.message);
  }
  return { parsed, mapping: form?.get("mapping") };
}
