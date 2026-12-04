/**
 * Verifica `lib/run-analysis.ts` con fixtures escritos a mano (paso 2 del plan Gago).
 * Uso: npx tsx scripts/verify-run-analysis.ts   → exit 0 si pasan todos los asserts.
 *
 * Las cifras esperadas están calculadas a mano en los comentarios. El caso ACWR se compara
 * además con una copia literal de `acwrForDate` de `Padel\Control de Carga\index.html:2635-2673`.
 */
import {
  ACWR_HIGH,
  acwrForDate,
  athleteStatus,
  hrvBaseline,
  loadOn,
  monthBounds,
  monthlySummaries,
  painDays,
  runMetrics,
  shiftIso,
  summarizePeriod,
  weekBounds,
  weeklySummaries,
  zoneForHr,
  type AnalysisInput,
  type AthleteHrInput,
  type DiaryInput,
  type RunInput
} from "../lib/run-analysis";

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

// ---------------------------------------------------------------------------
// Copia literal de la referencia (Padel\Control de Carga\index.html:2635-2673),
// con `sessionLoad(e)` sustituido por `e.load` (aquí la carga ya viene calculada).
// ---------------------------------------------------------------------------
type RefEntry = { fecha: string; load: number };
const ref = (() => {
  function shiftDate(fechaStr: string, days: number) {
    const d = new Date(fechaStr + "T12:00:00");
    d.setDate(d.getDate() + days);
    return d.toISOString().split("T")[0];
  }
  function firstFecha(entries: RefEntry[]) {
    if (!entries.length) return null;
    return entries.reduce((min, e) => (e.fecha < min ? e.fecha : min), entries[0].fecha);
  }
  function loadByDateMap(entries: RefEntry[]) {
    const m: Record<string, number> = {};
    entries.forEach((e) => {
      m[e.fecha] = e.load;
    });
    return m;
  }
  function windowMean(loadMap: Record<string, number>, endFecha: string, days: number, firstDate: string | null) {
    let sum = 0,
      n = 0;
    for (let i = 0; i < days; i++) {
      const d = shiftDate(endFecha, -i);
      if (firstDate && d < firstDate) continue;
      sum += loadMap[d] ?? 0;
      n++;
    }
    if (!n) return null;
    return +(sum / n).toFixed(2);
  }
  function acwrForDate(allEntries: RefEntry[], fecha: string) {
    if (!allEntries.length || !fecha) return null;
    const first = firstFecha(allEntries);
    if (!first || fecha < first) return null;
    const loadMap = loadByDateMap(allEntries);
    const acute = windowMean(loadMap, fecha, 7, first);
    const chronic = windowMean(loadMap, fecha, 28, first);
    if (acute == null || chronic == null) return null;
    const ratio = chronic > 0 ? +(acute / chronic).toFixed(2) : null;
    return { acute, chronic, ratio };
  }
  return { acwrForDate };
})();

// ---------------------------------------------------------------------------
// Ayudas para montar fixtures
// ---------------------------------------------------------------------------
const TODAY = "2026-12-03"; // jueves
const ATHLETE: AthleteHrInput = { hr_max: 190, hr_zones: [60, 70, 80, 90] };

function run(date: string, km: number, min: number, rpe: number, extra: Partial<RunInput> = {}): RunInput {
  return { date, distance_km: km, duration_s: min * 60, rpe, avg_hr: null, max_hr: null, pain: false, ...extra };
}

/** Una carrera al día de `from` a `to` (incluidos). */
function daily(from: string, to: string, min: number, rpe: number): RunInput[] {
  const out: RunInput[] = [];
  for (let d = from; d <= to; d = shiftIso(d, 1)) out.push(run(d, 6, min, rpe));
  return out;
}

function diaries(from: string, to: string, fields: Omit<DiaryInput, "date">): DiaryInput[] {
  const out: DiaryInput[] = [];
  for (let d = from; d <= to; d = shiftIso(d, 1)) out.push({ date: d, ...fields });
  return out;
}

