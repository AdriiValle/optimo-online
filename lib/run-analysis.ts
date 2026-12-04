/**
 * Análisis de carreras y recuperación (running). Solo funciones puras: sin BD, sin `Date` con hora.
 *
 * Fuentes de cada cálculo:
 * - Zonas: 5 zonas por % de FC máx (`athletes.hr_max`, `athletes.hr_zones` = 4 límites superiores,
 *   por defecto 60/70/80/90). Plan `workflow/briefs/plan-gago-carreras-hrv.md`, «Decidido».
 * - Carga: sRPE = minutos × RPE (Foster). TRIMP Edwards = Σ minutos en zona × peso 1…5.
 * - Aguda/crónica/ACWR: copia de `acwrForDate` / `windowMean` / `ratioZone` de
 *   `Padel\Control de Carga\index.html:2635-2673` (rolling acoplado de medias diarias 7 d y 28 d,
 *   día de referencia incluido, sin contar días anteriores al primer registro; medias con 2
 *   decimales; ratio = aguda/crónica con 2 decimales, null si crónica = 0).
 * - Estado (Cargado / En equilibrio / Fresco / Sin datos): regla del plan, endurecida (ACWR solo
 *   con ≥ 28 d de historial; línea base HRV solo con ≥ 7 valores en 28 d).
 *
 * Fechas: siempre `YYYY-MM-DD`. Un `null` nunca se convierte en 0: un dato que falta no cuenta.
 */
import { startOfWeekMonday } from "./dates";

// ---------------------------------------------------------------------------
// Umbrales (exportados para que la UI los muestre tal cual)
// ---------------------------------------------------------------------------

export const DEFAULT_HR_ZONES: readonly number[] = [60, 70, 80, 90];
/** Peso Edwards de Z1…Z5. */
export const TRIMP_WEIGHTS: readonly number[] = [1, 2, 3, 4, 5];
export const ACUTE_DAYS = 7;
export const CHRONIC_DAYS = 28;
/** ACWR < 0,8 = carga baja (referencia `ratioZone`). */
export const ACWR_LOW = 0.8;
/** ACWR > 1,3 = cargado (y fin de la zona óptima de la referencia). */
export const ACWR_HIGH = 1.3;
/** ACWR > 1,5 = riesgo alto (referencia `ratioZone`). */
export const ACWR_RISK = 1.5;
export const HRV_BASELINE_MIN_VALUES = 7;
/** Cargado si HRV 7 d < media 28 d − 0,5 × DE. */
export const HRV_SD_FACTOR = 0.5;
/** Cargado si la nota de sueño media de 7 d (0–10) es < 6. */
export const SLEEP_LOW = 6;
/** Cargado si hay ≥ 2 días con molestias en 7 d. */
export const PAIN_DAYS_LOADED = 2;

// ---------------------------------------------------------------------------
// Tipos de entrada (columnas de la migración del paso 1)
// ---------------------------------------------------------------------------

/** Postgres devuelve `numeric` como texto: se acepta número o texto numérico. */
export type NumLike = number | string;
export type IsoDate = string;
export type ZoneIndex = 1 | 2 | 3 | 4 | 5;
export type FiveZones = [number, number, number, number, number];

/** Una fila de `runs`. */
export interface RunInput {
  date: IsoDate;
  distance_km: NumLike;
  duration_s: NumLike;
  avg_hr?: NumLike | null;
  max_hr?: NumLike | null;
  /** 0–10, obligatorio en la tabla. */
  rpe: NumLike | null;
  z1_s?: NumLike | null;
  z2_s?: NumLike | null;
  z3_s?: NumLike | null;
  z4_s?: NumLike | null;
  z5_s?: NumLike | null;
  pain?: boolean | null;
}

/** Una fila de `diaries` (solo lo que usa el análisis). */
export interface DiaryInput {
  date: IsoDate;
  /** HRV en ms. */
  hrv?: NumLike | null;
  /** Nota HRV 0–10. */
  hrv_score?: NumLike | null;
  /** Balance simpático/parasimpático −5…+5. */
  ans_balance?: NumLike | null;
  /** Nota de sueño 0–10. */
  sleep_rating?: NumLike | null;
  /** null = no contestado. */
  pain?: boolean | null;
}

/** Columnas de `athletes` que usa el análisis. */
export interface AthleteHrInput {
  hr_max: NumLike | null;
  /** 4 límites superiores en % de FC máx; null = por defecto 60/70/80/90. */
  hr_zones?: readonly NumLike[] | null;
}

