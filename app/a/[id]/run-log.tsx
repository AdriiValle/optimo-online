"use client";

import { type ReactNode, useCallback, useEffect, useId, useMemo, useState } from "react";
import { addDays, dateKey, DOW_SHORT, parseDateLocal, startOfWeekMonday } from "@/lib/dates";
import type { Diary, Run } from "@/lib/types";
import { isDeviceField } from "@/lib/integrations/capabilities";
import { FormAlert, type FormMsg } from "@/app/components/password-form";
import { NutSheet, zoneRange } from "@/app/nutricion/[athleteId]/athlete-profile-form";

/**
 * Pestaña «Registro» (solo running): recuperación del día arriba y carreras del día y de la semana debajo.
 * La misma vista sirve al deportista (con su `DeviceCard` encima) y al admin (sin ella).
 * Recuperación → `/api/diaries` (solo los campos de esta vista: «campo tocado» conserva el resto).
 * Carreras → `/api/runs` (varias por día; RPE obligatorio; zonas: las 5 o ninguna).
 */

const DEFAULT_ZONES = [60, 70, 80, 90];

/* —— Números y formatos —— */

/** «7,5» o «7.5» → 7.5; vacío → null; texto no numérico → NaN (inválido). */
function parseNum(v: string): number | null {
  const t = v.trim().replace(",", ".");
  if (t === "") return null;
  return /^-?\d+(\.\d+)?$/.test(t) ? Number(t) : NaN;
}
const isInt = (n: number | null) => n !== null && Number.isInteger(n);
const numEs = (n: number, max = 2) => String(Math.round(n * 10 ** max) / 10 ** max).replace(".", ",");
const pad2 = (n: number) => String(n).padStart(2, "0");

/** 3125 → «52:05»; 4000 → «1:06:40». */
function fmtDuration(s: number) {
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  return h ? `${h}:${pad2(m)}:${pad2(sec)}` : `${m}:${pad2(sec)}`;
}

/** Ritmo «m:ss /km», o null si no hay distancia/tiempo válidos. */
function fmtPace(durationS: number | null, km: number | null) {
  if (!durationS || !km || km <= 0) return null;
  const perKm = Math.round(durationS / km);
  return `${Math.floor(perKm / 60)}:${pad2(perKm % 60)} /km`;
}

/** «lun 1» para filas de la semana. */
function dayShort(iso: string) {
  const d = parseDateLocal(iso);
  return `${DOW_SHORT[d.getDay()]} ${d.getDate()}`;
}

/* —— Recuperación del día —— */

type RecKey = "sleepHours" | "sleepRating" | "hrv" | "hrvScore" | "ansBalance" | "restingHr";
type RecSpec = {
  key: RecKey;
  label: string;
  hint?: string;
  unit?: string;
  unitName?: string;
  min: number;
  max: number;
  int?: boolean;
  /** Admite negativos: el teclado decimal de iOS no tiene «−», así que la fila lleva botón de signo. */
  signed?: boolean;
  error: string;
};

/** Rangos = los que valida `/api/diaries` (CHECK de la BD). */
const REC_FIELDS: RecSpec[] = [
  { key: "sleepHours", label: "Sueño", unit: "h", unitName: "horas", min: 0, max: 24, error: "Horas de sueño: entre 0 y 24." },
  { key: "sleepRating", label: "Calidad del sueño", hint: "De 0 a 10", min: 0, max: 10, int: true, error: "Calidad del sueño: un número entero de 0 a 10." },
  { key: "hrv", label: "HRV", unit: "ms", unitName: "milisegundos", min: 0, max: 400, error: "HRV: entre 0 y 400 ms." },
  { key: "hrvScore", label: "Puntuación HRV", hint: "De 0 a 10", min: 0, max: 10, error: "Puntuación HRV: de 0 a 10." },
  { key: "ansBalance", label: "Balance S/P", hint: "Simpático / parasimpático · de −5 a 5", min: -5, max: 5, signed: true, error: "Balance S/P: de −5 a 5." },
  { key: "restingHr", label: "Pulso en reposo", unit: "lpm", unitName: "latidos por minuto", min: 20, max: 220, int: true, error: "Pulso en reposo: un número entero entre 20 y 220." }
];

/** Campos que puede traer el reloj (con Polar conectado se muestran, no se escriben). */
type WatchKey = "sleepHours" | "hrv" | "restingHr";
const isWatchKey = (k: RecKey): k is WatchKey => k === "sleepHours" || k === "hrv" || k === "restingHr";

type RecState = Record<RecKey, string> & { pain: boolean | null; painZone: string; painNote: string; freeNote: string };

function recFromDiary(d: Diary): RecState {
  const s = (v: number | null | undefined) => (v == null ? "" : String(v).replace(".", ","));
  return {
    sleepHours: s(d.sleepHours),
    sleepRating: s(d.sleepRating),
    hrv: s(d.hrv),
    hrvScore: s(d.hrvScore),
    ansBalance: s(d.ansBalance),
    restingHr: s(d.restingHr),
    // Diarios antiguos: sin `pain` pero con nota de molestias → se muestra como «Sí».
    pain: d.pain ?? (d.dietNote ? true : null),
    painZone: d.painZone ?? "",
    painNote: d.dietNote ?? "",
    freeNote: d.freeNote ?? ""
  };
}

