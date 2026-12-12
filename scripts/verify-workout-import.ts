/**
 * Verifica el lector de CSV de Strong y Hevy (`lib/training/import/parse.ts`) y el catálogo
 * (`lib/training/exercises.json` + `lib/training/import/catalog.ts`). Paso 2 del plan de fatiga.
 * Uso: npx tsx scripts/verify-workout-import.ts   → exit 0 si pasan todos los asserts.
 *
 * Fixtures inventados en `scripts/fixtures/workout-import/`. Si existe la carpeta de muestras reales
 * (`WORKOUT_SAMPLES_DIR`, por defecto la del scratchpad del plan), se leen todas y se saca la tabla.
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { CATALOG, matchExercise, normalizeName, suggestExercises } from "../lib/training/import/catalog";
import { MAX_BYTES, MAX_ROWS, MAX_WORKOUTS, parseLocalMinute, parseWorkoutCsv, type ParseResult } from "../lib/training/import/parse";
import { MUSCLES, isMuscleId } from "../lib/training/muscles";

let passed = 0;
let failed = 0;

function check(name: string, actual: unknown, expected: unknown) {
  const a = JSON.stringify(actual);
  const e = JSON.stringify(expected);
  if (a === e) {
    passed++;
  } else {
    failed++;
    console.error(`✘ ${name}\n    esperado: ${e}\n    obtenido: ${a}`);
  }
}

function ok(name: string, cond: boolean) {
  check(name, cond, true);
}

const FIX = join(__dirname, "fixtures", "workout-import");
const fixture = (f: string) => readFileSync(join(FIX, f), "utf8");

/** Resultado correcto o lanza (para no repetir el estrechamiento del tipo en cada caso). */
function parsed(r: ParseResult) {
  if (!r.ok) throw new Error(`esperaba ok, vino ${r.error}`);
  return r;
}
/** Series de un entreno como [ejercicio, tipo, kg, reps, rpe, metros, segundos, línea]. */
const rowsOf = (w: { sets: { exerciseName: string; setType: string; weightKg: number | null; reps: number | null; rpe: number | null; distanceM: number | null; seconds: number | null; line: number }[] }) =>
  w.sets.map((s) => [s.exerciseName, s.setType, s.weightKg, s.reps, s.rpe, s.distanceM, s.seconds, s.line]);