export interface AnalysisInput {
  athlete: AthleteHrInput;
  runs: readonly RunInput[];
  diaries: readonly DiaryInput[];
}

// ---------------------------------------------------------------------------
// Utilidades
// ---------------------------------------------------------------------------

const ISO_RE = /^\d{4}-\d{2}-\d{2}$/;
const DAY_MS = 86400000;

function dayNumber(iso: IsoDate): number {
  if (typeof iso !== "string" || !ISO_RE.test(iso)) {
    throw new RangeError(`run-analysis: fecha «${String(iso)}» no es YYYY-MM-DD`);
  }
  const [y, m, d] = iso.split("-").map(Number);
  const t = Date.UTC(y, m - 1, d);
  if (fromDayNumber(t / DAY_MS) !== iso) {
    throw new RangeError(`run-analysis: fecha «${iso}» no existe`);
  }
  return t / DAY_MS;
}

function fromDayNumber(n: number): IsoDate {
  const d = new Date(n * DAY_MS);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, "0");
  const day = String(d.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

/** `iso` + `days` días (puede ser negativo). Aritmética de calendario en UTC: sin desfases. */
export function shiftIso(iso: IsoDate, days: number): IsoDate {
  return fromDayNumber(dayNumber(iso) + days);
}

/** Días de `a` a `b` (b − a). */
export function daysBetweenIso(a: IsoDate, b: IsoDate): number {
  return dayNumber(b) - dayNumber(a);
}

/** Número finito o null. `null`, `undefined`, "" o texto no numérico → null (nunca 0). */
function num(v: NumLike | null | undefined): number | null {
  if (v === null || v === undefined) return null;
  if (typeof v === "string" && v.trim() === "") return null;
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) ? n : null;
}

function round(n: number, d = 2): number {
  return +n.toFixed(d);
}

function roundOrNull(n: number | null, d = 2): number | null {
  return n === null ? null : round(n, d);
}

/** Número en español: coma decimal. */
function es(n: number, d = 2): string {
  return n.toFixed(d).replace(".", ",");
}

function inRange(date: IsoDate, from: IsoDate, to: IsoDate) {
  return date >= from && date <= to;
}

function mean(values: number[]): number | null {
  if (!values.length) return null;
  return values.reduce((s, v) => s + v, 0) / values.length;
}

// ---------------------------------------------------------------------------
// Zonas, sRPE y TRIMP por carrera
// ---------------------------------------------------------------------------

/** Límites de zona del deportista (4 ascendentes, 40–100). null → por defecto. */
export function resolveZones(hrZones: AthleteHrInput["hr_zones"]): number[] {
  if (hrZones === null || hrZones === undefined) return [...DEFAULT_HR_ZONES];
  const z = hrZones.map((v) => num(v));
  const ok =
    z.length === 4 &&
    z.every((v): v is number => v !== null) &&
    (z as number[])[0] >= 40 &&
    (z as number[])[3] <= 100 &&
    (z as number[]).every((v, i, a) => i === 0 || a[i - 1] < v);
  if (!ok) throw new RangeError(`run-analysis: hr_zones «${JSON.stringify(hrZones)}» no son 4 límites ascendentes 40–100`);
  return z as number[];
}

/**
 * Zona (1–5) de una FC con la FC máx y los límites del deportista.
 * Zona i si FC < FCmáx × límite_i / 100; el límite exacto ya es la zona siguiente. Por encima del 4.º, Z5.
 * Sin FC o sin FC máx → null.
 */
export function zoneForHr(hr: NumLike | null | undefined, athlete: AthleteHrInput): ZoneIndex | null {
  const h = num(hr);
  const max = num(athlete.hr_max);
  if (h === null || max === null || max <= 0) return null;
  const limits = resolveZones(athlete.hr_zones);
  for (let i = 0; i < 4; i++) {
    if (h < (max * limits[i]) / 100) return (i + 1) as ZoneIndex;
  }
  return 5;
}

/** sRPE = minutos × RPE. Sin RPE o sin duración → null (nunca 0). */
export function runSrpe(run: Pick<RunInput, "duration_s" | "rpe">): number | null {
  const dur = num(run.duration_s);
  const rpe = num(run.rpe);
  if (dur === null || rpe === null) return null;
  return (dur / 60) * rpe;
}

