"use client";

import { type CSSProperties, useEffect, useMemo, useRef, useState } from "react";
import { MARK_LABEL, readMarks, setMark, ZONE_LABEL, type Mark } from "@/lib/body-marks";
import type { BodyFigure } from "@/lib/body-paths";

const MARKS: Mark[] = ["molestia", "cargado"];
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);
// Zonas de menos de ~20 px a 375: llevan debajo un área de toque más ancha (no le quita toques a las vecinas, que van encima).
const SMALL = /^(pie|tobillo|trapecio|biceps|aductores)-/;

/**
 * Cuadro de «Molestias» del diario y, si llega la figura, el monigote opcional encima. El texto es la
 * única fuente: el monigote escribe sus líneas en él (`lib/body-marks.ts`) y se pinta leyéndolo.
 */
export function MolestiasField({ initial, body, onEdit }: { initial: string; body: BodyFigure | null; onEdit: () => void }) {
  const [text, setText] = useState(initial);
  const [view, setView] = useState<"front" | "back">("front");
  const [zone, setZone] = useState<string | null>(null);
  const pickRef = useRef<HTMLDivElement>(null);
  // Con teclado, tras elegir zona el foco pasa a los botones de tipo (después de pintarlos).
  const [focusPick, setFocusPick] = useState(0);
  const marks = useMemo(() => readMarks(text), [text]);
  useEffect(() => {
    if (focusPick) pickRef.current?.querySelector("button")?.focus();
  }, [focusPick]);

  function choose(mark: Mark | null) {
    if (!zone) return;
    setText(setMark(text, zone, mark));
    onEdit();
  }

  const v = body?.[view];
  return (
    <>
      {v ? (
        <details className="nut-details bm">
          <summary>
            <span className="nut-details-label">Marcar en el cuerpo (opcional)</span>
          </summary>
          <div className="nut-body bm-body">
            <div
              className="segmented segmented--block bm-seg"
              role="group"
              aria-label="Vista del cuerpo"
              style={{ "--seg-count": 2, "--seg-index": view === "front" ? 0 : 1 } as CSSProperties}
            >
              <button type="button" aria-pressed={view === "front"} onClick={() => setView("front")}>
                De frente
              </button>
              <button type="button" aria-pressed={view === "back"} onClick={() => setView("back")}>
                De espaldas
              </button>
            </div>
            <svg className="bm-fig" viewBox={v.viewBox} role="group" aria-label={view === "front" ? "Cuerpo de frente" : "Cuerpo de espaldas"}>
              <path className="bm-base" d={v.base} />
              {Object.entries(v.zones).map(([k, d]) =>
                SMALL.test(k) ? <path key={k} d={d} className="bm-hit" aria-hidden="true" onClick={() => setZone(k)} /> : null
              )}
              {Object.entries(v.zones).map(([k, d]) => {
                const m = marks.get(k);
                return (
                  <path
                    key={k}
                    d={d}
                    className={`bm-z${m ? ` bm-${m}` : ""}${zone === k ? " is-sel" : ""}`}
                    data-zone={k}
                    role="button"
                    tabIndex={0}
                    aria-label={`${cap(ZONE_LABEL[k])}, ${m ? MARK_LABEL[m].toLowerCase() : "sin marcar"}`}
                    onClick={() => setZone(k)}
                    onKeyDown={(e) => {
                      if (e.key !== "Enter" && e.key !== " ") return;
                      e.preventDefault();
                      setZone(k);
                      setFocusPick((n) => n + 1);
                    }}
                  />
                );
              })}
            </svg>
            {zone ? (
              <div className="bm-pick" ref={pickRef} role="group" aria-label={cap(ZONE_LABEL[zone])}>
                <p className="bm-pick-zone">{cap(ZONE_LABEL[zone])}</p>
                <div className="bm-pick-btns">
                  {MARKS.map((m) => (
                    <button key={m} type="button" className={`btn btn--gray bm-btn bm-${m}`} aria-pressed={marks.get(zone) === m} onClick={() => choose(m)}>
                      <span className="bm-dot" aria-hidden="true" />
                      {MARK_LABEL[m]}
                    </button>
                  ))}
                  {marks.has(zone) ? (
                    <button type="button" className="btn btn--plain bm-btn" onClick={() => choose(null)}>
                      Quitar
                    </button>
                  ) : null}
                </div>
              </div>
            ) : (
              <p className="bm-hint">Toca una zona para marcar molestia o carga. Se escribe abajo, en el texto.</p>
            )}
            {marks.size > 0 ? (
              <ul className="bm-list" aria-label="Zonas marcadas">
                {MARKS.map((m) => {
                  const names = [...marks].filter(([, x]) => x === m).map(([k]) => ZONE_LABEL[k]);
                  return names.length ? (
                    <li key={m}>
                      <span className={`bm-dot bm-${m}`} aria-hidden="true" />
                      <span>
                        <strong>{MARK_LABEL[m]}:</strong> {names.join(", ")}
                      </span>
                    </li>
                  ) : null;
                })}
              </ul>
            ) : null}
          </div>
        </details>
      ) : null}
      <div className="list-group diary-note">
        <textarea
          id="diary-molestias"
          name="molestias"
          rows={3}
          placeholder="Qué te duele o molesta…"
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
      </div>
    </>
  );
}