// ---------------------------------------------------------------------------
// Strong clásico: coma, sin unidad, W/D/F, Rest Timer y Note, salto de línea entre comillas.
// ---------------------------------------------------------------------------
{
  const txt = fixture("strong-clasico.csv");
  const sinUnidad = parsed(parseWorkoutCsv(txt));
  check("strong clásico: fuente", sinUnidad.source, "strong");
  check("strong clásico: unidad que hay que preguntar", [sinUnidad.unit, sinUnidad.unitInFile], [null, false]);
  check("strong clásico sin unidad: pesos vacíos (no se inventan)", sinUnidad.workouts[0].sets.map((s) => s.weightKg), [null, null, null, null, null, null]);

  const r = parsed(parseWorkoutCsv(txt, { unit: "kg" }));
  check("strong clásico kg: unidad elegida", [r.unit, r.unitInFile], ["kg", false]);
  check("strong clásico: inicios truncados al minuto, por orden", r.workouts.map((w) => w.startedAt), [
    "2026-03-02 18:51",
    "2026-03-04 07:30",
    "2026-03-06 09:15",
    "2026-03-07 08:00"
  ]);
  const [pierna, torso, raro, cardio] = r.workouts;
  check("strong clásico: duración «1h 5m» y «45min» y «40m»", [pierna.durationS, torso.durationS, cardio.durationS], [3900, 2700, 2400]);
  check("strong clásico: W/D/F, Rest Timer y Note fuera, RPE con medio punto", rowsOf(pierna), [
    ["Squat (Barbell)", "warmup", 40, 8, null, null, null, 2],
    ["Squat (Barbell)", "normal", 80.5, 5, 8, null, null, 3],
    ["Squat (Barbell)", "normal", 80.5, 5, 8.5, null, null, 5],
    ["Squat (Barbell)", "dropset", 60, 10, null, null, null, 6],
    ["Romanian Deadlift (Barbell)", "normal", 70, 8, null, null, null, 8],
    ["Romanian Deadlift (Barbell)", "failure", 70, 11, null, null, null, 10]
  ]);
  check("strong clásico: orden 1..n dentro del entreno", pierna.sets.map((s) => s.order), [1, 2, 3, 4, 5, 6]);
  check("salto de línea y comillas dobladas dentro de comillas", pierna.note, 'Buen día.\nMucho calor, "sauna" después');
  check("mismo minuto (07:30:05 y 07:30:59) → un solo entreno con 3 series", torso.sets.map((s) => s.line), [11, 12, 13]);
  check("texto que empieza por = se guarda como texto", [raro.title, raro.sets[0].exerciseName], ['=HYPERLINK("http://x")', "=1+1"]);
  check("strong clásico kg: «Distance» en km", rowsOf(cardio), [["Running", "normal", null, null, null, 5500, 1800, 17]]);
  check("fecha imposible y fila corta: saltadas con motivo y línea", r.skipped, [
    { line: 14, reason: "Fecha no válida" },
    { line: 15, reason: "Faltan columnas" }
  ]);
  check("RPE 12: la serie entra sin RPE y se avisa", r.warnings, [{ line: 10, reason: "Esfuerzo (RPE): valor no válido, se guarda vacío" }]);

  const lb = parsed(parseWorkoutCsv(txt, { unit: "lb" }));
  check("strong clásico lb: 80,5 lb → 36,51 kg", lb.workouts[0].sets[1].weightKg, 36.51);
  check("strong clásico lb: «Distance» en millas (5,5 mi → 8851 m)", lb.workouts[3].sets[0].distanceM, 8851);

  const withBom = "\uFEFF" + txt;
  check("BOM: mismo resultado", parseWorkoutCsv(withBom, { unit: "kg" }), r);
  check("CRLF: mismo resultado (líneas incluidas)", parseWorkoutCsv(txt.replace(/\n/g, "\r\n"), { unit: "kg" }), r);
  check("BOM + CRLF: mismo resultado", parseWorkoutCsv(withBom.replace(/\n/g, "\r\n"), { unit: "kg" }), r);
}

// ---------------------------------------------------------------------------
// Strong nuevo: punto y coma, todo entre comillas, «Weight (kg)», «Duration (sec)», «Distance (meters)».
// ---------------------------------------------------------------------------
{
  const r = parsed(parseWorkoutCsv(fixture("strong-nuevo.csv")));
  check("strong nuevo: fuente y unidad del archivo", [r.source, r.unit, r.unitInFile], ["strong", "kg", true]);
  check("strong nuevo: entrenos y duración en segundos", r.workouts.map((w) => [w.startedAt, w.title, w.durationS]), [
    ["2026-04-10 12:00", "Pecho y tríceps", 3600],
    ["2026-04-12 08:00", "Remo", 1200]
  ]);
  check("strong nuevo: series (coma decimal 25,5)", r.workouts.flatMap(rowsOf), [
    ["Bench Press (Barbell)", "normal", 100, 5, 9, null, null, 2],
    ["Triceps Rope Pushdown", "normal", 25.5, 12, null, null, null, 3],
    ["Rowing (Machine)", "normal", null, null, null, 5000, 1200, 4]
  ]);
  check("strong nuevo: la unidad del archivo manda sobre la elegida", parsed(parseWorkoutCsv(fixture("strong-nuevo.csv"), { unit: "lb" })).workouts[0].sets[0].weightKg, 100);
  check("strong nuevo: nada saltado", [r.skipped, r.warnings], [[], []]);
}