/** TRIMP Edwards a partir del tiempo por zona (segundos Z1…Z5). */
export function trimpEdwards(zoneTimeS: readonly number[]): number {
  return zoneTimeS.reduce((s, t, i) => s + (t / 60) * TRIMP_WEIGHTS[i], 0);
}

export type ZoneSource = "medido" | "estimado" | "sin_zona";

export interface RunMetrics {
  date: IsoDate;
  distance_km: number | null;
  duration_s: number | null;
  /** «medido» = tiempo por zona metido; «estimado» = toda la carrera en la zona de su FC media; «sin_zona». */
  zone_source: ZoneSource;
  /** Zona de la FC media (solo si hay FC media y FC máx). */
  avg_hr_zone: ZoneIndex | null;
  /** Segundos en Z1…Z5, o null sin zona. */
  zone_time_s: FiveZones | null;
  /** Km en Z1…Z5 (proporcionales al tiempo en cada zona), o null sin zona. */
  zone_km: FiveZones | null;
  srpe: number | null;
  /** null sin zona. */
  trimp: number | null;
  trimp_estimated: boolean;
  pain: boolean;
}

function measuredZones(run: RunInput): FiveZones | null {
  const z = [run.z1_s, run.z2_s, run.z3_s, run.z4_s, run.z5_s].map((v) => num(v));
  if (z.some((v) => v === null)) return null; // las 5 o ninguna
  const t = z as number[];
  if (t.reduce((s, v) => s + v, 0) <= 0) return null;
  return t as FiveZones;
}

export function runMetrics(run: RunInput, athlete: AthleteHrInput): RunMetrics {
  dayNumber(run.date);
  const distance = num(run.distance_km);
  const duration = num(run.duration_s);
  const avgZone = zoneForHr(run.avg_hr, athlete);
  const base = {
    date: run.date,
    distance_km: distance,
    duration_s: duration,
    avg_hr_zone: avgZone,
    srpe: runSrpe(run),
    pain: run.pain === true
  };

  const measured = measuredZones(run);
  if (measured) {
    const total = measured.reduce((s, v) => s + v, 0);
    return {
      ...base,
      zone_source: "medido",
      zone_time_s: measured,
      zone_km: distance === null ? null : (measured.map((t) => (distance * t) / total) as FiveZones),
      trimp: trimpEdwards(measured),
      trimp_estimated: false
    };
  }
  if (avgZone !== null && duration !== null) {
    const time = [0, 0, 0, 0, 0] as FiveZones;
    time[avgZone - 1] = duration;
    const km = distance === null ? null : ([0, 0, 0, 0, 0] as FiveZones);
    if (km && distance !== null) km[avgZone - 1] = distance;
    return {
      ...base,
      zone_source: "estimado",
      zone_time_s: time,
      zone_km: km,
      trimp: trimpEdwards(time),
      trimp_estimated: true
    };
  }
  return { ...base, zone_source: "sin_zona", zone_time_s: null, zone_km: null, trimp: null, trimp_estimated: false };
}

// ---------------------------------------------------------------------------
// Aguda / crónica / ACWR (método de la referencia)
// ---------------------------------------------------------------------------

/** Carga del día = Σ sRPE de las carreras del día (las que tienen sRPE). */
export function dailyLoads(runs: readonly RunInput[]): Map<IsoDate, number> {
  const m = new Map<IsoDate, number>();
  for (const r of runs) {
    dayNumber(r.date);
    const l = runSrpe(r);
    if (l === null) continue;
    m.set(r.date, (m.get(r.date) ?? 0) + l);
  }
  return m;
}

/** Primer registro de carga (primera carrera con sRPE). */
export function firstLoadDate(runs: readonly RunInput[]): IsoDate | null {
  let first: IsoDate | null = null;
  for (const [d] of dailyLoads(runs)) if (first === null || d < first) first = d;
  return first;
}

/** Copia de `windowMean` de la referencia. */
function windowMean(loadMap: Map<IsoDate, number>, endDate: IsoDate, days: number, firstDate: IsoDate | null): number | null {
  let sum = 0;
  let n = 0;
  for (let i = 0; i < days; i++) {
    const d = shiftIso(endDate, -i);
    if (firstDate && d < firstDate) continue;
    sum += loadMap.get(d) ?? 0;
    n++;
  }
  if (!n) return null;
  return +(sum / n).toFixed(2);
}