// ===========================================================================
// 1. Zonas, sRPE y TRIMP por carrera
// ===========================================================================
// FC máx 190, límites 60/70/80/90 → cortes en 114 / 133 / 152 / 171 lpm.
check("zona: 113 lpm → Z1", zoneForHr(113, ATHLETE), 1);
check("zona: 114 lpm (60 % exacto) → Z2", zoneForHr(114, ATHLETE), 2);
check("zona: 171 lpm (90 % exacto) → Z5", zoneForHr(171, ATHLETE), 5);
check("zona: hr_zones null usa 60/70/80/90 → 140 lpm Z3", zoneForHr(140, { hr_max: 190, hr_zones: null }), 3);

// Medida: 10 km, 50 min, Z2 10′ / Z3 30′ / Z4 10′ → km 0/2/6/2/0; TRIMP 10×2+30×3+10×4 = 150; sRPE 50×6 = 300.
const rMeasured = run("2026-11-16", 10, 50, 6, { avg_hr: 150, z1_s: 0, z2_s: 600, z3_s: 1800, z4_s: 600, z5_s: 0 });
const mMeasured = runMetrics(rMeasured, ATHLETE);
check("carrera medida: fuente", mMeasured.zone_source, "medido");
check("carrera medida: km por zona derivados", mMeasured.zone_km, [0, 2, 6, 2, 0]);
check("carrera medida: TRIMP 150 y sRPE 300", [mMeasured.trimp, mMeasured.trimp_estimated, mMeasured.srpe], [150, false, 300]);

// Sin zonas con FC media 140 (73,7 %) → toda en Z3, estimado. 8 km, 40 min, RPE 5 → TRIMP 40×3 = 120, sRPE 200.
const rEstimated = run("2026-11-18", 8, 40, 5, { avg_hr: 140, max_hr: 165 });
const mEstimated = runMetrics(rEstimated, ATHLETE);
check(
  "carrera sin zonas con FC media: estimado en Z3",
  [mEstimated.zone_source, mEstimated.zone_time_s, mEstimated.zone_km],
  ["estimado", [0, 0, 2400, 0, 0], [0, 0, 8, 0, 0]]
);
check("carrera estimada: TRIMP 120 marcado estimado", [mEstimated.trimp, mEstimated.trimp_estimated], [120, true]);

// Sin FC: sin zona, TRIMP null, sRPE sí (30 min × RPE 4 = 120).
const rNoHr = run("2026-11-20", 5, 30, 4);
const mNoHr = runMetrics(rNoHr, ATHLETE);
check("carrera sin FC: sin zona, TRIMP null, sRPE 120", [mNoHr.zone_source, mNoHr.zone_km, mNoHr.trimp, mNoHr.srpe], ["sin_zona", null, null, 120]);

// Deportista sin hr_max: FC media no da zona; tiempo por zona metido sí vale.
const noMax: AthleteHrInput = { hr_max: null, hr_zones: null };
check("sin hr_max: FC media → sin zona", runMetrics(rEstimated, noMax).zone_source, "sin_zona");
check("sin hr_max: zonas metidas → medido, TRIMP 150", [runMetrics(rMeasured, noMax).zone_source, runMetrics(rMeasured, noMax).trimp], ["medido", 150]);

// RPE null (no debería pasar: es obligatorio) → sRPE null, no 0.
check("RPE null → sRPE null (no 0)", runMetrics({ ...rNoHr, rpe: null }, ATHLETE).srpe, null);

// ===========================================================================
// 2. Resúmenes semanales y mensuales
// ===========================================================================
const mixed: AnalysisInput = {
  athlete: ATHLETE,
  runs: [
    rMeasured,
    rEstimated,
    rNoHr,
    // 1-dic: 6 km, 35 min, FC 120 (63,2 % → Z2), RPE 3, con molestias
    run("2026-12-01", 6, 35, 3, { avg_hr: 120, pain: true })
  ],
  diaries: [
    // numeric de Postgres llega como texto: "6.5" y "-1.5"
    { date: "2026-11-17", hrv: 55, hrv_score: "6.5", ans_balance: "-1.5", sleep_rating: 7, pain: false },
    { date: "2026-11-19", hrv: 65, hrv_score: null, ans_balance: null, sleep_rating: 8, pain: null },
    // 1-dic: molestias en el diario y en la carrera del mismo día → 1 día
    { date: "2026-12-01", hrv: null, pain: true }
  ]
};