// ---------------------------------------------------------------------------
// Hevy en kg e inglés.
// ---------------------------------------------------------------------------
{
  const r = parsed(parseWorkoutCsv(fixture("hevy-kg-en.csv")));
  check("hevy kg: fuente y unidad", [r.source, r.unit, r.unitInFile], ["hevy", "kg", true]);
  check("hevy kg: inicio, título, duración (fin − inicio) y nota", r.workouts.map((w) => [w.startedAt, w.title, w.durationS, w.note]), [
    ["2026-06-30 19:56", "Push day", 3720, null],
    ["2026-07-02 07:05", "Easy run", 1800, "Suave"]
  ]);
  check("hevy kg: warmup/normal/failure/dropset", r.workouts[0].sets.map((s) => s.setType), ["warmup", "normal", "failure", "dropset"]);
  check("hevy kg: series", r.workouts.flatMap(rowsOf), [
    ["Bench Press (Barbell)", "warmup", 40, 10, null, null, null, 2],
    ["Bench Press (Barbell)", "normal", 80, 6, 8, null, null, 3],
    ["Bench Press (Barbell)", "failure", 80, 7, 10, null, null, 4],
    ["Lateral Raise (Dumbbell)", "dropset", 12.5, 15, null, null, null, 5],
    ["Running", "normal", null, null, null, 5200, 1800, 6]
  ]);
}

// ---------------------------------------------------------------------------
// Hevy en español: fechas «16 dic», «5 sept», coma decimal, salto de línea en la descripción.
// ---------------------------------------------------------------------------
{
  const r = parsed(parseWorkoutCsv("\uFEFF" + fixture("hevy-es.csv")));
  check("hevy es: entrenos", r.workouts.map((w) => [w.startedAt, w.title, w.durationS, w.note]), [
    ["2026-09-05 18:00", "TORSO", 3600, null],
    ["2026-12-16 06:47", "PIERNA A", 2340, "Mucha gente\ny poco tiempo"]
  ]);
  check("hevy es: series y líneas tras saltos dentro de comillas", r.workouts.flatMap(rowsOf), [
    ["Press de Banca (Barra)", "normal", 70, 8, null, null, null, 8],
    ["Extensión de Pierna", "normal", 36.6, 12, 8.5, null, null, 2],
    ["Sentadilla (Barra)", "normal", 100, 5, 9, null, null, 4],
    ["Sentadilla (Barra)", "warmup", 60, 5, null, null, null, 6]
  ]);
  check("hevy es: todos los ejercicios reconocidos", r.workouts.flatMap((w) => w.sets.map((s) => matchExercise(s.exerciseName)?.id)), [
    "press-banca",
    "extension-cuadriceps",
    "sentadilla",
    "sentadilla"
  ]);
}

// ---------------------------------------------------------------------------
// Hevy en libras: mes primero con AM/PM.
// ---------------------------------------------------------------------------
{
  const r = parsed(parseWorkoutCsv(fixture("hevy-lb.csv"), { unit: "kg" }));
  check("hevy lb: unidad del archivo", [r.unit, r.unitInFile], ["lb", true]);
  check("hevy lb: «Jul 17, 2026, 6:35 PM» y «12:05 AM»", r.workouts.map((w) => [w.startedAt, w.durationS]), [
    ["2026-07-17 18:35", 3900],
    ["2026-07-18 00:05", 2400]
  ]);
  check("hevy lb: 225 lb → 102,06 kg; 2 mi → 3219 m", r.workouts.flatMap(rowsOf), [
    ["Deadlift (Barbell)", "normal", 102.06, 5, 8, null, null, 2],
    ["Treadmill", "normal", null, null, null, 3219, 1200, 3],
    ["Pull Up", "normal", null, 10, null, null, null, 4]
  ]);
}

