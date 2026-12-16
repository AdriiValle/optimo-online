import { z } from "zod";
import { NextResponse } from "next/server";
import { currentUser, rlsFrom } from "@/lib/auth";
import { withRls } from "@/lib/rls";
import { canSeeAthlete, canSeeAthleteNutrition } from "@/lib/access";
import { apiError, notFound, unauthenticated } from "@/lib/errors";
import { athleteProfile, foodsForDrafts, updateAthleteProfile, type AthleteProfilePatch } from "@/lib/queries";
import { DAY_TYPES, OVERRIDE_MAX, TARGET_KEYS, type TargetOverrides } from "@/lib/nutrition/targets";
import { allergenFoods, profileTerms } from "@/app/nutricion/[athleteId]/perfil/allergy-match";

const Term = z.string().trim().min(1).max(60);
const Terms = z.array(Term).max(30);
const DayValues = z.object(Object.fromEntries(DAY_TYPES.map((d) => [d, z.number().positive().optional()]))).strict();
const Overrides = z
  .object(Object.fromEntries(TARGET_KEYS.map((k) => [k, DayValues.optional()])))
  .strict()
  .superRefine((o, ctx) => {
    for (const [k, days] of Object.entries(o as Record<string, Record<string, number | undefined> | undefined>)) {
      for (const [d, v] of Object.entries(days ?? {})) {
        if (v !== undefined && v > OVERRIDE_MAX[k as keyof typeof OVERRIDE_MAX]) {
          ctx.addIssue({ code: z.ZodIssueCode.custom, path: [k, d], message: "Fuera de rango" });
        }
      }
    }
  });

/** 4 límites superiores de zona (Z1–Z4) en % de la FC máx: enteros 40–100, estrictamente ascendentes (= CHECK de la BD). */
const HrZones = z
  .array(z.number().int().min(40).max(100))
  .length(4)
  .refine((z4) => z4.every((v, i) => i === 0 || v > z4[i - 1]), { message: "Los límites de zona van de menor a mayor" });

const Schema = z
  .object({
    birthDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
    heightCm: z.number().min(100).max(250).nullable().optional(),
    weightKg: z.number().min(25).max(250).nullable().optional(),
    hrMax: z.number().int().min(120).max(230).nullable().optional(),
    hrZones: HrZones.optional(),
    allergies: Terms.optional(),
    intolerances: Terms.optional(),
    showNumbers: z.boolean().optional(),
    dietGoal: z.string().trim().max(120).nullable().optional(),
    targetOverrides: Overrides.nullable().optional()
  })
  .refine(
    (p) => {
      const body = [p.birthDate, p.heightCm, p.weightKg].filter((v) => v !== undefined).length;
      return body === 0 || body === 3;
    },
    { message: "Nacimiento, altura y peso van juntos" }
  )
  .refine((p) => Object.values(p).some((v) => v !== undefined), { message: "Nada que guardar" });

const NOT_SAVED = Symbol("not-saved");

type Ctx = { params: Promise<{ id: string }> };
const Id = z.string().uuid();

/** Lo que el deportista no puede ver ni mandar: la parte de dieta (la fija la nutricionista) y las zonas (admin). */
const DIET_KEYS = ["allergies", "intolerances", "showNumbers", "dietGoal", "targetOverrides"] as const;
const ATHLETE_FORBIDDEN = [...DIET_KEYS, "hrZones"] as const;
/** La nutricionista no toca la frecuencia cardiaca. */
const NUTRITIONIST_FORBIDDEN = ["hrMax", "hrZones"] as const;

/** Admin; nutricionista asignada; o el propio deportista (solo ficha física y FC máx). */
async function authorize(athleteId: string) {
  const user = await currentUser();
  if (!user) return { error: unauthenticated() } as const;
  if (!Id.safeParse(athleteId).success) return { error: notFound() } as const;
  if (user.role === "athlete") {
    if (!canSeeAthlete(user, athleteId)) return { error: notFound() } as const;
    return { user } as const;
  }
  if (user.role !== "admin" && user.role !== "nutritionist") return { error: notFound() } as const;
  if (!(await canSeeAthleteNutrition(user, athleteId))) return { error: notFound() } as const;
  return { user } as const;
}