const weeks = weeklySummaries(mixed, TODAY, 3); // 16-nov, 23-nov, 30-nov
check("semanas: 3 de lunes a domingo", weeks.map((w) => [w.start, w.end]), [
  ["2026-11-16", "2026-11-22"],
  ["2026-11-23", "2026-11-29"],
  ["2026-11-30", "2026-12-06"]
]);
const w1 = weeks[0];
check("semana 16-nov: 3 carreras, 23 km, 2 h", [w1.runs, w1.distance_km, w1.duration_s], [3, 23, 7200]);
check(
  "semana 16-nov: tiempo y km por zona, Z3 estimado",
  w1.zones.map((z) => [z.time_s, z.km, z.estimated]),
  [
    [0, 0, false],
    [600, 2, false],
    [4200, 14, true],
    [600, 2, false],
    [0, 0, false]
  ]
);
check("semana 16-nov: 1 carrera sin zona (5 km, 30 min)", w1.unzoned, { runs: 1, km: 5, time_s: 1800 });
check(
  "semana 16-nov: sRPE 620, TRIMP 270 estimado con 1 carrera fuera",
  [w1.srpe, w1.trimp, w1.trimp_estimated, w1.trimp_missing_runs],
  [620, 270, true, 1]
);
// hrv_score: solo un valor (6,5); el null no cuenta como 0 (si contara, saldría 3,3).
check(
  "semana 16-nov: HRV 60, nota HRV 6,5 (null no es 0), balance −1,5, sueño 7,5",
  [w1.hrv_avg, w1.hrv_n, w1.hrv_score_avg, w1.ans_balance_avg, w1.sleep_rating_avg],
  [60, 2, 6.5, -1.5, 7.5]
);
const w2 = weeks[1];
check(
  "semana sin carreras: 0 carreras/km/sRPE, TRIMP 0, HRV y sueño null",
  [w2.runs, w2.distance_km, w2.srpe, w2.trimp, w2.hrv_avg, w2.sleep_rating_avg, w2.zones.every((z) => z.time_s === 0)],
  [0, 0, 0, 0, null, null, true]
);
const w3 = weeks[2];
check("semana en curso: referencia = hoy (3-dic), no el domingo", w3.ref_date, TODAY);
check("molestias en diario y carrera el mismo día cuentan 1 día", w3.pain_days, ["2026-12-01"]);
check("painDays directo: 1 día", painDays(mixed, "2026-12-01", "2026-12-01").length, 1);

const months = monthlySummaries(mixed, TODAY, 2);
check("meses: nov y dic", months.map((m) => [m.start, m.end]), [
  ["2026-11-01", "2026-11-30"],
  ["2026-12-01", "2026-12-31"]
]);
check("noviembre: 3 carreras, 23 km, sRPE 620", [months[0].runs, months[0].distance_km, months[0].srpe], [3, 23, 620]);
check("bordes: semana del 3-dic y febrero bisiesto", [weekBounds(TODAY), monthBounds("2028-02-10").end], [
  { start: "2026-11-30", end: "2026-12-06" },
  "2028-02-29"
]);

// ===========================================================================
// 3. ACWR (método de la referencia)
// ===========================================================================
// A: del 1-nov al 26-nov 30′ × RPE 5 = 150/día; del 27-nov al 3-dic 30′ × RPE 8 = 240/día.
// A mano a 3-dic: aguda = 240,00; crónica (6-nov…3-dic) = (21×150 + 7×240)/28 = 4830/28 = 172,50;
// ACWR = 240/172,5 = 1,391… → 1,39 (precaución).
const runsA = [...daily("2026-11-01", "2026-11-26", 30, 5), ...daily("2026-11-27", TODAY, 30, 8)];
const refA = ref.acwrForDate(
  runsA.map((r) => ({ fecha: r.date, load: (Number(r.duration_s) / 60) * Number(r.rpe) })),
  TODAY
);
check("ACWR a mano: 240 / 172,5 = 1,39", acwrForDate(runsA, TODAY), { acute: 240, chronic: 172.5, ratio: 1.39 });
check("ACWR igual que acwrForDate de la referencia", acwrForDate(runsA, TODAY), refA);
// Sin carga en 28 d: una carrera el 1-oct y nada más → a 15-nov aguda 0 y crónica 0 → ratio null.
const runsOld = [run("2026-10-01", 10, 60, 5)];
check("ACWR con crónica 0 → ratio null", acwrForDate(runsOld, "2026-11-15"), { acute: 0, chronic: 0, ratio: null });
check("ACWR antes del primer registro → null", acwrForDate(runsOld, "2026-09-30"), null);