// ---------------------------------------------------------------------------
// Fechas: truncar, no redondear.
// ---------------------------------------------------------------------------
check("18:51:52 y 18:51 dan el mismo inicio", [parseLocalMinute("2020-12-30 18:51:52"), parseLocalMinute("2020-12-30 18:51")], [
  "2020-12-30 18:51",
  "2020-12-30 18:51"
]);
check("18:51:59 no pasa a 18:52", parseLocalMinute("2020-12-30 18:51:59"), "2020-12-30 18:51");
check("23:59:59 del 31-dic no cambia de año", parseLocalMinute("2025-12-31 23:59:59"), "2025-12-31 23:59");
check("fechas imposibles → null", ["2025-02-29 10:00", "2024-13-01 10:00", "2025-06-31 10:00", "2025-06-10 24:00", "31 abr 2026, 10:00", "Jul 17, 2026, 13:35 PM", "mañana", "2026-01-01 10:00:99", "1989-12-31 10:00", "2100-01-01 10:00"].map(parseLocalMinute), [
  null, null, null, null, null, null, null, null, null, null
]);
check("29-feb de bisiesto vale", parseLocalMinute("2024-02-29 10:00:00"), "2024-02-29 10:00");
check("12 PM es mediodía; «p. m.» y espacio fino", [parseLocalMinute("Jul 17, 2026, 12:10 PM"), parseLocalMinute("17 jul 2026, 6:35 p. m."), parseLocalMinute("Jul 17, 2026, 6:35\u202fPM")], [
  "2026-07-17 12:10",
  "2026-07-17 18:35",
  "2026-07-17 18:35"
]);

// ---------------------------------------------------------------------------
// Archivos que no son de ninguna y límites.
// ---------------------------------------------------------------------------
const errorOf = (r: ParseResult) => (r.ok ? "ok" : r.error);
check("PDF → no reconocido", errorOf(parseWorkoutCsv("%PDF-1.7\n%âãÏÓ\n1 0 obj\n<< /Type /Catalog >>\nendobj\n")), "no-reconocido");
check("vacío → vacío", [errorOf(parseWorkoutCsv("")), errorOf(parseWorkoutCsv("\uFEFF \r\n\n"))], ["vacio", "vacio"]);
check("otro CSV → no reconocido", errorOf(parseWorkoutCsv("fecha,peso,reps\n2026-01-01,80,5\n")), "no-reconocido");
{
  const r = parseWorkoutCsv("x".repeat(MAX_BYTES + 1));
  check("más de 4 MB → grande, con mensaje", [errorOf(r), !r.ok && r.message], ["grande", "El archivo pasa de 4 MB. Exporta un periodo más corto."]);
  check("4 MB justos en bytes UTF-8 (ñ cuenta 2) → grande", errorOf(parseWorkoutCsv("ñ".repeat(MAX_BYTES / 2 + 1))), "grande");
}
const strongHead = "Date,Workout Name,Duration,Exercise Name,Set Order,Weight,Reps,Distance,Seconds,RPE\n";
{
  const row = "2026-01-01 10:00:00,A,1h,Squat,1,1,1,0,0,\n";
  check("60 000 filas entran", parsed(parseWorkoutCsv(strongHead + row.repeat(MAX_ROWS))).workouts[0].sets.length, MAX_ROWS);
  check("60 001 filas → filas", errorOf(parseWorkoutCsv(strongHead + row.repeat(MAX_ROWS + 1))), "filas");
}
{
  const minutes = (n: number) =>
    Array.from({ length: n }, (_, i) => `2026-01-01 ${pad2(Math.floor(i / 60) % 24)}:${pad2(i % 60)}:00,A,1h,Squat,1,1,1,0,0,`)
      .map((l, i) => l.replace("2026-01-01", `2026-01-${pad2(1 + Math.floor(i / 1440))}`))
      .join("\n");
  check("5 000 entrenos entran", parsed(parseWorkoutCsv(strongHead + minutes(MAX_WORKOUTS))).workouts.length, MAX_WORKOUTS);
  check("5 001 entrenos → entrenos", errorOf(parseWorkoutCsv(strongHead + minutes(MAX_WORKOUTS + 1))), "entrenos");
}
function pad2(n: number) {
  return String(n).padStart(2, "0");
}
{
  const long = "a".repeat(500);
  const r = parsed(parseWorkoutCsv(`${strongHead}2026-01-01 10:00:00,${long},1h,${long},1,1,1,0,0,\n`, { unit: "kg" }));
  check("textos largos se recortan (título y ejercicio a 200)", [r.workouts[0].title.length, r.workouts[0].sets[0].exerciseName.length], [200, 200]);
}
{
  const r = parsed(parseWorkoutCsv(`${strongHead}2026-01-01 10:00:00,A,1h,Squat,1,-5,abc,0,0,0\n`, { unit: "kg" }));
  check("peso negativo y repeticiones no numéricas → vacías con aviso; RPE 0 = sin dato", [rowsOf(r.workouts[0]), r.warnings.map((w) => w.reason)], [
    [["Squat", "normal", null, null, null, null, null, 2]],
    ["Peso: valor no válido, se guarda vacío", "Repeticiones: valor no válido, se guarda vacío"]
  ]);
}
{
  // Entradas hostiles: lo que rompería el INSERT (CHECK de db/schema.sql o \0 en text) se queda fuera.
  const r = parsed(parseWorkoutCsv(`${strongHead}2026-01-01 10:00:00,A\u0000B,99999999999h,P\u0000x\u0007,1,0x10,1e3,0,90000,\n`, { unit: "kg" }));
  check("hostil strong: \\0 y control fuera; duración, hex, 1e3 y segundos > 1 día vacíos con aviso", [r.workouts[0].title, r.workouts[0].durationS, rowsOf(r.workouts[0]), r.warnings.map((w) => w.reason)], [
    "AB",
    null,
    [["Px", "normal", null, null, null, null, null, 2]],
    ["Peso: valor no válido, se guarda vacío", "Repeticiones: valor no válido, se guarda vacío", "Tiempo: valor no válido, se guarda vacío", "Duración: valor no válido, se guarda vacío"]
  ]);
  const h = parsed(parseWorkoutCsv('title,start_time,end_time,exercise_title,set_type,weight_kg,reps\nA,"1 Jan 2026, 10:00","2 Jan 2099, 10:00",Squat,normal,80,1001\n'));
  check("hostil hevy: fin a 73 años y 1001 reps → vacíos con aviso", [h.workouts[0].durationS, h.workouts[0].sets[0].reps], [null, null]);
  const nul = parsed(parseWorkoutCsv(`${strongHead}2026-01-01 10:00:00,A,1h,\u0000\u0001,1,1,1,0,0,\n`));
  check("nombre solo con caracteres de control → saltada", nul.skipped, [{ line: 2, reason: "Sin nombre de ejercicio" }]);
  const emoji = parsed(parseWorkoutCsv(`${strongHead}2026-01-01 10:00:00,${"x" + "💪".repeat(300)},1h,Squat,1,1,1,0,0,\n`)).workouts[0].title;
  ok("recorte a 200 caracteres sin partir un emoji", Array.from(emoji).length === 200 && !/[\uD800-\uDBFF]$/.test(emoji));
}
{
  // Strong antiguo: cada fila envuelta entera en comillas, punto y coma dentro, «lbs» y «mi.».
  const txt = 'Date;Workout Name;Exercise Name;Set Order;lbs;Reps;mi.;Seconds;Notes;Workout Notes\n"2026-01-02 10:00:00;""B"";""Squat"";1;100;5;;0;"""";"""""\n';
  const r = parsed(parseWorkoutCsv(txt));
  check("strong con filas envueltas en comillas: se leen", [r.unit, rowsOf(r.workouts[0])], ["lb", [["Squat", "normal", 45.36, 5, null, null, null, 2]]]);
}

