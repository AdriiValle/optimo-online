"use client";

import { useId, useRef, useState } from "react";
import { FormAlert, type FormMsg } from "@/app/components/password-form";
import type {
  ExerciseMatch,
  HistoryPage,
  ImportPreview,
  ImportResult,
  ImportSummary,
  WorkoutSetView,
  WorkoutView
} from "@/lib/training/workouts";

type Option = { id: string; name: string };
type Props = { athleteId: string; athleteName: string | null; initial: HistoryPage | null; catalog: Option[] };

const MONTHS = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
const APP = { strong: "Strong", hevy: "Hevy" } as const;
const SET_TYPE: Record<string, string> = { warmup: "Calentamiento", dropset: "Descendente", failure: "Al fallo" };
const NONE = "";

/** «2026-12-12 18:51» → «12 dic 2026 · 18:51»; sin hora → «12 dic 2026». */
function fmtDate(s: string) {
  const [d, t] = s.split(" ");
  const [y, m, day] = d.split("-");
  return `${Number(day)} ${MONTHS[Number(m) - 1]} ${y}${t ? ` · ${t}` : ""}`;
}
/** Rango de días, sin hora: «Del 1 dic 2026 al 3 dic 2026», o solo el día si es el mismo. */
function fmtRange(from: string, to: string) {
  const [a, b] = [from.split(" ")[0], to.split(" ")[0]];
  return a === b ? fmtDate(a) : `Del ${fmtDate(a)} al ${fmtDate(b)}`;
}
const dec = (n: number) => String(Math.round(n * 10) / 10).replace(".", ",");
const plural = (n: number, one: string, many: string) => `${n.toLocaleString("es-ES")} ${n === 1 ? one : many}`;
function fmtSeconds(s: number) {
  const m = Math.floor(s / 60);
  const r = s % 60;
  return m >= 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m}:${String(r).padStart(2, "0")}`;
}

function setLine(s: WorkoutSetView) {
  const parts: string[] = [];
  if (s.weightKg !== null && s.weightKg !== 0) parts.push(`${dec(s.weightKg)} kg`);
  if (s.reps !== null) parts.push(parts.length ? `× ${s.reps}` : `${s.reps} reps`);
  if (s.distanceM !== null && s.distanceM > 0)
    parts.push(s.distanceM >= 1000 ? `${dec(s.distanceM / 1000)} km` : `${dec(s.distanceM)} m`);
  if (s.seconds !== null && s.seconds > 0) parts.push(fmtSeconds(s.seconds));
  const rpe = s.rpe !== null ? `RPE ${dec(s.rpe)}` : "";
  return [parts.join(" "), rpe].filter(Boolean).join(" · ") || "Sin datos";
}

/** Series seguidas del mismo ejercicio, juntas. */
function groupSets(sets: WorkoutSetView[]) {
  const groups: { exercise: string; matched: string | null; sets: WorkoutSetView[] }[] = [];
  for (const s of sets) {
    const last = groups.at(-1);
    if (last && last.exercise === s.exercise) last.sets.push(s);
    else groups.push({ exercise: s.exercise, matched: s.matched, sets: [s] });
  }
  return groups;
}

async function errorText(res: Response, fallback: string) {
  const body = (await res.json().catch(() => null)) as { error?: { message?: string } } | null;
  // Las rutas de esta pantalla ya responden en español; los genéricos (401/404) no.
  // Sin sesión, el middleware redirige a /login y fetch sigue la redirección (200 con HTML).
  if (res.status === 401 || res.redirected) return "Tu sesión ha caducado. Vuelve a entrar.";
  if (res.status === 404) return "No se encontró. Recarga la página.";
  return body?.error?.message ?? fallback;
}

export function HistorialClient({ athleteId, athleteName, initial, catalog }: Props) {
  const [history, setHistory] = useState(initial);
  const [page, setPage] = useState(0);
  const [loadingMore, setLoadingMore] = useState(false);
  const [listMsg, setListMsg] = useState<FormMsg | null>(null);
  const api = `/api/athletes/${athleteId}/workouts`;

  async function reload() {
    const res = await fetch(`${api}?page=0`, { cache: "no-store" });
    if (!res.ok || res.redirected) throw new Error(await errorText(res, "No se pudo cargar el historial."));
    setHistory(((await res.json()) as { data: HistoryPage }).data);
    setPage(0);
  }

  async function more() {
    if (!history) return;
    setLoadingMore(true);
    setListMsg(null);
    try {
      const res = await fetch(`${api}?page=${page + 1}`, { cache: "no-store" });
      if (!res.ok || res.redirected) throw new Error(await errorText(res, "No se pudieron cargar más entrenos."));
      const next = ((await res.json()) as { data: HistoryPage }).data;
      setHistory({ ...history, workouts: [...history.workouts, ...next.workouts], hasMore: next.hasMore });
      setPage(page + 1);
    } catch (e) {
      setListMsg({ ok: false, text: e instanceof Error ? e.message : "No se pudieron cargar más entrenos." });
    } finally {
      setLoadingMore(false);
    }
  }

  return (
    <div className="hist">
      <h1 className="t-large-title hist-title">Historial de entrenos</h1>
      {athleteName ? <p className="hist-who">{athleteName}</p> : null}

      {history === null ? (
        <p className="alert alert--warn">El historial de entrenos aún no está disponible.</p>
      ) : (
        <>
          <Importer api={api} catalog={catalog} coach={athleteName !== null} onSaved={reload} />
          <Imports api={api} imports={history.imports} onRemoved={reload} />
          <section className="hist-section" aria-labelledby="hist-list-h">
            <h2 className="list-group-title" id="hist-list-h">
              Entrenos
            </h2>
            {history.workouts.length === 0 ? (
              <p className="hist-empty">
                Aún no hay entrenos. Importa {athleteName !== null ? "su" : "tu"} historial de Strong o Hevy arriba.
              </p>
            ) : (
              <ul className="list-group hist-workouts">
                {history.workouts.map((w) => (
                  <WorkoutItem key={w.id} w={w} />
                ))}
              </ul>
            )}
            <div aria-live="polite">{listMsg ? <FormAlert msg={listMsg} /> : null}</div>
            {history.hasMore ? (
              <button
                type="button"
                className="btn btn--gray btn--block"
                onClick={() => void more()}
                disabled={loadingMore}
                aria-busy={loadingMore || undefined}
              >
                {loadingMore ? "Cargando…" : "Ver 20 más"}
              </button>
            ) : null}
          </section>
        </>
      )}
    </div>
  );
}

function WorkoutItem({ w }: { w: WorkoutView }) {
  return (
    <li>
      <details className="hist-workout">
        <summary className="list-row hist-workout-sum">
          <span className="list-row-main">
            <span className="hist-workout-title">{w.title || "Entreno"}</span>
            <span className="list-row-sub">
              {fmtDate(w.startedAt)} · {APP[w.source]}
            </span>
          </span>
          <span className="list-row-detail">{plural(w.sets.length, "serie", "series")}</span>
        </summary>
        <div className="hist-workout-body">
          {w.durationS ? (
            <p className="hist-meta">
              Duración: {w.durationS >= 3600 ? fmtSeconds(w.durationS) : `${Math.round(w.durationS / 60)} min`}
            </p>
          ) : null}
          {groupSets(w.sets).map((g, i) => (
            <div className="hist-exercise" key={i}>
              <h3 className="hist-exercise-name">
                {g.exercise}
                {g.matched ? <span className="hist-exercise-alias"> ({g.matched})</span> : null}
              </h3>
              <ol className="hist-sets">
                {g.sets.map((s, j) => (
                  <li key={j}>
                    {SET_TYPE[s.setType] ? <span className="hist-set-type">{SET_TYPE[s.setType]}: </span> : null}
                    {setLine(s)}
                  </li>
                ))}
              </ol>
            </div>
          ))}
        </div>
      </details>
    </li>
  );
}

function Imports({ api, imports, onRemoved }: { api: string; imports: ImportSummary[]; onRemoved: () => Promise<void> }) {
  const [confirm, setConfirm] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<FormMsg | null>(null);
  const uid = useId();
  if (!imports.length && !msg) return null;

  async function remove(importId: string) {
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch(`${api}/imports/${importId}`, { method: "DELETE" });
      if (!res.ok || res.redirected) throw new Error(await errorText(res, "No se pudo quitar. Inténtalo de nuevo."));
      const { removed } = ((await res.json()) as { data: { removed: number } }).data;
      setConfirm(null);
      await onRemoved();
      setMsg({ ok: true, text: `Importación quitada: ${plural(removed, "entreno", "entrenos")} menos.` });
    } catch (e) {
      setMsg({ ok: false, text: e instanceof Error ? e.message : "No se pudo quitar. Inténtalo de nuevo." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="hist-section" aria-labelledby={`${uid}-h`}>
      <h2 className="list-group-title" id={`${uid}-h`}>
        Importaciones
      </h2>
      {imports.length ? (
        <ul className="list-group">
          {imports.map((i) => (
            <li key={i.importId} className="hist-import">
              <div className="list-row">
                <span className="list-row-main">
                  {APP[i.source]} · {plural(i.workouts, "entreno", "entrenos")}
                  <span className="list-row-sub">
                    {fmtRange(i.from, i.to)}
                  </span>
                </span>
                {confirm === i.importId ? null : (
                  <button type="button" className="btn btn--danger" onClick={() => setConfirm(i.importId)}>
                    Quitar
                  </button>
                )}
              </div>
              {confirm === i.importId ? (
                <div className="hist-confirm">
                  <p id={`${uid}-c`}>
                    ¿Quitar esta importación? Se borran sus {plural(i.workouts, "entreno", "entrenos")}. Si alguno
                    también estaba en otro archivo, vuelve a subirlo.
                  </p>
                  <div className="hist-actions">
                    <button type="button" className="btn btn--gray" disabled={busy} onClick={() => setConfirm(null)}>
                      Cancelar
                    </button>
                    <button
                      type="button"
                      className="btn btn--danger-solid"
                      disabled={busy}
                      aria-busy={busy || undefined}
                      aria-describedby={`${uid}-c`}
                      onClick={() => void remove(i.importId)}
                    >
                      {busy ? "Quitando…" : "Quitar importación"}
                    </button>
                  </div>
                </div>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}
      <div aria-live="polite">{msg ? <FormAlert msg={msg} /> : null}</div>
    </section>
  );
}

type Stage = { file: File; preview: ImportPreview; unit: "kg" | "lb" | null; mapping: Record<string, string> };

function Importer({
  api,
  catalog,
  coach,
  onSaved
}: {
  api: string;
  catalog: Option[];
  coach: boolean;
  onSaved: () => Promise<void>;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [stage, setStage] = useState<Stage | null>(null);
  const [busy, setBusy] = useState<"preview" | "save" | null>(null);
  const [msg, setMsg] = useState<FormMsg | null>(null);
  const uid = useId();
  const names = new Map(catalog.map((o) => [o.id, o.name]));

  async function preview(file: File) {
    setBusy("preview");
    setMsg(null);
    setStage(null);
    try {
      const form = new FormData();
      form.set("file", file);
      const res = await fetch(`${api}/preview`, { method: "POST", body: form });
      if (!res.ok || res.redirected) throw new Error(await errorText(res, "No se pudo leer el archivo."));
      const p = ((await res.json()) as { data: ImportPreview }).data;
      const mapping = Object.fromEntries(p.exercises.map((e) => [e.name, e.exerciseId ?? NONE]));
      setStage({ file, preview: p, unit: p.unit, mapping });
    } catch (e) {
      setMsg({ ok: false, text: e instanceof Error ? e.message : "No se pudo leer el archivo." });
    } finally {
      setBusy(null);
    }
  }

  async function save() {
    if (!stage?.unit) return;
    setBusy("save");
    setMsg(null);
    try {
      const form = new FormData();
      form.set("file", stage.file);
      form.set("unit", stage.unit);
      form.set(
        "mapping",
        JSON.stringify(Object.fromEntries(Object.entries(stage.mapping).map(([k, v]) => [k, v || null])))
      );
      const res = await fetch(api, { method: "POST", body: form });
      if (!res.ok || res.redirected) throw new Error(await errorText(res, "No se pudo guardar. Inténtalo de nuevo."));
      const r = ((await res.json()) as { data: ImportResult }).data;
      setStage(null);
      await onSaved();
      setMsg({
        ok: true,
        text:
          r.inserted === 0
            ? "No había entrenos nuevos: todos ya estaban."
            : `Guardados ${plural(r.inserted, "entreno nuevo", "entrenos nuevos")}${
                r.existing ? ` (${plural(r.existing, "ya estaba", "ya estaban")})` : ""
              }.`
      });
    } catch (e) {
      setMsg({ ok: false, text: e instanceof Error ? e.message : "No se pudo guardar. Inténtalo de nuevo." });
    } finally {
      setBusy(null);
    }
  }

  const p = stage?.preview;
  const fresh = p ? p.workouts - p.existing : 0;
  const pending = p ? p.exercises.filter((e) => !e.how) : [];
  const known = p ? p.exercises.filter((e) => e.how) : [];

  return (
    <section className="hist-section" aria-labelledby={`${uid}-h`}>
      <h2 className="list-group-title" id={`${uid}-h`}>
        Importar de Strong o Hevy
      </h2>
      {!stage ? (
        <>
          <p className="hist-help" id={`${uid}-help`}>
            {coach
              ? "Pide al deportista el CSV que exporta su app (Strong: Ajustes › Exportar datos. Hevy: Ajustes › Exportar e importar datos › Exportar entrenos) y súbelo aquí."
              : "Exporta tus entrenos desde la app (Strong: Ajustes › Exportar datos. Hevy: Ajustes › Exportar e importar datos › Exportar entrenos) y sube aquí el archivo CSV."}{" "}
            Antes de guardar verás lo que entra.
          </p>
          <button
            type="button"
            className="btn btn--tinted btn--block"
            onClick={() => fileRef.current?.click()}
            disabled={busy !== null}
            aria-busy={busy === "preview" || undefined}
            aria-describedby={`${uid}-help`}
          >
            {busy === "preview" ? "Leyendo archivo…" : "Elegir archivo CSV"}
          </button>
        </>
      ) : null}
      <input
        ref={fileRef}
        type="file"
        accept=".csv,text/csv"
        hidden
        tabIndex={-1}
        onChange={(ev) => {
          const file = ev.target.files?.[0];
          if (file) void preview(file);
          ev.target.value = "";
        }}
      />

      {p && stage ? (
        <div className="hist-preview">
          <ul className="list-group">
            <li className="list-row">
              <span className="list-row-main">Archivo de</span>
              <span className="list-row-detail">{APP[p.source]}</span>
            </li>
            <li className="list-row">
              <span className="list-row-main">
                Entrenos
                {p.from && p.to ? (
                  <span className="list-row-sub">
                    {fmtRange(p.from, p.to)}
                  </span>
                ) : null}
              </span>
              <span className="list-row-detail">{p.workouts.toLocaleString("es-ES")}</span>
            </li>
            <li className="list-row">
              <span className="list-row-main">Series</span>
              <span className="list-row-detail">{p.sets.toLocaleString("es-ES")}</span>
            </li>
            <li className="list-row">
              <span className="list-row-main">
                Ya estaban
                <span className="list-row-sub">No se cambian: se quedan como estaban.</span>
              </span>
              <span className="list-row-detail">{p.existing.toLocaleString("es-ES")}</span>
            </li>
            <li className="list-row">
              <span className="list-row-main">Nuevos</span>
              <span className="list-row-detail">{fresh.toLocaleString("es-ES")}</span>
            </li>
          </ul>

          {fresh === 0 ? (
            <>
              <p className="alert alert--warn">Todos los entrenos de este archivo ya estaban. No hay nada nuevo que guardar.</p>
              <button type="button" className="btn btn--tinted btn--block" onClick={() => fileRef.current?.click()}>
                Elegir otro archivo CSV
              </button>
            </>
          ) : (
            <>
              {p.skippedCount + p.warningsCount > 0 ? (
                <details className="hist-issues">
                  <summary>
                    {p.skippedCount ? `${plural(p.skippedCount, "fila no entra", "filas no entran")}` : null}
                    {p.skippedCount && p.warningsCount ? " · " : null}
                    {p.warningsCount ? `${plural(p.warningsCount, "fila entra con algún dato vacío", "filas entran con algún dato vacío")}` : null}
                  </summary>
                  <ul>
                    {[...p.skipped.map((s) => ({ ...s, kind: "No entra" })), ...p.warnings.map((s) => ({ ...s, kind: "Aviso" }))].map(
                      (s, i) => (
                        <li key={i}>
                          Línea {s.line}: {s.kind}. {s.reason}
                        </li>
                      )
                    )}
                  </ul>
                </details>
              ) : null}

              {!p.unitInFile ? (
                <fieldset className="hist-unit">
                  <legend className="list-group-title">El archivo no dice la unidad. ¿Los pesos están en…?</legend>
                  <div className="segmented segmented--block">
                    {(["kg", "lb"] as const).map((u) => (
                      <label key={u}>
                        <input
                          type="radio"
                          name={`${uid}-unit`}
                          value={u}
                          checked={stage.unit === u}
                          onChange={() => setStage({ ...stage, unit: u })}
                        />
                        {u === "kg" ? "Kilos (kg)" : "Libras (lb)"}
                      </label>
                    ))}
                  </div>
                </fieldset>
              ) : null}

              {pending.length ? (
                <div className="hist-match">
                  <h3 className="list-group-title">Ejercicios sin reconocer ({pending.length})</h3>
                  <p className="hist-help">
                    Elige a qué ejercicio corresponde cada uno para saber qué músculos trabaja. Si no está, déjalo en
                    «Guardar sin músculos». La próxima vez se recordará.
                  </p>
                  <ul className="list-group">
                    {pending.map((e) => (
                      <MatchRow
                        key={e.name}
                        e={e}
                        value={stage.mapping[e.name] ?? NONE}
                        catalog={catalog}
                        names={names}
                        onChange={(v) => setStage({ ...stage, mapping: { ...stage.mapping, [e.name]: v } })}
                      />
                    ))}
                  </ul>
                </div>
              ) : null}
              {known.length ? (
                <details className="hist-issues">
                  <summary>{plural(known.length, "ejercicio reconocido", "ejercicios reconocidos")}</summary>
                  <ul>
                    {known.map((e) => (
                      <li key={e.name}>
                        {e.name} → {names.get(e.exerciseId ?? "") ?? "Sin músculos"}
                        {e.how === "antes" ? " (elegido antes)" : ""}
                      </li>
                    ))}
                  </ul>
                </details>
              ) : null}

              <div className="hist-actions">
                <button type="button" className="btn btn--gray" disabled={busy !== null} onClick={() => setStage(null)}>
                  Cancelar
                </button>
                <button
                  type="button"
                  className="btn"
                  disabled={busy !== null || !stage.unit}
                  aria-busy={busy === "save" || undefined}
                  onClick={() => void save()}
                >
                  {busy === "save" ? "Guardando…" : `Guardar ${plural(fresh, "entreno", "entrenos")}`}
                </button>
              </div>
              {!stage.unit ? <p className="hist-help">Elige kg o lb para poder guardar.</p> : null}
            </>
          )}
        </div>
      ) : null}
      <div aria-live="polite">{msg ? <FormAlert msg={msg} /> : null}</div>
    </section>
  );
}

function MatchRow({
  e,
  value,
  catalog,
  names,
  onChange
}: {
  e: ExerciseMatch;
  value: string;
  catalog: Option[];
  names: Map<string, string>;
  onChange: (v: string) => void;
}) {
  const id = useId();
  return (
    <li className="list-row hist-match-row">
      <label className="list-row-main" htmlFor={id}>
        {e.name}
        <span className="list-row-sub">{plural(e.sets, "serie", "series")}</span>
      </label>
      <select id={id} className="hist-select" value={value} onChange={(ev) => onChange(ev.target.value)}>
        <option value={NONE}>Guardar sin músculos</option>
        {e.suggestions.length ? (
          <optgroup label="Parecidos">
            {e.suggestions.map((s) => (
              <option key={s} value={s}>
                {names.get(s)}
              </option>
            ))}
          </optgroup>
        ) : null}
        <optgroup label="Todos">
          {catalog.map((o) => (
            <option key={o.id} value={o.id}>
              {o.name}
            </option>
          ))}
        </optgroup>
      </select>
    </li>
  );
}