// ===========================================================================
// 4. Línea base HRV
// ===========================================================================
const hrv6 = diaries("2026-11-28", TODAY, { hrv: 60 });
check("HRV con 6 valores → sin línea base", [hrvBaseline(hrv6, TODAY).ok, hrvBaseline(hrv6, TODAY).mean], [false, null]);
const hrv7 = diaries("2026-11-27", TODAY, { hrv: 60 });
check("HRV con 7 valores → línea base 60", [hrvBaseline(hrv7, TODAY).ok, hrvBaseline(hrv7, TODAY).mean], [true, 60]);

// ===========================================================================
// 5. Estado
// ===========================================================================
// Recuperación tranquila de base: HRV 60 y sueño 7 los 33 días.
const calm = diaries("2026-11-01", TODAY, { hrv: 60, sleep_rating: 7, pain: false });

// Cargado solo por ACWR 1,39 (> 1,3; ≤ 1,5). La prueba de mutación (1,3 → 1,5) tumba este assert.
const stA = athleteStatus({ athlete: ATHLETE, runs: runsA, diaries: calm }, TODAY);
check("estado Cargado por ACWR 1,39 > 1,3", [stA.key, stA.label, stA.load.chronic_complete], ["cargado", "Cargado", true]);
ok("Cargado: el motivo cita la ACWR", stA.reasons.length === 1 && stA.reasons[0].startsWith("ACWR 1,39 por encima de 1,3"));
ok("umbral ACWR en 1,3", ACWR_HIGH === 1.3);

// Fresco: 150/día hasta el 26-nov y 30′ × RPE 2 = 60/día la última semana →
// crónica (21×150 + 7×60)/28 = 127,5; ACWR 60/127,5 = 0,47 < 0,8. HRV 70 la última semana
// → línea base (21×60 + 7×70)/28 = 62,5 y HRV 7 d 70 ≥ 62,5.
const runsB = [...daily("2026-11-01", "2026-11-26", 30, 5), ...daily("2026-11-27", TODAY, 30, 2)];
const diariesB = [...diaries("2026-11-01", "2026-11-26", { hrv: 60, sleep_rating: 8 }), ...diaries("2026-11-27", TODAY, { hrv: 70, sleep_rating: 8 })];
const stB = athleteStatus({ athlete: ATHLETE, runs: runsB, diaries: diariesB }, TODAY);
check("estado Fresco (ACWR 0,47, HRV 70 ≥ 62,5)", [stB.key, stB.load.ratio, stB.hrv_baseline.mean], ["fresco", 0.47, 62.5]);

// En equilibrio: 150/día los 33 días → ACWR 1,00, HRV estable, sueño 7.
const runsC = daily("2026-11-01", TODAY, 30, 5);
const stC = athleteStatus({ athlete: ATHLETE, runs: runsC, diaries: calm }, TODAY);
check("estado En equilibrio (ACWR 1,00)", [stC.key, stC.load.ratio, stC.caveats], ["en_equilibrio", 1, []]);

// Cargado por molestias: 2 días en 7 d (1-dic diario + carrera = 1 día; 2-dic diario = otro).
const painy = calm.map((d) => (d.date === "2026-12-01" || d.date === "2026-12-02" ? { ...d, pain: true } : d));
const runsPain = runsC.map((r) => (r.date === "2026-12-01" ? { ...r, pain: true } : r));
const stPain = athleteStatus({ athlete: ATHLETE, runs: runsPain, diaries: painy }, TODAY);
check("estado Cargado por 2 días con molestias", [stPain.key, stPain.pain_days7, stPain.reasons], [
  "cargado",
  ["2026-12-01", "2026-12-02"],
  ["2 días con molestias en los últimos 7 días."]
]);