export interface Acwr {
  acute: number;
  chronic: number;
  ratio: number | null;
}

/** Copia de `acwrForDate` de la referencia, con la carga diaria = Σ sRPE del día. */
export function acwrForDate(runs: readonly RunInput[], date: IsoDate): Acwr | null {
  if (!runs.length || !date) return null;
  dayNumber(date);
  const loadMap = dailyLoads(runs);
  const first = firstLoadDate(runs);
  if (!first || date < first) return null;
  const acute = windowMean(loadMap, date, ACUTE_DAYS, first);
  const chronic = windowMean(loadMap, date, CHRONIC_DAYS, first);
  if (acute == null || chronic == null) return null;
  const ratio = chronic > 0 ? +(acute / chronic).toFixed(2) : null;
  return { acute, chronic, ratio };
}

export type AcwrBandKey = "baja" | "optima" | "precaucion" | "riesgo";

/** Copia de `ratioZone` de la referencia: < 0,8 baja · ≤ 1,3 óptima · ≤ 1,5 precaución · > 1,5 riesgo. */
export function acwrBand(ratio: number | null): { key: AcwrBandKey | null; label: string } {
  if (ratio == null) return { key: null, label: "Sin datos" };
  if (ratio < ACWR_LOW) return { key: "baja", label: "Carga baja" };
  if (ratio <= ACWR_HIGH) return { key: "optima", label: "Zona óptima" };
  if (ratio <= ACWR_RISK) return { key: "precaucion", label: "Precaución" };
  return { key: "riesgo", label: "Riesgo alto" };
}

export interface LoadPoint {
  date: IsoDate;
  /** Media diaria de sRPE en 7 d. */
  acute: number | null;
  /** Media diaria de sRPE en 28 d. */
  chronic: number | null;
  ratio: number | null;
  band: { key: AcwrBandKey | null; label: string };
  first_date: IsoDate | null;
  /** Días desde la primera carrera hasta `date`, ambos incluidos. */
  history_days: number;
  /** true con ≥ 28 d de historial: solo entonces la ACWR entra en el estado. */
  chronic_complete: boolean;
}

export function loadOn(runs: readonly RunInput[], date: IsoDate): LoadPoint {
  const first = firstLoadDate(runs);
  const r = acwrForDate(runs, date);
  const history = first && first <= date ? daysBetweenIso(first, date) + 1 : 0;
  return {
    date,
    acute: r ? r.acute : null,
    chronic: r ? r.chronic : null,
    ratio: r ? r.ratio : null,
    band: acwrBand(r ? r.ratio : null),
    first_date: first,
    history_days: history,
    chronic_complete: history >= CHRONIC_DAYS
  };
}

// ---------------------------------------------------------------------------
// Recuperación: HRV, sueño, molestias
// ---------------------------------------------------------------------------

type DiaryNumField = "hrv" | "hrv_score" | "ans_balance" | "sleep_rating";

function diaryValues(diaries: readonly DiaryInput[], field: DiaryNumField, from: IsoDate, to: IsoDate): number[] {
  const out: number[] = [];
  for (const d of diaries) {
    dayNumber(d.date);
    if (!inRange(d.date, from, to)) continue;
    const v = num(d[field]);
    if (v !== null) out.push(v);
  }
  return out;
}

/** Media de un campo del diario entre `from` y `to` (incluidos); null sin valores. */
export function diaryMean(diaries: readonly DiaryInput[], field: DiaryNumField, from: IsoDate, to: IsoDate) {
  const v = diaryValues(diaries, field, from, to);
  return { mean: mean(v), n: v.length };
}

export interface HrvBaseline {
  from: IsoDate;
  to: IsoDate;
  /** Valores de HRV en la ventana de 28 d. */
  n: number;
  /** true con ≥ 7 valores. */
  ok: boolean;
  mean: number | null;
  /** Desviación típica muestral (n − 1). */
  sd: number | null;
}

/** Línea base HRV: media y DE de los 28 d que acaban en `date`; exige ≥ 7 valores. */
export function hrvBaseline(diaries: readonly DiaryInput[], date: IsoDate): HrvBaseline {
  const from = shiftIso(date, -(CHRONIC_DAYS - 1));
  const v = diaryValues(diaries, "hrv", from, date);
  if (v.length < HRV_BASELINE_MIN_VALUES) return { from, to: date, n: v.length, ok: false, mean: null, sd: null };
  const m = mean(v) as number;
  const sd = Math.sqrt(v.reduce((s, x) => s + (x - m) ** 2, 0) / (v.length - 1));
  return { from, to: date, n: v.length, ok: true, mean: m, sd };
}

