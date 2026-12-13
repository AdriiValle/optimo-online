/**
 * Músculos que conoce la app: contrato entre los ejercicios (protocolos y catálogo), el cálculo de
 * fatiga y la figura. Un ejercicio dice sus músculos en su propio dato con `ExerciseMuscles`.
 */
export const MUSCLES = [
  { id: "trapecio", label: "Trapecio" },
  { id: "hombro", label: "Hombro" },
  { id: "pecho", label: "Pecho" },
  { id: "espalda", label: "Espalda" },
  { id: "biceps", label: "Bíceps" },
  { id: "triceps", label: "Tríceps" },
  { id: "antebrazo", label: "Antebrazo" },
  { id: "abdomen", label: "Abdomen" },
  { id: "oblicuos", label: "Oblicuos" },
  { id: "lumbar", label: "Lumbar" },
  { id: "gluteo", label: "Glúteo" },
  { id: "cuadriceps", label: "Cuádriceps" },
  { id: "isquios", label: "Isquios" },
  { id: "aductores", label: "Aductores" },
  { id: "gemelo", label: "Gemelo" }
] as const;

export type MuscleId = (typeof MUSCLES)[number]["id"];

/**
 * `fuerza`: cuenta la serie entera. `activacion`: cuenta media. `cardio`: carga por minutos y esfuerzo.
 * `ninguno`: no fatiga (movilidad, estiramiento, sauna); va sin músculos.
 */
export type ExerciseKind = "fuerza" | "activacion" | "cardio" | "ninguno";

export type ExerciseMuscles = {
  kind: ExerciseKind;
  /** Principal: 1 serie por serie. */
  main: MuscleId[];
  /** Secundario: media serie por serie. */
  assist: MuscleId[];
};

/** Entrada de `lib/training/exercises.json` (catálogo para emparejar lo importado). */
export type CatalogExercise = {
  /** Estable: se guarda en `workout_sets.exercise_id`. No renombrar. */
  id: string;
  /** Nombre en español que ve la persona. */
  name: string;
  /** Nombres con los que sale en Strong y Hevy (inglés y español). */
  aliases: string[];
  muscles: ExerciseMuscles;
};

const IDS: ReadonlySet<string> = new Set(MUSCLES.map((m) => m.id));

export const isMuscleId = (v: unknown): v is MuscleId => typeof v === "string" && IDS.has(v);

export const muscleLabel = (id: MuscleId) => MUSCLES.find((m) => m.id === id)!.label;