// Cargado por HRV: 60 hasta el 26-nov, 40 la última semana → línea base (6-nov…3-dic) (21×60 + 7×40)/28 = 55 (DE 8,8);
// umbral 55 − 0,5 × 8,8 = 50,6 y HRV 7 d 40 < 50,6.
const lowHrv = calm.map((d) => (d.date >= "2026-11-27" ? { ...d, hrv: 40 } : d));
const stHrv = athleteStatus({ athlete: ATHLETE, runs: runsC, diaries: lowHrv }, TODAY);
ok("estado Cargado por HRV 7 d bajo la línea base", stHrv.key === "cargado" && stHrv.reasons.length === 1 && stHrv.reasons[0].startsWith("HRV 7 d 40,0 ms"));

// Cargado por sueño: nota 5 la última semana.
const lowSleep = calm.map((d) => (d.date >= "2026-11-27" ? { ...d, sleep_rating: 5 } : d));
check("estado Cargado por sueño 5 < 6", athleteStatus({ athlete: ATHLETE, runs: runsC, diaries: lowSleep }, TODAY).reasons, [
  "Sueño medio de 7 d 5,0/10, por debajo de 6."
]);

// Historial < 28 d: primera carrera el 24-nov (30′ × RPE 3 = 90), del 30-nov al 3-dic 60′ × RPE 8 = 480/día.
// A 3-dic: aguda 4×480/7 = 274,29; crónica (desde el 24-nov, 10 días) (90 + 1920)/10 = 201; ACWR 1,36 > 1,3,
// pero con 10 días la ACWR no cuenta. HRV con 3 valores → sin línea base.
const runsE = [run("2026-11-24", 5, 30, 3), ...daily("2026-11-30", TODAY, 60, 8)];
const diariesE = diaries("2026-12-01", TODAY, { hrv: 50, sleep_rating: 7 });
const stE = athleteStatus({ athlete: ATHLETE, runs: runsE, diaries: diariesE }, TODAY);
check("historial 10 d: ACWR 1,36 calculada pero crónica incompleta", [stE.load.ratio, stE.load.history_days, stE.load.chronic_complete], [1.36, 10, false]);
check("historial < 28 d: ACWR fuera del estado → En equilibrio", stE.key, "en_equilibrio");
check("historial < 28 d y HRV < 7 valores: los dos se dicen", stE.caveats, [
  "Crónica incompleta: 10 de 28 días desde la primera carrera; la ACWR aún no cuenta.",
  "Línea base HRV con 3 de 7 valores en 28 días; la HRV aún no cuenta."
]);

// Sin datos: solo una carrera el 1-oct → nada en los 28 d hasta el 3-dic.
const stD = athleteStatus({ athlete: ATHLETE, runs: runsOld, diaries: [] }, TODAY);
check("estado Sin datos", [stD.key, stD.label], ["sin_datos", "Sin datos"]);
check("loadOn sin carga en 28 d: ratio null y banda «Sin datos»", [loadOn(runsOld, "2026-11-15").ratio, loadOn(runsOld, "2026-11-15").band.label], [null, "Sin datos"]);

// Periodo: la ACWR del resumen es la del último día del periodo.
const novA = summarizePeriod({ athlete: ATHLETE, runs: runsA, diaries: calm }, "semana", "2026-11-23", "2026-11-29", TODAY);
// A 29-nov: aguda (23…29) = (4×150 + 3×240)/7 = 188,57; crónica (2…29) = (25×150 + 3×240)/28 = 159,64; 188,57/159,64 = 1,18.
check("resumen semanal: ACWR del domingo 29-nov", [novA.ref_date, novA.load.acute, novA.load.chronic, novA.load.ratio], ["2026-11-29", 188.57, 159.64, 1.18]);

// Fechas inválidas: error con mensaje, no un cálculo silencioso.
let threw = "";
try {
  runMetrics(run("2026-02-30", 5, 30, 4), ATHLETE);
} catch (e) {
  threw = (e as Error).message;
}
check("fecha inexistente → error claro", threw, "run-analysis: fecha «2026-02-30» no existe");

console.log(`${passed} asserts OK, ${failed} fallidos`);
if (failed > 0) process.exit(1);