function recErrors(st: RecState, skip: (k: RecKey) => boolean) {
  const errs: Partial<Record<RecKey | "painZone", string>> = {};
  for (const f of REC_FIELDS) {
    if (skip(f.key)) continue;
    const n = parseNum(st[f.key]);
    if (n === null) continue;
    if (Number.isNaN(n) || n < f.min || n > f.max || (f.int && !isInt(n))) errs[f.key] = f.error;
  }
  if (st.pain && st.painZone.trim().length > 80) errs.painZone = "La zona admite hasta 80 caracteres.";
  return errs;
}

function RecoveryForm({
  athleteId,
  date,
  diary,
  polarConnected,
  deviceCaps,
  onSaved
}: {
  athleteId: string;
  date: string;
  diary: Diary;
  polarConnected: boolean;
  deviceCaps: Partial<Record<string, boolean>>;
  onSaved: (d: Diary) => void;
}) {
  const uid = useId();
  const [st, setSt] = useState<RecState>(() => recFromDiary(diary));
  const [tried, setTried] = useState(false);
  /** Validación en línea: el error de un campo se ve al salir de él (y todos al intentar guardar). */
  const [touched, setTouched] = useState<ReadonlySet<string>>(() => new Set());
  const touch = (k: string) => setTouched((s) => (s.has(k) ? s : new Set(s).add(k)));
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<FormMsg | null>(null);

  /** Con Polar conectado, lo que da el reloj no se escribe a mano. */
  const fromWatch = useCallback((k: RecKey) => isWatchKey(k) && polarConnected && Boolean(deviceCaps[k]), [polarConnected, deviceCaps]);
  const errs = recErrors(st, fromWatch);
  const shown = tried ? errs : Object.fromEntries(Object.entries(errs).filter(([k]) => touched.has(k)));

  function set<K extends keyof RecState>(k: K, v: RecState[K]) {
    setSt((s) => ({ ...s, [k]: v }));
    if (msg?.ok) setMsg(null);
  }

  async function save() {
    setTried(true);
    setMsg(null);
    if (Object.keys(errs).length) {
      setMsg({ ok: false, text: "Revisa los campos marcados." });
      return;
    }
    const body: Record<string, unknown> = { athleteId, date, freeNote: st.freeNote.trim() || null };
    for (const f of REC_FIELDS) if (!fromWatch(f.key)) body[f.key] = parseNum(st[f.key]);
    // Molestias: sin elegir (null) no se toca; «No» limpia zona y nota; «Sí» guarda ambas.
    if (st.pain !== null) {
      body.pain = st.pain;
      body.painZone = st.pain ? st.painZone.trim() || null : null;
      body.dietNote = st.pain ? st.painNote.trim() || null : null;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/diaries", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      if (!res.ok) {
        setMsg({ ok: false, text: "No se pudo guardar. Revisa los datos e inténtalo de nuevo." });
        return;
      }
      const json = await res.json();
      onSaved(json.data);
      if (st.pain === false) setSt((s) => ({ ...s, painZone: "", painNote: "" }));
      setTried(false);
      setTouched(new Set());
      setMsg({ ok: true, text: "Guardado." });
    } catch {
      setMsg({ ok: false, text: "No se pudo guardar. Comprueba la conexión e inténtalo de nuevo." });
    } finally {
      setBusy(false);
    }
  }

  const watchRows = [
    { key: "sleepQuality" as const, label: "Calidad del sueño (reloj)", value: diary.sleepQuality, unit: "" },
    { key: "recovery" as const, label: "Recuperación (reloj)", value: diary.recovery, unit: "" }
  ].filter((r) => r.value !== null);

  return (
    <form
      className="diary-form run-rec"
      aria-label="Recuperación del día"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        if (!busy) void save();
      }}
    >
      <h2 className="list-group-title" id={`${uid}-rec`}>
        Recuperación del día
      </h2>
      <ul className="list-group" aria-labelledby={`${uid}-rec`}>
        {REC_FIELDS.map((f) => {
          const id = `${uid}-${f.key}`;
          if (fromWatch(f.key)) {
            const v = diary[f.key as WatchKey];
            const synced = isDeviceField("polar", f.key as WatchKey) && diary.deviceSource === "polar";
            return (
              <li key={f.key}>
                <div className="list-row diary-row diary-row--device">
                  <span className="list-row-main">
                    {f.label}
                    <span className="list-row-sub">{synced ? "De Polar" : "Llega de Polar"}</span>
                  </span>
                  <span className="diary-value">{v != null ? numEs(v, 1) : "—"}</span>
                  <span className="diary-unit">{v != null ? f.unit : null}</span>
                </div>
              </li>
            );
          }
          const bad = Boolean(shown[f.key]);
          const value = st[f.key];
          return (
            <li key={f.key}>
              <label className="list-row diary-row" htmlFor={id}>
                <span className="list-row-main">
                  {f.label}
                  {f.unitName ? <span className="sr-only">, en {f.unitName}</span> : null}
                  {f.hint ? <span className="list-row-sub">{f.hint}</span> : null}
                </span>
                {f.signed ? (
                  <button
                    type="button"
                    className="run-sign"
                    aria-label="Cambiar signo"
                    onClick={(e) => {
                      e.preventDefault();
                      const t = value.trim();
                      set(f.key, t.startsWith("-") ? t.slice(1) : `-${t}`);
                    }}
                  >
                    ±
                  </button>
                ) : null}
                <input
                  id={id}
                  className="diary-input"
                  type="text"
                  inputMode={f.int ? "numeric" : "decimal"}
                  placeholder="—"
                  autoComplete="off"
                  value={value}
                  disabled={busy}
                  aria-invalid={bad || undefined}
                  aria-describedby={bad ? `${id}-err` : undefined}
                  onChange={(e) => set(f.key, e.target.value)}
                  onBlur={() => touch(f.key)}
                />
                <span className="diary-unit" aria-hidden="true">
                  {f.unit}
                </span>
              </label>
            </li>
          );
        })}
        {watchRows.map((r) => (
          <li key={r.key}>
            <div className="list-row diary-row diary-row--device">
              <span className="list-row-main">
                {r.label}
                <span className="list-row-sub">Dato del reloj</span>
              </span>
              <span className="diary-value">{r.value}</span>
              <span className="diary-unit" />
            </div>
          </li>
        ))}
      </ul>
      {REC_FIELDS.filter((f) => shown[f.key]).map((f) => (
        <p key={f.key} className="field-error run-error" id={`${uid}-${f.key}-err`}>
          {shown[f.key]}
        </p>
      ))}

      <h2 className="list-group-title" id={`${uid}-pain`}>
        Molestias
      </h2>
      <ul className="list-group" aria-labelledby={`${uid}-pain`}>
        <li>
          <div className="list-row run-pain-row">
            <span className="list-row-main" id={`${uid}-pain-q`}>
              ¿Algún dolor o molestia?
            </span>
            <div className="segmented run-yesno" role="radiogroup" aria-labelledby={`${uid}-pain-q`}>
              {[
                { v: true, t: "Sí" },
                { v: false, t: "No" }
              ].map((o) => (
                <button
                  key={o.t}
                  type="button"
                  role="radio"
                  aria-checked={st.pain === o.v}
                  disabled={busy}
                  onClick={() => set("pain", o.v)}
                >
                  {o.t}
                </button>
              ))}
            </div>
          </div>
        </li>
        {st.pain ? (
          <li>
            <label className="list-row nut-field-row" htmlFor={`${uid}-pz`}>
              <span className="nut-field-label">Zona</span>
              <input
                id={`${uid}-pz`}
                className="nut-field-input"
                type="text"
                maxLength={80}
                autoComplete="off"
                placeholder="Rodilla, gemelo…"
                value={st.painZone}
                disabled={busy}
                aria-invalid={shown.painZone ? true : undefined}
                onChange={(e) => set("painZone", e.target.value)}
                onBlur={() => touch("painZone")}
              />
            </label>
          </li>
        ) : null}
      </ul>
      {st.pain ? (
        <>
          <label className="sr-only" htmlFor={`${uid}-pn`}>
            Qué notas
          </label>
          <div className="list-group diary-note">
            <textarea
              id={`${uid}-pn`}
              rows={3}
              maxLength={4000}
              placeholder="Qué notas, desde cuándo, si va a más…"
              value={st.painNote}
              disabled={busy}
              onChange={(e) => set("painNote", e.target.value)}
            />
          </div>
        </>
      ) : null}
      {shown.painZone ? <p className="field-error run-error">{shown.painZone}</p> : null}

      <label className="list-group-title" htmlFor={`${uid}-note`}>
        Nota
      </label>
      <div className="list-group diary-note">
        <textarea
          id={`${uid}-note`}
          rows={3}
          maxLength={4000}
          placeholder="Cualquier otra cosa del día…"
          value={st.freeNote}
          disabled={busy}
          onChange={(e) => set("freeNote", e.target.value)}
        />
      </div>

      <div className="diary-feedback" aria-live="polite">
        {msg ? <FormAlert msg={msg} /> : null}
      </div>
      <button className="btn btn--lg btn--block" type="submit" disabled={busy} aria-busy={busy || undefined}>
        {busy ? "Guardando…" : "Guardar recuperación"}
      </button>
    </form>
  );
}

