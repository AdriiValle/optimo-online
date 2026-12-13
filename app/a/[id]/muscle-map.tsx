// Componente de servidor: los trazos del cuerpo no van al JS del cliente. El toque lo resuelve
// `MuscleCard` (home-client.tsx), que lee `data-say` del trazo tocado.
import Link from "next/link";
import { BODY, type BodyView } from "@/lib/training/body-paths";
import { LEVEL_LABEL, type FatigueResult, type LoadSource, type MuscleFatigue } from "@/lib/training/fatigue";
import { daysBetweenIso } from "@/lib/run-analysis";
import type { MuscleId } from "@/lib/training/muscles";

const ESTIMATE = {
  athlete:
    "Es una estimación. Cuenta como hecho lo que está en tu plan de días pasados, aunque no lo hayas hecho; no sabe lo que haces fuera de aquí.",
  admin:
    "Es una estimación. Cuenta como hecho lo que está en su plan de días pasados, aunque no lo haya hecho; no sabe lo que hace fuera de aquí."
};
const LEGEND = ["descansado", "algo", "cargado", "muy"] as const;
const SOURCE_LABEL: Record<LoadSource, string> = {
  plan: "plan (sin confirmar)",
  carrera: "carrera",
  partido: "partido",
  importado: "importado"
};
const num = (n: number) => (n < 0.05 ? "menos de 0,1" : n.toLocaleString("es-ES", { maximumFractionDigits: 1 }));

function ago(day: string | null, today: string) {
  if (!day) return null;
  const n = daysBetweenIso(day, today);
  return n === 0 ? "hoy" : n === 1 ? "ayer" : `hace ${n} días`;
}

function Figure({ view, label, byId }: { view: BodyView; label: string; byId: Map<MuscleId, MuscleFatigue> }) {
  return (
    <figure className="mmap-fig">
      <svg viewBox={view.viewBox} aria-hidden="true" focusable="false">
        <path className="mmap-base" d={view.base} />
        {Object.entries(view.muscles).map(([id, d]) => {
          const m = byId.get(id as MuscleId)!;
          return (
            <path
              key={id}
              className={`mmap-m mmap-l-${m.level}`}
              d={d}
              data-muscle={id}
              data-say={`${m.label}: ${LEVEL_LABEL[m.level].toLowerCase()}`}
            />
          );
        })}
      </svg>
      <figcaption>{label}</figcaption>
    </figure>
  );
}

/** Título, frase, figura (frente y espalda) y detalle del mapa. `figure` se envuelve en el cliente para el toque. */
export function muscleMapParts({
  fatigue,
  athleteId,
  today,
  isAdmin
}: {
  fatigue: FatigueResult;
  athleteId: string;
  today: string;
  isAdmin: boolean;
}) {
  const historial = `/a/${athleteId}/historial`;
  const title = isAdmin ? "Músculos hoy" : "Tus músculos hoy";
  if (!fatigue.hasData) {
    return {
      title,
      summary: null,
      figure: null,
      details: (
        <div className="mmap-empty" role="status">
          <strong>Sin datos todavía</strong>
          <span>
            {isAdmin
              ? "Cuando tenga plan, carreras o entrenos importados, aquí verás qué músculos lleva cargados."
              : "Cuando tengas plan, carreras o entrenos importados, aquí verás qué músculos llevas cargados."}
          </span>
          <Link className="btn btn--tinted" href={historial}>
            ¿Vienes de Strong o Hevy? Importa tu historial
          </Link>
        </div>
      )
    };
  }

  const byId = new Map(fatigue.muscles.map((m) => [m.muscle, m]));
  const sorted = [...fatigue.muscles].sort((a, b) => b.percent - a.percent || a.label.localeCompare(b.label, "es"));
  const skipped = fatigue.skipped;
  // Entrenador: sin carga (o 0 % redondeado) va junto en una última línea; deportista: todo, solo en palabra.
  const rows = isAdmin ? sorted.filter((m) => m.percent > 0) : sorted;
  const idle = isAdmin ? sorted.filter((m) => m.percent === 0) : [];
  const list = (
    <ul className="list-group mmap-list" aria-label="Carga por músculo">
      {rows.map((m) => (
        <li key={m.muscle} className="list-row">
          <span className="list-row-main">{m.label}</span>
          <span className="list-row-detail">
            {isAdmin ? `${m.percent} % · ` : ""}
            {LEVEL_LABEL[m.level]}
          </span>
          {isAdmin ? (
            <span className="list-row-sub mmap-sub">
              {`${num(m.sets)} series equiv. · último: ${ago(m.lastDay, today)} · ${m.sources.map((s) => SOURCE_LABEL[s]).join(", ")}`}
            </span>
          ) : null}
        </li>
      ))}
      {idle.length > 0 ? (
        <li className="list-row">
          <span className="list-row-main list-row-sub">
            Sin carga reciente: {idle.map((m) => m.label.toLocaleLowerCase("es")).join(", ")}
          </span>
        </li>
      ) : null}
    </ul>
  );

  return {
    title,
    summary: fatigue.summary,
    figure: (
      <div className="mmap-figs">
        <Figure view={BODY.front} label="Frente" byId={byId} />
        <Figure view={BODY.back} label="Espalda" byId={byId} />
      </div>
    ),
    details: (
      <>
        <ul className="mmap-legend" aria-label="Leyenda">
          {LEGEND.map((l) => (
            <li key={l}>
              <span className={`mmap-dot mmap-l-${l}`} aria-hidden="true" />
              {LEVEL_LABEL[l]}
            </li>
          ))}
        </ul>
        {isAdmin ? (
          list
        ) : (
          <details className="nut-details">
            <summary>
              <span className="nut-details-label">Ver por músculo</span>
            </summary>
            <div className="nut-body">{list}</div>
          </details>
        )}
        {isAdmin && skipped > 0 ? (
          <p className="mmap-note">
            {skipped === 1 ? "1 serie sin músculos no cuenta." : `${skipped} series sin músculos no cuentan.`}
          </p>
        ) : null}
        <p className="mmap-note">{isAdmin ? ESTIMATE.admin : ESTIMATE.athlete}</p>
        <Link className="btn btn--plain mmap-link" href={historial}>
          Historial de entrenos
        </Link>
      </>
    )
  };
}
