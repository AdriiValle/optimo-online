"use client";

/**
 * Análisis de carreras y recuperación (running, solo admin). Va encima del `Analisis` del diario.
 * Todas las cifras salen de `lib/run-analysis.ts` (`athleteStatus`, `weeklySummaries`,
 * `monthlySummaries`): aquí solo se formatean y se dibujan. Un `null` se pinta «—», nunca 0.
 */
import { useMemo, useState, type CSSProperties } from "react";
import { MONTHS_ES } from "@/lib/dates";
import {
  ACWR_HIGH,
  ACWR_LOW,
  ACWR_RISK,
  CHRONIC_DAYS,
  HRV_BASELINE_MIN_VALUES,
  HRV_SD_FACTOR,
  PAIN_DAYS_LOADED,
  SLEEP_LOW,
  athleteStatus,
  monthlySummaries,
  resolveZones,
  weeklySummaries,
  type AnalysisInput,
  type AthleteStatus,
  type LoadPoint,
  type PeriodKind,
  type PeriodSummary
} from "@/lib/run-analysis";
import { zoneRange } from "@/app/nutricion/[athleteId]/athlete-profile-form";

type Props = {
  input: AnalysisInput;
  /** Día de referencia (servidor): el mismo en SSR y en el cliente. */
  today: string;
};

const WEEKS = 12;
const MONTHS = 6;

// ---------------------------------------------------------------------------
// Formato (sin cálculo: solo cómo se escribe una cifra ya calculada)
// ---------------------------------------------------------------------------

const nf = new Map<string, Intl.NumberFormat>();
function fmt(n: number | null | undefined, digits = 1, fixed = false): string {
  if (n === null || n === undefined || !Number.isFinite(n)) return "—";
  const key = `${digits}-${fixed}`;
  let f = nf.get(key);
  if (!f) {
    f = new Intl.NumberFormat("es-ES", { minimumFractionDigits: fixed ? digits : 0, maximumFractionDigits: digits });
    nf.set(key, f);
  }
  return f.format(n);
}

function fmtSigned(n: number | null | undefined, digits = 1): string {
  if (n === null || n === undefined) return "—";
  return n > 0 ? `+${fmt(n, digits)}` : fmt(n, digits);
}

/** Segundos → «3 h 05 min» / «45 min» / «0 min». */
function fmtDuration(s: number | null | undefined): string {
  if (s === null || s === undefined) return "—";
  const totalMin = Math.round(s / 60);
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  return h > 0 ? `${h} h ${String(m).padStart(2, "0")} min` : `${m} min`;
}

function dayMonth(iso: string) {
  const [, m, d] = iso.split("-").map(Number);
  return `${d} ${MONTHS_ES[m - 1].slice(0, 3).toLowerCase()}`;
}

function monthName(iso: string, short = false) {
  const [y, m] = iso.split("-").map(Number);
  const name = MONTHS_ES[m - 1];
  return short ? name.slice(0, 3).toLowerCase() : `${name} ${y}`;
}

function periodTitle(p: PeriodSummary) {
  return p.kind === "semana" ? `Semana del ${dayMonth(p.start)} al ${dayMonth(p.end)}` : monthName(p.start);
}

function periodShort(p: PeriodSummary) {
  return p.kind === "semana" ? dayMonth(p.start) : monthName(p.start, true);
}

const inProgress = (p: PeriodSummary) => p.ref_date < p.end;

// ---------------------------------------------------------------------------
// Piezas
// ---------------------------------------------------------------------------

function Metric({
  label,
  value,
  unit,
  sub,
  metric,
  empty
}: {
  label: string;
  value: string;
  unit?: string;
  sub?: string | null;
  metric: string;
  empty?: boolean;
}) {
  const none = empty ?? value === "—";
  return (
    <div className="ra-metric" data-metric={metric}>
      <dt>{label}</dt>
      <dd>
        <span className={none ? "an-num an-num--none" : "an-num"} data-value>
          {value}
        </span>
        {!none && unit ? <span className="an-unit">{unit}</span> : null}
      </dd>
      {sub ? <dd className="ra-sub">{sub}</dd> : null}
    </div>
  );
}