/* —— Carreras —— */

type ZoneDraft = { m: string; s: string };
type RunDraft = {
  date: string;
  km: string;
  h: string;
  m: string;
  s: string;
  avgHr: string;
  maxHr: string;
  rpe: string;
  zones: ZoneDraft[];
  pain: boolean;
  painZone: string;
  painNote: string;
  note: string;
};

function draftFrom(run: Run | null, date: string): RunDraft {
  if (!run) {
    return {
      date,
      km: "",
      h: "",
      m: "",
      s: "",
      avgHr: "",
      maxHr: "",
      rpe: "",
      zones: Array.from({ length: 5 }, () => ({ m: "", s: "" })),
      pain: false,
      painZone: "",
      painNote: "",
      note: ""
    };
  }
  const d = run.durationS;
  const h = Math.floor(d / 3600);
  return {
    date: run.date,
    km: numEs(run.distanceKm),
    h: h ? String(h) : "",
    m: String(Math.floor((d % 3600) / 60)),
    s: pad2(d % 60),
    avgHr: run.avgHr != null ? String(run.avgHr) : "",
    maxHr: run.maxHr != null ? String(run.maxHr) : "",
    rpe: String(run.rpe),
    zones: (run.zones ?? [null, null, null, null, null]).map((z) =>
      z == null ? { m: "", s: "" } : { m: String(Math.floor(z / 60)), s: pad2(z % 60) }
    ),
    pain: run.pain,
    painZone: run.painZone ?? "",
    painNote: run.painNote ?? "",
    note: run.note ?? ""
  };
}

