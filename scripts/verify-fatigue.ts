/**
 * Verifica `lib/training/fatigue.ts` y el campo `muscles` de `lib/plan-data/protocols.json`
 * (paso 1 de `workflow/briefs/plan-fatiga-import.md`).
 * Uso: npx tsx scripts/verify-fatigue.ts   → exit 0 si pasan todos los asserts.
 *
 * Cifras esperadas calculadas a mano en los comentarios (0,63^n: 1 → 0,63; 2 → 0,3969; 4 → 0,1575).
 */
import protocolsJson from "../lib/plan-data/protocols.json";
import { shiftIso } from "../lib/run-analysis";
import {
  computeFatigue,
  effortFactor,
  levelFor,
  MATCH_DEFAULT_RPE,
  MATCH_MINUTES,
  setsFromQty,
  timedSets,
  type FatigueImportedSet,
  type FatigueInput,
  type FatigueResult
} from "../lib/training/fatigue";
import { CATALOG } from "../lib/training/import/catalog";
import { isMuscleId, type ExerciseMuscles, type MuscleId } from "../lib/training/muscles";
import type { DayPlanBlock, Protocol } from "../lib/types";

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

const PROTOCOLS = protocolsJson as Record<string, Protocol>;
const T = "2026-12-12";
const ago = (n: number) => shiftIso(T, -n);

const block = (protocolId: string, qty?: string | null): DayPlanBlock => ({
  kind: "protocol",
  protocolId,
  label: PROTOCOLS[protocolId].label,
  qty: qty === undefined ? PROTOCOLS[protocolId].qty ?? null : qty,
  info: null,
  video: null,
  blurb: null
});
const run = (input: Partial<FatigueInput>): FatigueResult =>
  computeFatigue({ today: T, plans: [], diaries: [], runs: [], sets: [], ...input });
const sets = (r: FatigueResult, id: MuscleId) => r.muscles.find((m) => m.muscle === id)!.sets;
const muscle = (r: FatigueResult, id: MuscleId) => r.muscles.find((m) => m.muscle === id)!;
const STRENGTH_PECHO: ExerciseMuscles = { kind: "fuerza", main: ["pecho"], assist: ["triceps"] };
const importedSet = (s: Partial<FatigueImportedSet>): FatigueImportedSet => ({
  date: T,
  muscles: STRENGTH_PECHO,
  warmup: false,
  rpe: null,
  seconds: null,
  ...s
});

// ---------------------------------------------------------------------------
// 1. Los 52 protocolos: músculos válidos y series leídas
// ---------------------------------------------------------------------------

const ids = Object.keys(PROTOCOLS);
check("hay 52 protocolos", ids.length, 52);

const badMuscles = ids.filter((id) => {
  const m = PROTOCOLS[id].muscles;
  if (!m || !["fuerza", "activacion", "cardio", "ninguno"].includes(m.kind)) return true;
  if (![...m.main, ...m.assist].every(isMuscleId)) return true;
  if (m.kind === "ninguno") return m.main.length > 0 || m.assist.length > 0;
  return m.main.length === 0;
});
check("los 52 tienen muscles válido (isMuscleId; ninguno sin músculos; el resto con principal)", badMuscles, []);
check(
  "movilidad y sauna son ninguno",
  ids.filter((id) => /movilidad|sauna/.test(id) && PROTOCOLS[id].muscles?.kind !== "ninguno"),
  []
);