function acwrSub(load: LoadPoint): string {
  if (!load.first_date || load.first_date > load.date) return "Sin carreras con RPE";
  if (!load.chronic_complete) return `Crónica incompleta: ${load.history_days} de ${CHRONIC_DAYS} días`;
  if (load.ratio === null) return "Crónica 0: sin ratio";
  return load.band.label;
}

const STATUS_TONE: Record<AthleteStatus["key"], string> = {
  cargado: "warn",
  en_equilibrio: "neutral",
  fresco: "ok",
  sin_datos: "none"
};

function StatusIcon({ k }: { k: AthleteStatus["key"] }) {
  const common = {
    viewBox: "0 0 20 20",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.8,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true
  };
  if (k === "cargado")
    return (
      <svg {...common}>
        <path d="M10 3.2 17.4 16H2.6L10 3.2Z" />
        <path d="M10 8.3v3.6M10 14.1v.1" />
      </svg>
    );
  if (k === "fresco")
    return (
      <svg {...common}>
        <circle cx="10" cy="10" r="7.2" />
        <path d="m6.9 10.2 2.2 2.2 4-4.4" />
      </svg>
    );
  if (k === "en_equilibrio")
    return (
      <svg {...common}>
        <circle cx="10" cy="10" r="7.2" />
        <path d="M6.6 10h6.8" />
      </svg>
    );
  return (
    <svg {...common}>
      <circle cx="10" cy="10" r="7.2" strokeDasharray="2.4 2.4" />
    </svg>
  );
}

function StatusCard({ status }: { status: AthleteStatus }) {
  const { load, hrv_baseline: base } = status;
  const noData = status.key === "sin_datos";
  return (
    <section className={`card ra-status ra-status--${STATUS_TONE[status.key]}`} aria-labelledby="ra-status-title" data-status={status.key}>
      <div className="ra-status-head">
        <h3 className="ra-eyebrow" id="ra-status-title">
          Estado a {dayMonth(status.date)}
        </h3>
        <p className="ra-badge">
          <StatusIcon k={status.key} />
          <span data-status-label>{status.label}</span>
        </p>
      </div>
      <ul className="ra-reasons">
        {status.reasons.map((r) => (
          <li key={r}>{r}</li>
        ))}
      </ul>
      {noData ? null : (
        <dl className="ra-metrics ra-metrics--status">
          <Metric
            metric="status-acwr"
            label="ACWR"
            value={load.ratio === null ? "—" : fmt(load.ratio, 2, true)}
            sub={
              load.acute !== null && load.chronic !== null
                ? `${acwrSub(load)} · aguda ${fmt(load.acute, 2)} / crónica ${fmt(load.chronic, 2)}`
                : acwrSub(load)
            }
          />
          <Metric
            metric="status-hrv"
            label="HRV 7 d"
            value={fmt(status.hrv7, 1)}
            unit="ms"
            sub={
              base.ok
                ? `Línea base ${fmt(base.mean, 1)} ± ${fmt(base.sd, 1)} ms`
                : `Línea base: ${base.n} de ${HRV_BASELINE_MIN_VALUES} valores`
            }
          />
          <Metric metric="status-sleep" label="Sueño 7 d" value={fmt(status.sleep7, 1)} unit="/10" />
          <Metric
            metric="status-pain"
            label="Días con molestias 7 d"
            value={String(status.pain_days7.length)}
            empty={false}
            sub={status.pain_days7.length ? status.pain_days7.map(dayMonth).join(", ") : null}
          />
        </dl>
      )}
      {status.caveats.length ? (
        <div className="ra-caveats">
          <p className="ra-caveats-title">Aún no cuenta para el estado</p>
          <ul>
            {status.caveats.map((c) => (
              <li key={c}>{c}</li>
            ))}
          </ul>
        </div>
      ) : null}
      {noData ? null : (
        <p className="ra-rule">
          Cargado: ACWR &gt; {fmt(ACWR_HIGH, 1)}, HRV 7 d bajo la línea base − {fmt(HRV_SD_FACTOR, 1)} DE, sueño 7 d &lt; {SLEEP_LOW} o ≥{" "}
          {PAIN_DAYS_LOADED} días con molestias. Fresco: ACWR &lt; {fmt(ACWR_LOW, 1)} y HRV 7 d ≥ línea base.
        </p>
      )}
    </section>
  );
}