type RunErrKey = "date" | "km" | "duration" | "avgHr" | "maxHr" | "rpe" | "zones" | "painZone";
type RunPayload = {
  date: string;
  distanceKm: number;
  durationS: number;
  avgHr: number | null;
  maxHr: number | null;
  rpe: number;
  zones: number[] | null;
  pain: boolean;
  painZone: string | null;
  painNote: string | null;
  note: string | null;
};

/**
 * Duración en segundos a partir de h/min/s (vacío = 0), o NaN si algo no es válido. Null si todo vacío.
 * Sin campo de horas (zonas) los minutos no tienen tope: 75 min en Z2 es válido.
 */
function durationOf(h: string | null, m: string, s: string) {
  const capMinutes = h !== null;
  h = h ?? "";
  if (!h.trim() && !m.trim() && !s.trim()) return null;
  const [hh, mm, ss] = [h, m, s].map((v) => (v.trim() === "" ? 0 : parseNum(v)));
  if (!isInt(hh) || !isInt(mm) || !isInt(ss) || (hh as number) < 0 || (mm as number) < 0 || (ss as number) < 0) return NaN;
  if ((capMinutes && (mm as number) > 59) || (ss as number) > 59) return NaN;
  return (hh as number) * 3600 + (mm as number) * 60 + (ss as number);
}

/** Valida como `/api/runs` (zod + reglas entre campos). */
function validateRun(d: RunDraft): { errs: Partial<Record<RunErrKey, string>>; payload: RunPayload | null; zoneSum: number | null; durationS: number | null; km: number | null } {
  const errs: Partial<Record<RunErrKey, string>> = {};
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d.date)) errs.date = "Elige la fecha de la carrera.";
  const kmRaw = parseNum(d.km);
  const km = kmRaw === null || Number.isNaN(kmRaw) ? null : Math.round(kmRaw * 100) / 100;
  if (km === null || km <= 0 || km > 300) errs.km = "Distancia: entre 0,01 y 300 km.";
  const dur = durationOf(d.h, d.m, d.s);
  const durationS = dur !== null && !Number.isNaN(dur) ? dur : null;
  if (durationS === null || durationS < 1 || durationS > 86400) {
    errs.duration = "Duración: horas, minutos (0–59) y segundos (0–59), hasta 24 h.";
  }
  const hr = (v: string) => parseNum(v);
  const avgHr = hr(d.avgHr);
  const maxHr = hr(d.maxHr);
  const hrBad = (n: number | null) => n !== null && (!isInt(n) || n < 30 || n > 240);
  if (hrBad(avgHr)) errs.avgHr = "FC media: un número entero entre 30 y 240 lpm.";
  if (hrBad(maxHr)) errs.maxHr = "FC máxima: un número entero entre 30 y 240 lpm.";
  else if (avgHr !== null && maxHr !== null && !hrBad(avgHr) && maxHr < avgHr) errs.maxHr = "La FC máxima no puede ser menor que la media.";
  const rpe = parseNum(d.rpe);
  if (rpe === null) errs.rpe = "El esfuerzo (RPE) es obligatorio: de 0 a 10.";
  else if (!isInt(rpe) || rpe < 0 || rpe > 10) errs.rpe = "Esfuerzo (RPE): un número entero de 0 a 10.";

  // Zonas: las 5 o ninguna. Si hay alguna rellena, las vacías cuentan como 0.
  let zones: number[] | null = null;
  let zoneSum: number | null = null;
  if (d.zones.some((z) => z.m.trim() || z.s.trim())) {
    const secs = d.zones.map((z) => durationOf(null, z.m, z.s) ?? 0);
    if (secs.some((v) => Number.isNaN(v))) errs.zones = "Tiempo por zona: minutos y segundos (0–59), en números enteros.";
    else {
      zones = secs;
      zoneSum = secs.reduce((a, b) => a + b, 0);
      if (durationS !== null && zoneSum > durationS + 60) errs.zones = "El tiempo por zonas suma más que la duración.";
    }
  }
  if (d.pain && d.painZone.trim().length > 80) errs.painZone = "La zona admite hasta 80 caracteres.";

  const ok = Object.keys(errs).length === 0;
  return {
    errs,
    zoneSum,
    durationS,
    km,
    payload: ok
      ? {
          date: d.date,
          distanceKm: km as number,
          durationS: durationS as number,
          avgHr,
          maxHr,
          rpe: rpe as number,
          zones,
          pain: d.pain,
          painZone: d.pain ? d.painZone.trim() || null : null,
          painNote: d.pain ? d.painNote.trim() || null : null,
          note: d.note.trim() || null
        }
      : null
  };
}