/** Días (ordenados) con molestias: `diaries.pain = true` o alguna carrera del día con `pain = true`. */
export function painDays(input: Pick<AnalysisInput, "runs" | "diaries">, from: IsoDate, to: IsoDate): IsoDate[] {
  const s = new Set<IsoDate>();
  for (const d of input.diaries) if (d.pain === true && inRange(d.date, from, to)) s.add(d.date);
  for (const r of input.runs) if (r.pain === true && inRange(r.date, from, to)) s.add(r.date);
  return [...s].sort();
}

// ---------------------------------------------------------------------------
// Estado actual
// ---------------------------------------------------------------------------

export type StatusKey = "cargado" | "en_equilibrio" | "fresco" | "sin_datos";

export const STATUS_LABEL: Record<StatusKey, string> = {
  cargado: "Cargado",
  en_equilibrio: "En equilibrio",
  fresco: "Fresco",
  sin_datos: "Sin datos"
};

export interface AthleteStatus {
  date: IsoDate;
  key: StatusKey;
  label: string;
  /** Por qué sale este estado. */
  reasons: string[];
  /** Criterios que no cuentan todavía (datos insuficientes) y por qué. */
  caveats: string[];
  load: LoadPoint;
  /** Media de HRV de los últimos 7 d (ms). */
  hrv7: number | null;
  hrv_baseline: HrvBaseline;
  /** Media de la nota de sueño de los últimos 7 d (0–10). */
  sleep7: number | null;
  pain_days7: IsoDate[];
}

/**
 * Estado a fecha `today`:
 * - «Sin datos» si no hay ni carreras ni diario en los 28 d que acaban en `today`.
 * - «Cargado» si ACWR > 1,3 (solo con crónica completa) o HRV 7 d < línea base − 0,5 DE (solo con
 *   ≥ 7 valores) o sueño 7 d < 6 o ≥ 2 días con molestias en 7 d.
 * - «Fresco» si ACWR < 0,8 y HRV 7 d ≥ línea base (los dos criterios tienen que contar).
 * - Si no, «En equilibrio».
 */