/** Barra segmentada Z1–Z5 (un todo en partes). Una parte a 0 no se dibuja. */
function ZoneBar({ label, values, format, estimated }: { label: string; values: number[]; format: (n: number) => string; estimated: boolean[] }) {
  const total = values.reduce((s, v) => s + v, 0);
  const parts = values.map((v, i) => ({ v, i })).filter((p) => p.v > 0);
  const name = `${label}: ${values.map((v, i) => `Z${i + 1} ${format(v)}${estimated[i] ? " (estimado)" : ""}`).join(", ")}`;
  return (
    <div className="ra-zbar-row">
      <p className="ra-zbar-label">{label}</p>
      <div className="ra-zbar" role="img" aria-label={name}>
        {parts.map(({ v, i }) => (
          <span
            key={i}
            className={`ra-zpart ra-z${i + 1}`}
            style={{ flexGrow: v } as CSSProperties}
            title={`Z${i + 1}: ${format(v)}${estimated[i] ? " (estimado)" : ""}`}
          >
            {v / total >= 0.12 ? `Z${i + 1}` : ""}
          </span>
        ))}
      </div>
    </div>
  );
}

function ZonesCard({ p, zones, hrMax }: { p: PeriodSummary; zones: number[]; hrMax: number | null }) {
  const km = p.zones.map((z) => z.km);
  const time = p.zones.map((z) => z.time_s);
  const est = p.zones.map((z) => z.estimated);
  const anyZone = time.some((t) => t > 0);
  const anyEst = est.some(Boolean);
  return (
    <section className="card an-card ra-zones" aria-labelledby="ra-zones-title">
      <h3 className="an-card-title" id="ra-zones-title">
        Zonas de FC
      </h3>
      {anyZone ? (
        <>
          <ZoneBar label="Km" values={km} estimated={est} format={(n) => `${fmt(n, 2)} km`} />
          <ZoneBar label="Tiempo" values={time} estimated={est} format={(n) => fmtDuration(n)} />
          <table className="ra-ztable">
            <thead>
              <tr>
                <th scope="col">Zona</th>
                <th scope="col" className="ra-num">
                  Km
                </th>
                <th scope="col" className="ra-num">
                  Tiempo
                </th>
              </tr>
            </thead>
            <tbody>
              {p.zones.map((z, i) => (
                <tr key={z.zone} data-zone={z.zone}>
                  <th scope="row">
                    <span className={`ra-swatch ra-z${z.zone}`} aria-hidden="true" />
                    <span className="ra-zname">Z{z.zone}</span>
                    <span className="ra-zrange">{zoneRange(zones, i, hrMax)}</span>
                    {z.estimated ? (
                      <span className="ra-est" title="Estimado desde la FC media">
                        estimado
                      </span>
                    ) : null}
                  </th>
                  <td className="ra-num" data-km>
                    {fmt(z.km, 2)}
                  </td>
                  <td className="ra-num" data-time>
                    {fmtDuration(z.time_s)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      ) : (
        <p className="ra-none">{p.runs ? "Ninguna carrera de este periodo tiene zona." : "Sin carreras en este periodo."}</p>
      )}
      {anyEst ? <p className="ra-foot">«Estimado»: carreras sin tiempo por zona, contadas enteras en la zona de su FC media.</p> : null}
      {p.unzoned.runs > 0 ? (
        <p className="ra-foot" data-unzoned>
          Sin zona: {p.unzoned.runs} {p.unzoned.runs === 1 ? "carrera" : "carreras"} · {fmt(p.unzoned.km, 2)} km ·{" "}
          {fmtDuration(p.unzoned.time_s)} (sin FC media{hrMax == null ? " o sin FC máx" : ""}).
        </p>
      ) : null}
    </section>
  );
}

function TrendChart({
  periods,
  selected,
  onSelect
}: {
  periods: PeriodSummary[];
  selected: number;
  onSelect: (i: number) => void;
}) {
  const max = Math.max(0, ...periods.map((p) => p.distance_km));
  const kind = periods[0]?.kind ?? "semana";
  return (
    <section className="card an-card ra-trend" aria-labelledby="ra-trend-title">
      <div className="ra-trend-head">
        <h3 className="an-card-title" id="ra-trend-title">
          Km por {kind === "semana" ? "semana" : "mes"}
        </h3>
        <span className="ra-trend-hint">
          {kind === "semana" ? `Últimas ${periods.length} semanas` : `Últimos ${periods.length} meses`} · pulsa una barra
        </span>
      </div>
      <div className={`ra-cols ra-cols--${kind}`} role="group" aria-label={`Km por ${kind}`}>
        {periods.map((p, i) => {
          const h = max > 0 ? (p.distance_km / max) * 100 : 0;
          const label = `${periodTitle(p)}: ${fmt(p.distance_km, 2)} km, ${p.runs} ${p.runs === 1 ? "carrera" : "carreras"}`;
          return (
            <button
              key={p.start}
              type="button"
              className="ra-col"
              aria-pressed={i === selected}
              aria-label={label}
              title={label}
              onClick={() => onSelect(i)}
            >
              <span className="ra-col-plot" style={{ "--h": `${h}%` } as CSSProperties}>
                <span className={p.distance_km > 0 ? "ra-col-bar" : "ra-col-bar ra-col-bar--zero"} />
                {i === selected ? <span className="ra-col-value">{fmt(p.distance_km, 1)}</span> : null}
              </span>
              <span className="ra-col-x" aria-hidden="true">
                {kind === "mes" || (periods.length - 1 - i) % 3 === 0 || i === selected ? periodShort(p) : ""}
              </span>
            </button>
          );
        })}
      </div>
      {max === 0 ? <p className="ra-none">Sin carreras en estas {kind === "semana" ? "semanas" : "meses"}.</p> : null}
      <details className="ra-table-wrap">
        <summary>Ver tabla</summary>
        <div className="ra-table-scroll">
          <table className="ra-table">
            <thead>
              <tr>
                <th scope="col">{kind === "semana" ? "Semana" : "Mes"}</th>
                <th scope="col" className="ra-num">Km</th>
                <th scope="col" className="ra-num">Carreras</th>
                <th scope="col" className="ra-num">Tiempo</th>
                <th scope="col" className="ra-num">sRPE</th>
                <th scope="col" className="ra-num">ACWR</th>
                <th scope="col" className="ra-num">HRV</th>
                <th scope="col" className="ra-num">Sueño</th>
                <th scope="col" className="ra-num">Molestias</th>
              </tr>
            </thead>
            <tbody>
              {[...periods].reverse().map((p) => (
                <tr key={p.start}>
                  <th scope="row">{periodShort(p)}{p.kind === "mes" ? "" : ` – ${dayMonth(p.end)}`}</th>
                  <td className="ra-num">{fmt(p.distance_km, 2)}</td>
                  <td className="ra-num">{p.runs}</td>
                  <td className="ra-num">{fmtDuration(p.duration_s)}</td>
                  <td className="ra-num">{fmt(p.srpe, 1)}</td>
                  <td className="ra-num">
                    {p.load.ratio === null ? "—" : fmt(p.load.ratio, 2, true)}
                    {p.load.ratio !== null && !p.load.chronic_complete ? "*" : ""}
                  </td>
                  <td className="ra-num">{fmt(p.hrv_avg, 1)}</td>
                  <td className="ra-num">{fmt(p.sleep_rating_avg, 1)}</td>
                  <td className="ra-num">{p.pain_days.length}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="ra-foot">* Crónica incompleta (menos de {CHRONIC_DAYS} días desde la primera carrera).</p>
      </details>
    </section>
  );
}

function PeriodDetail({ p, zones, hrMax }: { p: PeriodSummary; zones: number[]; hrMax: number | null }) {
  const base = p.hrv_baseline;
  const hrvLabel = p.kind === "semana" ? "HRV media 7 d" : "HRV media del mes";
  return (
    <div className="ra-detail" data-period={`${p.kind}:${p.start}`}>
      <section className="card an-card" aria-labelledby="ra-vol-title">
        <h3 className="an-card-title" id="ra-vol-title">
          Volumen
        </h3>
        <dl className="ra-metrics">
          <Metric metric="km" label="Distancia" value={fmt(p.distance_km, 2)} unit="km" empty={false} />
          <Metric metric="runs" label="Carreras" value={String(p.runs)} empty={false} />
          <Metric metric="time" label="Tiempo" value={fmtDuration(p.duration_s)} empty={false} />
        </dl>
      </section>
      <section className="card an-card" aria-labelledby="ra-load-title">
        <h3 className="an-card-title" id="ra-load-title">
          Carga
        </h3>
        <dl className="ra-metrics">
          <Metric metric="srpe" label="sRPE" value={fmt(p.srpe, 1)} unit="UA" empty={false} sub="min × RPE" />
          <Metric
            metric="trimp"
            label="TRIMP"
            value={fmt(p.trimp, 1)}
            unit="UA"
            sub={
              [p.trimp_estimated ? "estimado en parte" : null, p.trimp_missing_runs > 0 ? `${p.trimp_missing_runs} sin zona` : null]
                .filter(Boolean)
                .join(" · ") || "Edwards"
            }
          />
          <Metric
            metric="acwr"
            label={`ACWR a ${dayMonth(p.ref_date)}`}
            value={p.load.ratio === null ? "—" : fmt(p.load.ratio, 2, true)}
            sub={acwrSub(p.load)}
          />
          <Metric metric="acute" label="Aguda 7 d" value={fmt(p.load.acute, 2)} unit="UA/día" />
          <Metric metric="chronic" label="Crónica 28 d" value={fmt(p.load.chronic, 2)} unit="UA/día" />
        </dl>
        <p className="ra-foot">
          Tramos ACWR: &lt; {fmt(ACWR_LOW, 1)} baja · ≤ {fmt(ACWR_HIGH, 1)} óptima · ≤ {fmt(ACWR_RISK, 1)} precaución · &gt;{" "}
          {fmt(ACWR_RISK, 1)} riesgo.
        </p>
      </section>
      <ZonesCard p={p} zones={zones} hrMax={hrMax} />
      <section className="card an-card" aria-labelledby="ra-rec-title">
        <h3 className="an-card-title" id="ra-rec-title">
          Recuperación
        </h3>
        <dl className="ra-metrics">
          <Metric
            metric="hrv"
            label={hrvLabel}
            value={fmt(p.hrv_avg, 1)}
            unit="ms"
            sub={
              base.ok
                ? `Línea base ${fmt(base.mean, 1)} ± ${fmt(base.sd, 1)} ms`
                : `Línea base: ${base.n} de ${HRV_BASELINE_MIN_VALUES} valores`
            }
          />
          <Metric metric="hrv-score" label="Nota HRV" value={fmt(p.hrv_score_avg, 1)} unit="/10" />
          <Metric metric="ans" label="Balance S/P" value={fmtSigned(p.ans_balance_avg, 1)} sub="−5 simpático · +5 parasimpático" />
          <Metric metric="sleep" label="Sueño" value={fmt(p.sleep_rating_avg, 1)} unit="/10" />
          <Metric
            metric="pain"
            label="Días con molestias"
            value={String(p.pain_days.length)}
            empty={false}
            sub={p.pain_days.length ? p.pain_days.map(dayMonth).join(", ") : null}
          />
        </dl>
      </section>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Vista
// ---------------------------------------------------------------------------

export function RunAnalysis({ input, today }: Props) {
  const status = useMemo(() => athleteStatus(input, today), [input, today]);
  const weeks = useMemo(() => weeklySummaries(input, today, WEEKS), [input, today]);
  const months = useMemo(() => monthlySummaries(input, today, MONTHS), [input, today]);
  const zones = useMemo(() => resolveZones(input.athlete.hr_zones), [input.athlete.hr_zones]);
  const hrMax = input.athlete.hr_max === null ? null : Number(input.athlete.hr_max);
  const [kind, setKind] = useState<PeriodKind>("semana");
  const [sel, setSel] = useState<Record<PeriodKind, number>>({ semana: WEEKS - 1, mes: MONTHS - 1 });

  const empty = input.runs.length === 0 && input.diaries.length === 0;
  const periods = kind === "semana" ? weeks : months;
  const idx = sel[kind];
  const p = periods[idx];
  const select = (i: number) => setSel((s) => ({ ...s, [kind]: Math.max(0, Math.min(periods.length - 1, i)) }));

  return (
    <div className="ra-wrap" aria-label="Carreras y recuperación">
      <StatusCard status={status} />
      {empty ? (
        <section className="card state ra-empty" role="status">
          <svg className="state-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M4 19h16M7 16V11M12 16V7M17 16v-3" />
          </svg>
          <p className="state-title">Aún no hay carreras ni recuperación</p>
          <p className="state-text">Cuando registre carreras o su recuperación diaria en Registro, aquí saldrá el resumen semanal y mensual.</p>
        </section>
      ) : (
        <>
          <div
            className="segmented segmented--block an-seg ra-seg"
            role="group"
            aria-label="Agrupar por"
            style={{ "--seg-count": 2, "--seg-index": kind === "semana" ? 0 : 1 } as CSSProperties}
          >
            <button type="button" aria-pressed={kind === "semana"} onClick={() => setKind("semana")}>
              Semanal
            </button>
            <button type="button" aria-pressed={kind === "mes"} onClick={() => setKind("mes")}>
              Mensual
            </button>
          </div>
          <div className="ra-period">
            <button type="button" className="icon-btn ra-nav" aria-label={kind === "semana" ? "Semana anterior" : "Mes anterior"} disabled={idx === 0} onClick={() => select(idx - 1)}>
              <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="m12.5 4.5-5.5 5.5 5.5 5.5" />
              </svg>
            </button>
            <div className="ra-period-text">
              <h3 className="an-range-title" data-period-title>
                {periodTitle(p)}
              </h3>
              {inProgress(p) ? <span className="an-range-days">En curso, hasta hoy</span> : null}
            </div>
            <button
              type="button"
              className="icon-btn ra-nav"
              aria-label={kind === "semana" ? "Semana siguiente" : "Mes siguiente"}
              disabled={idx === periods.length - 1}
              onClick={() => select(idx + 1)}
            >
              <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="m7.5 4.5 5.5 5.5-5.5 5.5" />
              </svg>
            </button>
          </div>
          <PeriodDetail p={p} zones={zones} hrMax={hrMax} />
          <TrendChart periods={periods} selected={idx} onSelect={select} />
        </>
      )}
      <h2 className="ra-divider">Diario</h2>
    </div>
  );
}