// ---------------------------------------------------------------------------
// Catálogo.
// ---------------------------------------------------------------------------
{
  const otros = CATALOG.filter((e) => e.id.startsWith("otro-"));
  const reales = CATALOG.filter((e) => !e.id.startsWith("otro-"));
  ok(`catálogo: ≥ 120 ejercicios (hay ${reales.length})`, reales.length >= 120);
  check("catálogo: un «Otro ejercicio de …» por músculo", otros.map((e) => e.muscles.main[0]).sort(), MUSCLES.map((m) => m.id).sort());
  check("catálogo: ids únicos", new Set(CATALOG.map((e) => e.id)).size, CATALOG.length);
  const seen = new Map<string, string>();
  const dupes: string[] = [];
  for (const e of CATALOG) {
    const all = [e.name, ...e.aliases].map(normalizeName);
    const keys = new Set(all);
    if (keys.size !== all.length) dupes.push(`${e.id} (repetido dentro)`);
    for (const k of keys) {
      if (seen.has(k) && seen.get(k) !== e.id) dupes.push(`${k}: ${seen.get(k)} y ${e.id}`);
      seen.set(k, e.id);
    }
  }
  check("catálogo: todos los alias y nombres son únicos tras normalizar", dupes, []);
  const badMuscles = CATALOG.filter(
    (e) =>
      ![...e.muscles.main, ...e.muscles.assist].every(isMuscleId) ||
      !["fuerza", "activacion", "cardio", "ninguno"].includes(e.muscles.kind) ||
      (e.muscles.kind === "ninguno") !== (e.muscles.main.length + e.muscles.assist.length === 0) ||
      e.muscles.main.some((m) => e.muscles.assist.includes(m))
  ).map((e) => e.id);
  check("catálogo: músculos válidos, «ninguno» sin músculos, sin repetir principal y secundario", badMuscles, []);
  ok("catálogo: todo ejercicio con músculos tiene al menos un principal", CATALOG.every((e) => e.muscles.kind === "ninguno" || e.muscles.main.length > 0));
  ok("catálogo: todo nombre en español y no vacío", CATALOG.every((e) => e.name.trim().length > 0));

  check("match: alias exacto", matchExercise("Squat (Barbell)")?.id, "sentadilla");
  check("match: mayúsculas, tildes y espacios no importan", matchExercise("  extension DE   pierna ")?.id, "extension-cuadriceps");
  check("match: el nombre en español también empareja", matchExercise("Curl con barra Z")?.id, "curl-barra-ez");
  check("match: desconocido → null", matchExercise("Mi ejercicio raro"), null);
  check("match: parecido no empareja solo", matchExercise("Squat (Barbell) pausa"), null);
  const sug = suggestExercises("Sentadilla con pausa (Barra)");
  ok("sugerencias: hasta 3", sug.length === 3);
  check("sugerencias: la más parecida primero", sug[0]?.id, "sentadilla");
  check("sugerencias: sin palabras en común → ninguna", suggestExercises("xyz qwerty"), []);
  check("sugerencias: solo palabras vacías → ninguna", suggestExercises("de la con"), []);
}