function RunSheet({
  open,
  athleteId,
  run,
  defaultDate,
  today,
  hrMax,
  zones,
  onClose,
  onExited,
  onChanged
}: {
  open: boolean;
  athleteId: string;
  run: Run | null;
  defaultDate: string;
  today: string;
  hrMax: number | null;
  zones: number[];
  onClose: () => void;
  onExited: () => void;
  onChanged: (msg: string) => void;
}) {
  const uid = useId();
  const formId = `${uid}-form`;
  const [d, setD] = useState<RunDraft>(() => draftFrom(run, defaultDate));
  const [tried, setTried] = useState(false);
  const [touched, setTouched] = useState<ReadonlySet<RunErrKey>>(() => new Set());
  const touch = (k: RunErrKey) => setTouched((s) => (s.has(k) ? s : new Set(s).add(k)));
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [msg, setMsg] = useState<FormMsg | null>(null);

  const v = validateRun(d);
  const shown: Partial<Record<RunErrKey, string>> = tried
    ? v.errs
    : Object.fromEntries(Object.entries(v.errs).filter(([k]) => touched.has(k as RunErrKey)));
  const pace = fmtPace(v.durationS, v.km);

  function set<K extends keyof RunDraft>(k: K, val: RunDraft[K]) {
    setD((s) => ({ ...s, [k]: val }));
  }
  function setZone(i: number, part: "m" | "s", val: string) {
    setD((s) => ({ ...s, zones: s.zones.map((z, j) => (j === i ? { ...z, [part]: val } : z)) }));
  }

  async function submit() {
    setTried(true);
    setMsg(null);
    if (!v.payload) {
      setMsg({ ok: false, text: "Revisa los campos marcados." });
      return;
    }
    setBusy(true);
    try {
      const res = await fetch(run ? `/api/runs/${run.id}` : "/api/runs", {
        method: run ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(run ? v.payload : { athleteId, ...v.payload })
      });
      if (!res.ok) {
        const json = await res.json().catch(() => null);
        setMsg({
          ok: false,
          text: res.status === 422 && json?.error?.message && json.error.message !== "Invalid run" ? json.error.message : "No se pudo guardar la carrera. Inténtalo de nuevo."
        });
        return;
      }
      onChanged(run ? "Carrera actualizada." : "Carrera añadida.");
    } catch {
      setMsg({ ok: false, text: "No se pudo guardar. Comprueba la conexión e inténtalo de nuevo." });
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!run) return;
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch(`/api/runs/${run.id}`, { method: "DELETE" });
      if (!res.ok) {
        setMsg({ ok: false, text: "No se pudo borrar la carrera. Inténtalo de nuevo." });
        setConfirmDelete(false);
        return;
      }
      onChanged("Carrera borrada.");
    } catch {
      setMsg({ ok: false, text: "No se pudo borrar. Comprueba la conexión e inténtalo de nuevo." });
      setConfirmDelete(false);
    } finally {
      setBusy(false);
    }
  }

  const errIds = (k: RunErrKey) => (shown[k] ? `${uid}-${k}-err` : undefined);
  const footer = confirmDelete ? (
    <>
      <p className="run-confirm" id={`${uid}-confirm`}>
        ¿Borrar esta carrera? No se puede deshacer.
      </p>
      <button type="button" className="btn btn--gray" disabled={busy} onClick={() => setConfirmDelete(false)}>
        Cancelar
      </button>
      <button
        type="button"
        className="btn btn--danger-solid"
        disabled={busy}
        aria-busy={busy || undefined}
        aria-describedby={`${uid}-confirm`}
        onClick={() => void remove()}
      >
        {busy ? "Borrando…" : "Borrar carrera"}
      </button>
    </>
  ) : (
    <button type="submit" form={formId} className="btn btn--lg btn--block" disabled={busy} aria-busy={busy || undefined}>
      {busy ? "Guardando…" : run ? "Guardar cambios" : "Guardar carrera"}
    </button>
  );

  const numInput = (
    k: "km" | "avgHr" | "maxHr" | "rpe",
    label: string,
    unit: string,
    opts: { decimal?: boolean; placeholder?: string; sub?: string; err: RunErrKey }
  ) => (
    <li>
      <label className="list-row nut-field-row" htmlFor={`${uid}-${k}`}>
        <span className="nut-field-label">
          {label}
          {opts.sub ? <span className="list-row-sub">{opts.sub}</span> : null}
        </span>
        <input
          id={`${uid}-${k}`}
          className="nut-field-input"
          type="text"
          inputMode={opts.decimal ? "decimal" : "numeric"}
          autoComplete="off"
          placeholder={opts.placeholder ?? "—"}
          value={d[k]}
          disabled={busy}
          aria-invalid={shown[opts.err] && (opts.err !== "maxHr" || k === "maxHr") ? true : undefined}
          aria-describedby={errIds(opts.err)}
          onChange={(e) => set(k, e.target.value)}
          onBlur={() => touch(opts.err)}
        />
        <span className="nut-field-unit run-unit" aria-hidden="true">
          {unit}
        </span>
      </label>
    </li>
  );

  const errorLines = (keys: RunErrKey[]) =>
    keys
      .filter((k) => shown[k])
      .map((k) => (
        <p key={k} className="field-error nut-prof-error" id={`${uid}-${k}-err`}>
          {shown[k]}
        </p>
      ));

  return (
    <NutSheet
      open={open}
      title={run ? "Editar carrera" : "Nueva carrera"}
      onRequestClose={onClose}
      onExited={onExited}
      dismissible={!busy}
      grouped
      footer={footer}
    >
      <form
        id={formId}
        className="nut-prof run-form"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          if (!busy && !confirmDelete) void submit();
        }}
      >
        <h3 className="list-group-title" id={`${uid}-main`}>
          Carrera
        </h3>
        <ul className="list-group" aria-labelledby={`${uid}-main`}>
          <li>
            <label className="list-row nut-field-row" htmlFor={`${uid}-date`}>
              <span className="nut-field-label">Fecha</span>
              <input
                id={`${uid}-date`}
                className="nut-field-input"
                type="date"
                max={today}
                value={d.date}
                disabled={busy}
                aria-invalid={shown.date ? true : undefined}
                aria-describedby={errIds("date")}
                onChange={(e) => set("date", e.target.value)}
                onBlur={() => touch("date")}
              />
            </label>
          </li>
          {numInput("km", "Distancia", "km", { decimal: true, placeholder: "10,0", err: "km" })}
          <li>
            <div className="list-row nut-field-row run-dur-row" role="group" aria-labelledby={`${uid}-dur-l`}>
              <span className="nut-field-label" id={`${uid}-dur-l`}>
                Duración
              </span>
              <span className="run-dur">
                {(
                  [
                    ["h", "Horas", "h"],
                    ["m", "Minutos", "min"],
                    ["s", "Segundos", "s"]
                  ] as const
                ).map(([k, name, ph], i) => (
                  <span key={k} className="run-dur-part">
                    {i > 0 ? (
                      <span className="run-dur-sep" aria-hidden="true">
                        :
                      </span>
                    ) : null}
                    <input
                      className="nut-field-input"
                      type="text"
                      inputMode="numeric"
                      autoComplete="off"
                      aria-label={name}
                      placeholder={ph}
                      value={d[k]}
                      disabled={busy}
                      aria-invalid={shown.duration ? true : undefined}
                      aria-describedby={errIds("duration")}
                      onChange={(e) => set(k, e.target.value)}
                      onBlur={() => touch("duration")}
                    />
                  </span>
                ))}
              </span>
            </div>
          </li>
          <li>
            <div className="list-row nut-field-row nut-field-row--static">
              <span className="nut-field-label">Ritmo</span>
              <span className="nut-field-value" aria-live="polite">
                {pace ?? "—"}
              </span>
            </div>
          </li>
        </ul>
        {errorLines(["date", "km", "duration"])}
        <p className="list-group-footer">El ritmo se calcula con la distancia y la duración.</p>

        <h3 className="list-group-title" id={`${uid}-hr`}>
          Pulso y esfuerzo
        </h3>
        <ul className="list-group" aria-labelledby={`${uid}-hr`}>
          {numInput("avgHr", "FC media", "lpm", { placeholder: "150", err: "avgHr" })}
          {numInput("maxHr", "FC máxima", "lpm", { placeholder: "175", err: "maxHr" })}
          {numInput("rpe", "Esfuerzo (RPE)", "", { sub: "De 0 a 10 · obligatorio", placeholder: "6", err: "rpe" })}
        </ul>
        {errorLines(["avgHr", "maxHr", "rpe"])}

        <h3 className="list-group-title" id={`${uid}-zones`}>
          Tiempo por zona
        </h3>
        <ul className="list-group" aria-labelledby={`${uid}-zones`}>
          {d.zones.map((z, i) => (
            <li key={i}>
              <div className="list-row nut-field-row run-dur-row" role="group" aria-labelledby={`${uid}-z${i}`}>
                <span className="nut-field-label" id={`${uid}-z${i}`}>
                  Z{i + 1}
                  {hrMax != null ? <span className="list-row-sub">{zoneRange(zones, i, hrMax)}</span> : null}
                </span>
                <span className="run-dur">
                  {(
                    [
                      ["m", "minutos", "min"],
                      ["s", "segundos", "s"]
                    ] as const
                  ).map(([part, name, ph], j) => (
                    <span key={part} className="run-dur-part">
                      {j > 0 ? (
                        <span className="run-dur-sep" aria-hidden="true">
                          :
                        </span>
                      ) : null}
                      <input
                        className="nut-field-input"
                        type="text"
                        inputMode="numeric"
                        autoComplete="off"
                        aria-label={`Z${i + 1}, ${name}`}
                        placeholder={ph}
                        value={z[part]}
                        disabled={busy}
                        aria-invalid={shown.zones ? true : undefined}
                        aria-describedby={errIds("zones")}
                        onChange={(e) => setZone(i, part, e.target.value)}
                        onBlur={() => touch("zones")}
                      />
                    </span>
                  ))}
                </span>
              </div>
            </li>
          ))}
        </ul>
        {errorLines(["zones"])}
        <p className="list-group-footer" aria-live="polite">
          {v.zoneSum !== null
            ? `Suman ${fmtDuration(v.zoneSum)}${v.durationS ? ` de ${fmtDuration(v.durationS)}` : ""}. Las vacías cuentan como 0.`
            : "Opcional: las 5 zonas o ninguna. Si rellenas alguna, las vacías cuentan como 0."}
        </p>

        <h3 className="list-group-title" id={`${uid}-pain`}>
          Molestias
        </h3>
        <ul className="list-group" aria-labelledby={`${uid}-pain`}>
          <li className="list-row">
            <label className="toggle-row nut-prof-toggle">
              <span>Dolor durante o después</span>
              <input
                type="checkbox"
                role="switch"
                className="toggle"
                checked={d.pain}
                disabled={busy}
                onChange={(e) => set("pain", e.target.checked)}
              />
            </label>
          </li>
          {d.pain ? (
            <li>
              <label className="list-row nut-field-row" htmlFor={`${uid}-pz`}>
                <span className="nut-field-label">Zona</span>
                <input
                  id={`${uid}-pz`}
                  className="nut-field-input"
                  type="text"
                  maxLength={80}
                  autoComplete="off"
                  placeholder="Rodilla, gemelo…"
                  value={d.painZone}
                  disabled={busy}
                  aria-invalid={shown.painZone ? true : undefined}
                  onChange={(e) => set("painZone", e.target.value)}
                  onBlur={() => touch("painZone")}
                />
              </label>
            </li>
          ) : null}
        </ul>
        {d.pain ? (
          <>
            <label className="sr-only" htmlFor={`${uid}-pn`}>
              Cómo fue la molestia
            </label>
            <div className="list-group run-note">
              <textarea
                id={`${uid}-pn`}
                rows={2}
                maxLength={2000}
                placeholder="Cuándo apareció, cómo fue…"
                value={d.painNote}
                disabled={busy}
                onChange={(e) => set("painNote", e.target.value)}
              />
            </div>
          </>
        ) : null}
        {errorLines(["painZone"])}

        <label className="list-group-title" htmlFor={`${uid}-note`}>
          Nota
        </label>
        <div className="list-group run-note">
          <textarea
            id={`${uid}-note`}
            rows={3}
            maxLength={2000}
            placeholder="Terreno, sensaciones, tipo de sesión…"
            value={d.note}
            disabled={busy}
            onChange={(e) => set("note", e.target.value)}
          />
        </div>

        <div className="nut-prof-feedback" aria-live="polite">
          {msg ? <FormAlert msg={msg} /> : null}
        </div>

        {run && !confirmDelete ? (
          <ul className="list-group run-delete">
            <li>
              <button type="button" className="list-row list-row--danger" disabled={busy} onClick={() => setConfirmDelete(true)}>
                Borrar carrera
              </button>
            </li>
          </ul>
        ) : null}
      </form>
    </NutSheet>
  );
}