export function athleteStatus(input: AnalysisInput, today: IsoDate): AthleteStatus {
  dayNumber(today);
  const from28 = shiftIso(today, -(CHRONIC_DAYS - 1));
  const from7 = shiftIso(today, -(ACUTE_DAYS - 1));
  const runs = input.runs.filter((r) => r.date <= today);
  const load = loadOn(runs, today);
  const baseline = hrvBaseline(input.diaries, today);
  const hrv7 = diaryMean(input.diaries, "hrv", from7, today).mean;
  const sleep7 = diaryMean(input.diaries, "sleep_rating", from7, today).mean;
  const pain7 = painDays(input, from7, today);
  const reasons: string[] = [];
  const caveats: string[] = [];
  const common = { date: today, load, hrv7, hrv_baseline: baseline, sleep7, pain_days7: pain7 };

  const anyData =
    runs.some((r) => inRange(r.date, from28, today)) || input.diaries.some((d) => inRange(d.date, from28, today));
  if (!anyData) {
    reasons.push("Ni carreras ni diario en los últimos 28 días.");
    return { ...common, key: "sin_datos", label: STATUS_LABEL.sin_datos, reasons, caveats };
  }

  // ¿Qué criterios cuentan?
  const acwrCounts = load.chronic_complete && load.ratio !== null;
  if (!load.first_date || load.first_date > today) {
    caveats.push("Sin carreras con RPE: no hay ACWR.");
  } else if (!load.chronic_complete) {
    caveats.push(`Crónica incompleta: ${load.history_days} de ${CHRONIC_DAYS} días desde la primera carrera; la ACWR aún no cuenta.`);
  } else if (load.ratio === null) {
    caveats.push("Crónica 0: la ACWR no tiene valor y no cuenta.");
  }
  const hrvCounts = baseline.ok && hrv7 !== null;
  if (!baseline.ok) {
    caveats.push(`Línea base HRV con ${baseline.n} de ${HRV_BASELINE_MIN_VALUES} valores en 28 días; la HRV aún no cuenta.`);
  } else if (hrv7 === null) {
    caveats.push("Sin HRV en los últimos 7 días; la HRV no cuenta.");
  }
  if (sleep7 === null) caveats.push("Sin nota de sueño en los últimos 7 días.");

  // Cargado
  if (acwrCounts && (load.ratio as number) > ACWR_HIGH) {
    reasons.push(`ACWR ${es(load.ratio as number)} por encima de ${es(ACWR_HIGH, 1)} (aguda ${es(load.acute as number)} / crónica ${es(load.chronic as number)} sRPE al día).`);
  }
  if (hrvCounts) {
    const thr = (baseline.mean as number) - HRV_SD_FACTOR * (baseline.sd as number);
    if ((hrv7 as number) < thr) {
      reasons.push(`HRV 7 d ${es(hrv7 as number, 1)} ms por debajo de la línea base menos media DE (${es(baseline.mean as number, 1)} − 0,5 × ${es(baseline.sd as number, 1)} = ${es(thr, 1)} ms).`);
    }
  }
  if (sleep7 !== null && sleep7 < SLEEP_LOW) {
    reasons.push(`Sueño medio de 7 d ${es(sleep7, 1)}/10, por debajo de ${SLEEP_LOW}.`);
  }
  if (pain7.length >= PAIN_DAYS_LOADED) {
    reasons.push(`${pain7.length} días con molestias en los últimos 7 días.`);
  }
  if (reasons.length) return { ...common, key: "cargado", label: STATUS_LABEL.cargado, reasons, caveats };

  // Fresco
  if (acwrCounts && hrvCounts && (load.ratio as number) < ACWR_LOW && (hrv7 as number) >= (baseline.mean as number)) {
    reasons.push(`ACWR ${es(load.ratio as number)} por debajo de ${es(ACWR_LOW, 1)} y HRV 7 d ${es(hrv7 as number, 1)} ms ≥ línea base ${es(baseline.mean as number, 1)} ms.`);
    return { ...common, key: "fresco", label: STATUS_LABEL.fresco, reasons, caveats };
  }

  reasons.push(
    acwrCounts
      ? `ACWR ${es(load.ratio as number)} (${load.band.label.toLowerCase()}) y ningún criterio de carga ni de recuperación en alerta.`
      : "Ningún criterio de carga ni de recuperación en alerta."
  );
  return { ...common, key: "en_equilibrio", label: STATUS_LABEL.en_equilibrio, reasons, caveats };
}

// ---------------------------------------------------------------------------
// Resúmenes por semana (lunes–domingo) y por mes natural
// ---------------------------------------------------------------------------

export type PeriodKind = "semana" | "mes";

export interface ZoneSummary {
  zone: ZoneIndex;
  time_s: number;
  km: number;
  /** true si parte de este tiempo/km sale de la FC media (carrera sin tiempo por zona). */
  estimated: boolean;
}

export interface PeriodSummary {
  kind: PeriodKind;
  start: IsoDate;
  end: IsoDate;
  /** Día al que se calculan aguda/crónica/ACWR y línea base: el último del periodo o `today` si el periodo está en curso. */
  ref_date: IsoDate;
  runs: number;
  distance_km: number;
  duration_s: number;
  zones: ZoneSummary[];
  /** Carreras sin zona (sin tiempo por zona y sin FC media o sin FC máx). */
  unzoned: { runs: number; km: number; time_s: number };
  srpe: number;
  /** Σ TRIMP de las carreras con zona; null si hay carreras y ninguna tiene zona. */
  trimp: number | null;
  trimp_estimated: boolean;
  /** Carreras que no suman TRIMP por no tener zona. */
  trimp_missing_runs: number;
  load: LoadPoint;
  hrv_avg: number | null;
  hrv_n: number;
  hrv_baseline: HrvBaseline;
  hrv_score_avg: number | null;
  ans_balance_avg: number | null;
  sleep_rating_avg: number | null;
  pain_days: IsoDate[];
}

export function weekBounds(date: IsoDate): { start: IsoDate; end: IsoDate } {
  dayNumber(date);
  const start = startOfWeekMonday(date);
  return { start, end: shiftIso(start, 6) };
}

export function monthBounds(date: IsoDate): { start: IsoDate; end: IsoDate } {
  dayNumber(date);
  const [y, m] = date.split("-").map(Number);
  const start = `${date.slice(0, 7)}-01`;
  const end = fromDayNumber(Date.UTC(y, m, 0) / DAY_MS); // día 0 del mes siguiente = último de este
  return { start, end };
}