/** Claves prohibidas presentes en el cuerpo (con cualquier valor, también null). */
function forbiddenKeys(body: unknown, keys: readonly string[]) {
  if (!body || typeof body !== "object") return [];
  return keys.filter((k) => Object.prototype.hasOwnProperty.call(body, k) && (body as Record<string, unknown>)[k] !== undefined);
}

/** Quita duplicados (sin distinguir mayúsculas ni acentos) y conserva el orden. */
function uniqueTerms(list: string[]) {
  const seen = new Set<string>();
  return list.filter((t) => {
    const k = t.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

/** Perfil + alimentos del catálogo que casan con sus alergias/intolerancias (por nombre o alias). */
export async function GET(_req: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  const auth = await authorize(id);
  if ("error" in auth) return auth.error;
  const data = await withRls(rlsFrom(auth.user), async (tx) => {
    const profile = await athleteProfile(tx, id);
    if (!profile) return null;
    // El deportista solo recibe su ficha física y su FC: nada de dieta ni alimentos alérgenos.
    if (auth.user.role === "athlete") {
      const { birthDate, heightCm, weightKg, hrMax, hrZones } = profile;
      return { birthDate, heightCm, weightKg, hrMax, hrZones };
    }
    const terms = profileTerms(profile.allergies, profile.intolerances);
    return { ...profile, allergenFoods: terms.length ? allergenFoods(await foodsForDrafts(tx), terms) : [] };
  });
  if (!data) return notFound();
  return NextResponse.json({ data });
}

export async function PATCH(req: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  const auth = await authorize(id);
  if ("error" in auth) return auth.error;
  const raw: unknown = await req.json().catch(() => null);
  const role = auth.user.role;
  const blocked = forbiddenKeys(raw, role === "athlete" ? ATHLETE_FORBIDDEN : role === "nutritionist" ? NUTRITIONIST_FORBIDDEN : []);
  if (blocked.length) {
    return NextResponse.json({ error: { code: "FORBIDDEN", message: `No puedes cambiar: ${blocked.join(", ")}` } }, { status: 403 });
  }
  const parsed = Schema.safeParse(raw);
  if (!parsed.success) return apiError(422, "VALIDATION_ERROR", "Datos inválidos", parsed.error.flatten());
  const p = parsed.data;

  const patch: AthleteProfilePatch = {};
  if (p.birthDate !== undefined && p.heightCm !== undefined && p.weightKg !== undefined) {
    patch.body = { birthDate: p.birthDate, heightCm: p.heightCm, weightKg: p.weightKg };
  }
  const diet: NonNullable<AthleteProfilePatch["diet"]> = {};
  if (p.allergies) diet.allergies = uniqueTerms(p.allergies);
  if (p.intolerances) diet.intolerances = uniqueTerms(p.intolerances);
  if (p.showNumbers !== undefined) diet.showNumbers = p.showNumbers;
  if (p.dietGoal !== undefined) diet.dietGoal = p.dietGoal || null;
  if (p.targetOverrides !== undefined) {
    const o = (p.targetOverrides ?? {}) as TargetOverrides;
    diet.targetOverrides = Object.values(o).some((d) => d && Object.keys(d).length) ? o : null;
  }
  if (Object.keys(diet).length) patch.diet = diet;
  if (p.hrMax !== undefined) patch.hrMax = p.hrMax;
  if (p.hrZones !== undefined) patch.hrZones = p.hrZones;

  // Si una parte no se guarda, se lanza para deshacer la transacción entera (nunca medio perfil).
  const data = await withRls(rlsFrom(auth.user), async (tx) => {
    if (!(await updateAthleteProfile(tx, id, patch, role === "nutritionist"))) throw NOT_SAVED;
    const saved = await athleteProfile(tx, id);
    if (!saved || role !== "athlete") return saved;
    const { birthDate, heightCm, weightKg, hrMax, hrZones } = saved;
    return { birthDate, heightCm, weightKg, hrMax, hrZones };
  }).catch((e) => {
    if (e === NOT_SAVED) return null;
    throw e;
  });
  if (!data) return notFound();
  return NextResponse.json({ data });
}