// ---------------------------------------------------------------------------
// Muestras reales (de terceros, fuera del repo): 0 excepciones y tabla.
// ---------------------------------------------------------------------------
const SAMPLES = process.env.WORKOUT_SAMPLES_DIR ?? "C:\\Users\\SISTELIN\\AppData\\Local\\Temp\\claude\\s\\225691566126\\scratchpad\\csv";
const TARGET: Record<string, number> = { "s2.csv": 85, "s4.csv": 85, "h3.csv": 85, "h5.csv": 85, "h8.csv": 85 };
if (existsSync(SAMPLES)) {
  const table: string[] = ["| archivo | fuente | entrenos | series | saltadas | avisos | % reconocido |", "|---|---|---|---|---|---|---|"];
  for (const f of readdirSync(SAMPLES).filter((n) => n.endsWith(".csv")).sort()) {
    try {
      const r = parseWorkoutCsv(readFileSync(join(SAMPLES, f), "utf8"));
      if (!r.ok) {
        table.push(`| ${f} | ${r.error} | – | – | – | – | – |`);
        failed++;
        console.error(`✘ muestra ${f}: ${r.error}`);
        continue;
      }
      const sets = r.workouts.flatMap((w) => w.sets);
      const known = sets.filter((s) => matchExercise(s.exerciseName)).length;
      const pct = sets.length ? Math.round((known / sets.length) * 1000) / 10 : 0;
      table.push(`| ${f} | ${r.source} | ${r.workouts.length} | ${sets.length} | ${r.skipped.length} | ${r.warnings.length} | ${pct} % |`);
      if (TARGET[f] !== undefined) ok(`muestra ${f}: ≥ ${TARGET[f]} % reconocido (${pct} %)`, pct >= TARGET[f]);
    } catch (err) {
      failed++;
      console.error(`✘ muestra ${f}: excepción ${(err as Error).message}`);
    }
  }
  console.log(table.join("\n"));
} else {
  console.log(`(muestras reales no encontradas en ${SAMPLES}: se omite la tabla)`);
}

console.log(`\n${passed} ok · ${failed} fallos`);
process.exit(failed ? 1 : 0);