// Series esperadas por texto, contadas a mano (regla 2).
const EXPECTED_SETS: Record<string, number> = {
  "6 reps / ejercicio · 1 serie": 1,
  "6–8 reps · 1 serie": 1,
  "15 s · 2 series": 2,
  "10 reps seguidas / pierna": 1,
  "15 s · 2 series / pierna": 2,
  "10 reps / pierna": 1,
  "15 s / pierna": 1,
  "8 reps": 1,
  "10 reps · 1 serie": 1,
  "10 reps · 2 series / pierna": 2,
  "6 saltos · 2 series": 2,
  "8 reps / pierna · 2 series": 2,
  "10 reps · 2 series": 2,
  "8 reps 2 piernas + 8 + 8 por pierna · 2 series": 2,
  "15 s / pierna · 2 series": 2,
  "Barra 6–7 reps · 1 serie\n40 kg · 2×8 reps": 3,
  "8 reps · 2 series": 2,
  "50 kg · 2×8 reps": 2,
  "60 kg · 2×8 reps": 2,
  "6 reps / pierna · 1 serie": 1,
  "6 reps / pierna · 2 series": 2,
  "3×5 m · 1 serie · 45–50 kg": 1,
  "10 min · 1 vez": 1,
  "4 diagonales · 1 serie · ~90% Vmax": 1,
  "8 reps / lado · 1 serie": 1,
  "": 1
};
check(
  "los 52 qty tienen su cifra esperada y la lectura coincide",
  ids.filter((id) => setsFromQty(PROTOCOLS[id].qty) !== EXPECTED_SETS[PROTOCOLS[id].qty ?? ""]),
  []
);
check('"" → 1', setsFromQty(""), 1);
check("null → 1", setsFromQty(null), 1);
check('"8 reps" → 1', setsFromQty("8 reps"), 1);
check('"3×5 m · 1 serie" → 1 (manda la serie explícita)', setsFromQty("3×5 m · 1 serie · 45–50 kg"), 1);
check('"2×8 reps" → 2', setsFromQty("2×8 reps"), 2);
check("hip-thrust-barra, dos líneas → 3", setsFromQty(PROTOCOLS["hip-thrust-barra"].qty), 3);
check('"8 reps / pierna · 2 series" → 2 (/ pierna no duplica)', setsFromQty("8 reps / pierna · 2 series"), 2);
check('"10 reps / pierna" → 1', setsFromQty("10 reps / pierna"), 1);
check('"10 min · 1 vez" → 1', setsFromQty("10 min · 1 vez"), 1);

// ---------------------------------------------------------------------------
// 2. Plan: el qty del bloque manda; principal y secundario; esfuerzo
// ---------------------------------------------------------------------------

// fuerza-cuadriceps-bilateral: protocolo "10 reps · 1 serie" (1); bloque "10 reps · 3 series" (3).
// Hoy con RPE 7 (factor 1): cuádriceps (principal) 3, glúteo (secundario) 1,5.
{
  const r = run({
    plans: [{ date: T, blocks: [block("fuerza-cuadriceps-bilateral", "10 reps · 3 series")] }],
    diaries: [{ date: T, rpe: 7 }]
  });
  check("qty del bloque manda: cuádriceps 3", sets(r, "cuadriceps"), 3);
  check("secundario a la mitad: glúteo 1,5", sets(r, "gluteo"), 1.5);
  check("músculo sin carga: pecho 0", sets(r, "pecho"), 0);
}

// hip-thrust-barra-50: 2 series, glúteo principal e isquios de ayuda.
const hipThrustWith = (rpe: number | null, date = T) =>
  run({
    plans: [{ date, blocks: [block("hip-thrust-barra-50")] }],
    diaries: rpe == null ? [] : [{ date, rpe }]
  });
check("RPE 4: 2 × 4/7 = 1,14", sets(hipThrustWith(4), "gluteo"), 1.14);
check("RPE 7: 2 × 1 = 2", sets(hipThrustWith(7), "gluteo"), 2);
check("RPE 7, isquios de ayuda: 2 × 0,5 = 1", sets(hipThrustWith(7), "isquios"), 1);
check(
  "hip thrust con barra: mismos músculos en el plan y en el catálogo de importar",
  PROTOCOLS["hip-thrust-barra"].muscles,
  CATALOG.find((e) => e.id === "hip-thrust")?.muscles
);
check("RPE 10: 2 × 1,4 (tope) = 2,8", sets(hipThrustWith(10), "gluteo"), 2.8);
check("sin RPE (ayer): 2 × 1 × 0,63 = 1,26", sets(hipThrustWith(null, ago(1)), "gluteo"), 1.26);
check("esfuerzo RPE 3 → 0,5 (suelo)", effortFactor(3), 0.5);
check("esfuerzo sin dato → 1", effortFactor(null), 1);

// Activación: media serie. activacion-basica-isquios-1 "6–8 reps · 1 serie", RPE 7 → 0,5.
check(
  "activación cuenta media serie",
  sets(run({ plans: [{ date: T, blocks: [block("activacion-basica-isquios-1")] }], diaries: [{ date: T, rpe: 7 }] }), "isquios"),
  0.5
);