function RunRow({ run, withDay, onOpen }: { run: Run; withDay?: boolean; onOpen: (r: Run) => void }) {
  const pace = fmtPace(run.durationS, run.distanceKm);
  const sub = [pace, run.avgHr != null ? `FC ${run.avgHr}` : null, `RPE ${run.rpe}`].filter(Boolean).join(" · ");
  return (
    <li>
      <button type="button" className="list-row list-row--disclosure run-row" aria-haspopup="dialog" onClick={() => onOpen(run)}>
        <span className="list-row-main">
          <span className="run-row-title">
            {numEs(run.distanceKm)} km · {fmtDuration(run.durationS)}
          </span>
          <span className="list-row-sub">
            {sub}
            {run.pain ? <span className="run-pain-tag"> · Molestia{run.painZone ? `: ${run.painZone}` : ""}</span> : null}
          </span>
        </span>
        {withDay ? <span className="list-row-detail">{dayShort(run.date)}</span> : null}
      </button>
    </li>
  );
}

function RunsSection({
  athleteId,
  date,
  today,
  hrMax,
  zones,
  initialRuns
}: {
  athleteId: string;
  date: string;
  today: string;
  hrMax: number | null;
  zones: number[];
  initialRuns?: { from: string; runs: Run[] } | null;
}) {
  const uid = useId();
  const weekStart = startOfWeekMonday(date);
  const weekEnd = dateKey(addDays(parseDateLocal(weekStart), 6));
  const [cache, setCache] = useState<Record<string, Run[]>>(() => (initialRuns ? { [initialRuns.from]: initialRuns.runs } : {}));
  const [failed, setFailed] = useState(false);
  const [reload, setReload] = useState(0);
  const [sheet, setSheet] = useState<{ open: boolean; run: Run | null; key: number }>({ open: false, run: null, key: 0 });
  const [msg, setMsg] = useState<FormMsg | null>(null);
  const week = cache[weekStart];

  useEffect(() => {
    if (cache[weekStart]) return;
    let cancelled = false;
    setFailed(false);
    (async () => {
      try {
        const res = await fetch(`/api/runs?athleteId=${athleteId}&from=${weekStart}&to=${weekEnd}`);
        if (!res.ok) throw new Error(String(res.status));
        const json = await res.json();
        if (!cancelled) setCache((c) => ({ ...c, [weekStart]: json.data as Run[] }));
      } catch {
        if (!cancelled) setFailed(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [athleteId, weekStart, weekEnd, cache, reload]);

  useEffect(() => setMsg(null), [date]);

  const dayRuns = useMemo(() => (week ?? []).filter((r) => r.date === date), [week, date]);
  const otherRuns = useMemo(() => (week ?? []).filter((r) => r.date !== date), [week, date]);
  const total = useMemo(() => {
    const list = week ?? [];
    return {
      n: list.length,
      km: list.reduce((a, r) => a + r.distanceKm, 0),
      s: list.reduce((a, r) => a + r.durationS, 0)
    };
  }, [week]);

  const openRun = useCallback((run: Run | null) => setSheet((s) => ({ open: true, run, key: s.key + 1 })), []);
  const close = useCallback(() => setSheet((s) => ({ ...s, open: false })), []);
  const exited = useCallback(() => setSheet((s) => ({ ...s, run: null })), []);

  const dayTitle = date === today ? "Carreras de hoy" : `Carreras del ${dayShort(date)}`;

  return (
    <section className="run-runs" aria-labelledby={`${uid}-day`}>
      <h2 className="list-group-title" id={`${uid}-day`}>
        {dayTitle}
      </h2>
      {week === undefined ? (
        failed ? (
          <div className="list-group run-state">
            <p className="alert alert--danger">No se pudieron cargar las carreras.</p>
            <button type="button" className="btn btn--tinted" onClick={() => setReload((n) => n + 1)}>
              Reintentar
            </button>
          </div>
        ) : (
          <ul className="list-group" aria-busy="true">
            <li className="list-row">
              <span className="skeleton run-skel" aria-hidden="true" />
              <span className="sr-only">Cargando carreras…</span>
            </li>
          </ul>
        )
      ) : (
        <ul className="list-group">
          {dayRuns.length ? (
            dayRuns.map((r) => <RunRow key={r.id} run={r} onOpen={openRun} />)
          ) : (
            <li className="list-row run-empty">Sin carreras este día.</li>
          )}
        </ul>
      )}
      <div className="diary-feedback" aria-live="polite">
        {msg ? <FormAlert msg={msg} /> : null}
      </div>
      <button type="button" className="btn btn--tinted btn--lg btn--block run-add" aria-haspopup="dialog" onClick={() => openRun(null)}>
        Añadir carrera
      </button>

      {week !== undefined ? (
        <>
          <h2 className="list-group-title" id={`${uid}-week`}>
            Esta semana
          </h2>
          <ul className="list-group" aria-labelledby={`${uid}-week`}>
            <li>
              <div className="list-row run-week-total">
                <span className="list-row-main">
                  {total.n === 0 ? "Sin carreras" : `${total.n} ${total.n === 1 ? "carrera" : "carreras"}`}
                  <span className="list-row-sub">
                    {dayShort(weekStart)} – {dayShort(weekEnd)}
                  </span>
                </span>
                {total.n ? (
                  <span className="list-row-detail">
                    {numEs(total.km, 1)} km · {fmtDuration(total.s)}
                  </span>
                ) : null}
              </div>
            </li>
            {otherRuns.map((r) => (
              <RunRow key={r.id} run={r} withDay onOpen={openRun} />
            ))}
          </ul>
        </>
      ) : null}

      <RunSheet
        key={sheet.key}
        open={sheet.open}
        athleteId={athleteId}
        run={sheet.run}
        defaultDate={date}
        today={today}
        hrMax={hrMax}
        zones={zones}
        onClose={close}
        onExited={exited}
        onChanged={(text) => {
          setMsg({ ok: true, text });
          setCache({});
          close();
        }}
      />
    </section>
  );
}

export function RunLog({
  athleteId,
  date,
  today,
  diary,
  onDiarySaved,
  polarConnected,
  deviceCaps,
  hrMax,
  hrZones,
  initialRuns,
  device
}: {
  athleteId: string;
  date: string;
  today: string;
  /** Diario del día seleccionado, o null mientras se carga. */
  diary: Diary | null;
  onDiarySaved: (d: Diary) => void;
  polarConnected: boolean;
  deviceCaps: Partial<Record<string, boolean>>;
  hrMax: number | null;
  hrZones: number[] | null;
  initialRuns?: { from: string; runs: Run[] } | null;
  /** Solo el deportista: tarjeta del reloj encima. */
  device?: ReactNode;
}) {
  const zones = hrZones && hrZones.length === 4 ? hrZones : DEFAULT_ZONES;
  return (
    <div className="diary run-log">
      {device}
      {diary ? (
        <RecoveryForm
          key={date}
          athleteId={athleteId}
          date={date}
          diary={diary}
          polarConnected={polarConnected}
          deviceCaps={deviceCaps}
          onSaved={onDiarySaved}
        />
      ) : (
        <p className="diary-loading" role="status">
          <span className="spinner" aria-hidden="true" />
          Cargando el día…
        </p>
      )}
      <RunsSection athleteId={athleteId} date={date} today={today} hrMax={hrMax} zones={zones} initialRuns={initialRuns} />
    </div>
  );
}