/** Resumen de [start, end]. `today` limita el día de referencia en un periodo en curso. */
export function summarizePeriod(input: AnalysisInput, kind: PeriodKind, start: IsoDate, end: IsoDate, today: IsoDate): PeriodSummary {
  dayNumber(start);
  dayNumber(end);
  dayNumber(today);
  const refDate = end < today ? end : today;
  const runs = input.runs.filter((r) => inRange(r.date, start, end));
  const metrics = runs.map((r) => runMetrics(r, input.athlete));

  const time = [0, 0, 0, 0, 0];
  const km = [0, 0, 0, 0, 0];
  const est = [false, false, false, false, false];
  const unzoned = { runs: 0, km: 0, time_s: 0 };
  let distance = 0;
  let duration = 0;
  let srpe = 0;
  let trimp = 0;
  let trimpRuns = 0;
  let trimpEstimated = false;
  for (const m of metrics) {
    if (m.distance_km !== null) distance += m.distance_km;
    if (m.duration_s !== null) duration += m.duration_s;
    if (m.srpe !== null) srpe += m.srpe;
    if (m.trimp !== null) {
      trimp += m.trimp;
      trimpRuns++;
      if (m.trimp_estimated) trimpEstimated = true;
    }
    if (m.zone_time_s) {
      m.zone_time_s.forEach((t, i) => {
        time[i] += t;
        if (m.zone_source === "estimado" && t > 0) est[i] = true;
      });
      m.zone_km?.forEach((k, i) => (km[i] += k));
    } else {
      unzoned.runs++;
      if (m.distance_km !== null) unzoned.km += m.distance_km;
      if (m.duration_s !== null) unzoned.time_s += m.duration_s;
    }
  }

  const loadRuns = input.runs.filter((r) => r.date <= refDate);
  const hrv = diaryMean(input.diaries, "hrv", start, end);
  return {
    kind,
    start,
    end,
    ref_date: refDate,
    runs: runs.length,
    distance_km: round(distance),
    duration_s: Math.round(duration),
    zones: time.map((t, i) => ({ zone: (i + 1) as ZoneIndex, time_s: Math.round(t), km: round(km[i]), estimated: est[i] })),
    unzoned: { runs: unzoned.runs, km: round(unzoned.km), time_s: Math.round(unzoned.time_s) },
    srpe: round(srpe, 1),
    trimp: runs.length > 0 && trimpRuns === 0 ? null : round(trimp, 1),
    trimp_estimated: trimpEstimated,
    trimp_missing_runs: runs.length - trimpRuns,
    load: loadOn(loadRuns, refDate),
    hrv_avg: roundOrNull(hrv.mean, 1),
    hrv_n: hrv.n,
    hrv_baseline: hrvBaseline(input.diaries, refDate),
    hrv_score_avg: roundOrNull(diaryMean(input.diaries, "hrv_score", start, end).mean, 1),
    ans_balance_avg: roundOrNull(diaryMean(input.diaries, "ans_balance", start, end).mean, 1),
    sleep_rating_avg: roundOrNull(diaryMean(input.diaries, "sleep_rating", start, end).mean, 1),
    pain_days: painDays(input, start, end)
  };
}

/** Las `count` semanas (lunes–domingo) que acaban en la de `today`, de la más antigua a la actual. */
export function weeklySummaries(input: AnalysisInput, today: IsoDate, count = 12): PeriodSummary[] {
  const { start } = weekBounds(today);
  const out: PeriodSummary[] = [];
  for (let i = count - 1; i >= 0; i--) {
    const s = shiftIso(start, -7 * i);
    out.push(summarizePeriod(input, "semana", s, shiftIso(s, 6), today));
  }
  return out;
}

/** Los `count` meses naturales que acaban en el de `today`, del más antiguo al actual. */
export function monthlySummaries(input: AnalysisInput, today: IsoDate, count = 6): PeriodSummary[] {
  dayNumber(today);
  const [y, m] = today.split("-").map(Number);
  const out: PeriodSummary[] = [];
  for (let i = count - 1; i >= 0; i--) {
    const first = fromDayNumber(Date.UTC(y, m - 1 - i, 1) / DAY_MS);
    const { start, end } = monthBounds(first);
    out.push(summarizePeriod(input, "mes", start, end, today));
  }
  return out;
}