// ---------------------------------------------------------------------------
// 3. Recuperación: carrera de 60 min a RPE 6 = 6 series en cuádriceps
// ---------------------------------------------------------------------------

const runAgo = (n: number) => run({ runs: [{ date: ago(n), durationS: 3600, rpe: 6 }] });
check("caída 0 días: 6", sets(runAgo(0), "cuadriceps"), 6);
check("caída 1 día: 6 × 0,63 = 3,78", sets(runAgo(1), "cuadriceps"), 3.78);
check("caída 2 días: 6 × 0,3969 = 2,38", sets(runAgo(2), "cuadriceps"), 2.38);
check("caída 4 días: 6 × 0,1575 = 0,95", sets(runAgo(4), "cuadriceps"), 0.95);
check("fuera de la ventana (10 días): 0", sets(runAgo(10), "cuadriceps"), 0);
check("6 series = 40 % (15 = 100 %)", muscle(runAgo(0), "cuadriceps").percent, 40);
check("carrera: glúteo secundario 3", sets(runAgo(0), "gluteo"), 3);

// ---------------------------------------------------------------------------
// 4. Calentamiento, importado, hoy, futuro
// ---------------------------------------------------------------------------

{
  const r = run({ sets: [importedSet({ warmup: true, rpe: 9 })] });
  check("serie de calentamiento importada no suma", sets(r, "pecho"), 0);
  const mob = run({ plans: [{ date: ago(1), blocks: [block("rutina-movilidad-1"), block("sauna-exposicion")] }] });
  check("movilidad y sauna no suman", mob.muscles.every((m) => m.sets === 0), true);
  check("solo movilidad: hay datos y sale descansado", [mob.hasData, muscle(mob, "gluteo").level, mob.summary], [
    true,
    "descansado",
    "Descansado: ningún músculo cargado."
  ]);
}

check("serie importada RPE 10 → 1,4", sets(run({ sets: [importedSet({ rpe: 10 })] }), "pecho"), 1.4);
check(
  "cardio importado sin RPE: 30 min a esfuerzo 5 = 2,5",
  sets(
    run({ sets: [importedSet({ muscles: { kind: "cardio", main: ["cuadriceps"], assist: [] }, seconds: 1800 })] }),
    "cuadriceps"
  ),
  2.5
);

// Hoy: plan de hip thrust + partido + una serie importada de pecho a RPE 7.
// El plan no suma (gana lo importado), el partido sí: 90 × 7 / 60 = 10,5 en isquios, 5,25 en glúteo.
{
  const r = run({
    plans: [{ date: T, blocks: [{ kind: "match", text: "Partido" }, block("hip-thrust-barra-50")] }],
    sets: [importedSet({ rpe: 7 })]
  });
  check("día con importado: el plan no suma (glúteo solo del partido 5,25)", sets(r, "gluteo"), 5.25);
  check("día con importado: el partido sí suma (isquios 10,5)", sets(r, "isquios"), 10.5);
  check("día con importado: la serie importada suma (pecho 1)", sets(r, "pecho"), 1);
  check("origen de isquios: partido", muscle(r, "isquios").sources, ["partido"]);
}

check("partido sin RPE = 10,5 series", timedSets(MATCH_MINUTES, MATCH_DEFAULT_RPE), 10.5);
// Partido por matchOpponent, hoy, registrado solo con una serie sin emparejar (no suma músculos).
check(
  "partido sin RPE en el cálculo: isquios 10,5",
  sets(run({ plans: [{ date: T, blocks: [], matchOpponent: "Rival" }], sets: [importedSet({ muscles: null })] }), "isquios"),
  10.5
);
// Partido por fila match hace 2 días con RPE 8: 90 × 8 / 60 = 12 × 0,3969 = 4,76.
check(
  "partido con RPE del diario, hace 2 días: 4,76",
  sets(run({ plans: [{ date: ago(2), blocks: [{ kind: "match", text: "Partido" }] }], diaries: [{ date: ago(2), rpe: 8 }] }), "isquios"),
  4.76
);

