import type { ExerciseMuscles } from "./training/muscles";

export type UserRole = "admin" | "athlete" | "nutritionist";
export type Sport = "football" | "running" | "other";
export type MatchVenue = "casa" | "fuera";

export type SessionUser = {
  id: string;
  email: string;
  role: UserRole;
  athleteId: string | null;
};

export type HtmlMatch = {
  date: string;
  time: string | null;
  home: string;
  away: string;
  venue: MatchVenue;
  comp: string;
  note?: string;
  window?: boolean;
};

export type Protocol = {
  label: string;
  qty?: string;
  info?: string;
  video?: string;
  /** Resumen de ## Descripción (Knowledge), volcado en sync. */
  blurb?: string;
  /** Qué músculos trabaja (cálculo de fatiga). No se copia a `day_plans.blocks`. */
  muscles?: ExerciseMuscles;
};

export type SessionRow =
  | { kind: "match"; text: string }
  | { kind: "note"; text: string }
  | { kind: "section"; title: string }
  | {
      kind: "protocol";
      protocolId: string;
      label: string;
      qty: string | null;
      info: string | null;
      video: string | null;
      blurb: string | null;
    };

export type DayPlanBlock = SessionRow;

export type DayPlan = {
  date: string;
  mdTag: string | null;
  title: string | null;
  minutes: number | null;
  blocks: DayPlanBlock[];
  matchOpponent: string | null;
  matchVenue: MatchVenue | null;
  matchTime: string | null;
  matchCompetition: string | null;
  /** Día con exposición a sauna (viene resumido aunque `blocks` llegue vacío). */
  sauna?: boolean;
};

export type Diary = {
  athleteId: string;
  date: string;
  sleepHours: number | null;
  sleepQuality: number | null;
  recovery: number | null;
  hrv: number | null;
  restingHr: number | null;
  rpe: number | null;
  feeling: number | null;
  km: number | null;
  avgHr: number | null;
  /** Texto libre de molestias/dolor del día; persiste en columna `diaries.diet_note`. */
  dietNote: string | null;
  freeNote: string | null;
  deviceSource?: "polar" | "amazfit" | "whoop" | null;
  deviceSyncedAt?: string | null;
  /**
   * Recuperación de running (3-dic-2026). Opcionales en el tipo para que los stubs que ya existen
   * (`analisis.tsx`) no cambien; las 3 lecturas de `lib/queries.ts` las rellenan siempre.
   */
  /** Nota HRV del reloj, 0–10 (un decimal). */
  hrvScore?: number | null;
  /** Balance simpático/parasimpático, −5…+5 (un decimal). */
  ansBalance?: number | null;
  /** Sueño valorado 0–10 (distinto de `sleepQuality` 1–100 del reloj). */
  sleepRating?: number | null;
  /** Molestias sí/no; null = no contestado. El texto va en `dietNote`. */
  pain?: boolean | null;
  painZone?: string | null;
};

/** Carrera registrada (tabla `runs`, varias por día). */
export type Run = {
  id: string;
  athleteId: string;
  date: string;
  distanceKm: number;
  durationS: number;
  avgHr: number | null;
  maxHr: number | null;
  /** 0–10, obligatorio: sRPE = min × RPE es la carga principal. */
  rpe: number;
  /** Segundos en Z1..Z5; las 5 o ninguna (null). */
  zones: [number, number, number, number, number] | null;
  pain: boolean;
  painZone: string | null;
  painNote: string | null;
  note: string | null;
  createdBy: string | null;
  createdAt: string;
  updatedAt: string;
};

export type IntegrationProvider = "polar" | "amazfit" | "whoop";

export type IntegrationInfo = {
  provider: IntegrationProvider;
  status: "disconnected" | "connected" | "error";
  lastSyncAt: string | null;
  lastError: string | null;
};

export type Injury = {
  id: string;
  zone: string;
  status: "open" | "closed";
  note: string | null;
  startedOn: string;
  closedOn: string | null;
};

/** Pauta de suplementación del entrenador (nombre + hora de toma). */
export type SupplementEntry = {
  name: string;
  time: string;
  notes?: string | null;
};

export type Athlete = {
  id: string;
  accountId: string;
  name: string;
  sport: Sport;
  hasPhoto: boolean;
  team: string | null;
  shirtNumber: string | null;
  /** Plan de dieta del entrenador; columna `athletes.diet_notes`. */
  dietNotes: string | null;
  supplements: SupplementEntry[];
  sleepRoutine: string | null;
};

export const MEAL_SLOT_KINDS = [
  "breakfast",
  "morning_snack",
  "lunch",
  "afternoon_snack",
  "dinner"
] as const;

export type MealSlotKind = (typeof MEAL_SLOT_KINDS)[number];

export const MEAL_SLOTS: { slot: MealSlotKind; label: string; tier: "main" | "snack" }[] = [
  { slot: "breakfast", label: "Desayuno", tier: "main" },
  { slot: "morning_snack", label: "Media mañana", tier: "snack" },
  { slot: "lunch", label: "Comida", tier: "main" },
  { slot: "afternoon_snack", label: "Merienda", tier: "snack" },
  { slot: "dinner", label: "Cena", tier: "main" }
];

/** Plato de un día y comida (tabla `meal_slots`); foto vía `/api/meals/[id]/photo`. */
export type MealSlot = {
  id: string;
  athleteId: string;
  date: string;
  slot: MealSlotKind;
  title: string;
  preparation: string | null;
  hasPhoto: boolean;
  updatedAt: string;
};

/** Check del deportista por franja (tabla `meal_checks`): ✓ done · ½ half · ✕ missed. */
export type MealCheckStatus = "done" | "half" | "missed";

export type MealCheck = {
  mealSlotId: string;
  status: MealCheckStatus;
  note: string | null;
  hasPhoto: boolean;
  checkedAt: string;
};

/** Registro de peso y medidas (tabla `body_measurements`); solo panel de la nutricionista. */
export type BodyMeasurement = {
  id: string;
  athleteId: string;
  date: string;
  weightKg: number | null;
  bodyFatPct: number | null;
  skinfoldSumMm: number | null;
  waistCm: number | null;
  notes: string | null;
};

/** Perfil nutricional que fija la nutricionista (columnas nuevas de `athletes`). */
export type AthleteDietProfile = {
  allergies: string[];
  intolerances: string[];
  /** Si el jugador ve kcal y gramos de macros; por defecto no. */
  showNumbers: boolean;
  /** Objetivos editados sobre los calculados; null = usar los calculados. */
  targetOverrides: Record<string, number> | null;
  dietGoal: string | null;
};