{
  const solo = run({ plans: [{ date: T, blocks: [block("hip-thrust-barra-50")] }] });
  check("hoy sin registro no suma", sets(solo, "gluteo"), 0);
  check("hoy sin registro y nada más → sin datos", [solo.hasData, muscle(solo, "gluteo").level], [false, "sin_datos"]);
  check("hoy con RPE en el diario sí suma (2)", sets(hipThrustWith(7), "gluteo"), 2);
  const fut = run({
    plans: [{ date: ago(-1), blocks: [block("hip-thrust-barra-50")] }],
    diaries: [{ date: ago(-1), rpe: 9 }],
    runs: [{ date: ago(-1), durationS: 3600, rpe: 9 }]
  });
  check("el futuro no suma", [fut.hasData, sets(fut, "gluteo"), sets(fut, "cuadriceps")], [false, 0, 0]);
}

// ---------------------------------------------------------------------------
// 5. Carrera, tope, niveles, resumen
// ---------------------------------------------------------------------------

check(
  "carrera 50 min a RPE 4 = 3,33 (sin doble factor)",
  sets(run({ runs: [{ date: T, durationS: 3000, rpe: 4 }] }), "cuadriceps"),
  3.33
);
check("carrera con RPE 0 suma 0", sets(run({ runs: [{ date: T, durationS: 3600, rpe: 0 }] }), "cuadriceps"), 0);
{
  const big = run({ runs: [{ date: T, durationS: 300 * 60, rpe: 10 }] });
  check("tope 100 % (50 series)", [muscle(big, "cuadriceps").percent, muscle(big, "cuadriceps").level], [100, "muy"]);
}
check("niveles en sus límites", [9, 10, 39, 40, 69, 70].map(levelFor), [
  "descansado",
  "algo",
  "algo",
  "cargado",
  "cargado",
  "muy"
]);
{
  const empty = run({});
  check("sin datos → «sin datos», no «descansado»", [
    empty.hasData,
    empty.muscles.every((m) => m.level === "sin_datos"),
    empty.summary
  ], [false, true, "Sin datos todavía."]);
}
check(
  "resumen con tres músculos",
  run({ runs: [{ date: T, durationS: 3600, rpe: 10 }] }).summary,
  "Más cargado: cuádriceps, isquios y gemelo."
);
check(
  "resumen usa «e» ante «i»",
  run({ plans: [{ date: T, blocks: [block("fuerza-isquios-bilateral")] }], diaries: [{ date: T, rpe: 7 }] }).summary,
  "Más cargado: glúteo e isquios."
);
{
  const r = run({
    plans: [{ date: ago(1), blocks: [block("hip-thrust-barra-50")] }],
    runs: [{ date: ago(2), durationS: 3600, rpe: 6 }]
  });
  // glúteo: plan 2 × 0,63 = 1,26; carrera 3 × 0,3969 = 1,19 → plan primero.
  check("origen ordenado de más a menos", muscle(r, "gluteo").sources, ["plan", "carrera"]);
  check("último día con carga del glúteo: ayer", muscle(r, "gluteo").lastDay, ago(1));
  check("último día con carga del cuádriceps: hace 2 días", muscle(r, "cuadriceps").lastDay, ago(2));
}

// ---------------------------------------------------------------------------
// 6. Lo que no se puede pasar a carga se cuenta, no se esconde como «descansado»
// ---------------------------------------------------------------------------

{
  const unknown = run({
    plans: [{ date: ago(1), blocks: [{ kind: "protocol", protocolId: "no-existe", label: "?", qty: "2×8 reps", info: null, video: null, blurb: null }] }]
  });
  check("protocolo sin músculos → skipped 1, no suma", [unknown.skipped, sets(unknown, "gluteo")], [1, 0]);
  const noDuration = run({
    sets: [importedSet({ muscles: { kind: "cardio", main: ["cuadriceps"], assist: [] }, seconds: null })]
  });
  check("cardio importado sin duración → skipped 1", [noDuration.skipped, sets(noDuration, "cuadriceps")], [1, 0]);
  check("serie importada sin emparejar → skipped 1", run({ sets: [importedSet({ muscles: null })] }).skipped, 1);
  check("caso normal → skipped 0", hipThrustWith(7).skipped, 0);
}

console.log(`verify-fatigue: ${passed} ok, ${failed} fallos`);
process.exit(failed === 0 ? 0 : 1);
