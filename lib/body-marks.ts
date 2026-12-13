/**
 * Marcas del monigote en las «Molestias» del diario. El texto es la única fuente: marcar escribe o
 * actualiza las líneas `Molestia: …` y `Cargado: …`, y el dibujo se pinta leyéndolas. El resto del
 * texto (y lo que no se reconozca dentro de esas líneas) no se toca.
 */
export type Mark = "molestia" | "cargado";

export const MARK_LABEL: Record<Mark, string> = { molestia: "Molestia", cargado: "Cargado" };

// `fem`: concuerda el lado en femenino. Sin `sided`: una sola zona (abdomen, lumbar, cuello).
const ZONES: { id: string; name: string; fem?: true; sided?: false }[] = [
  { id: "cuello", name: "cuello", sided: false },
  { id: "trapecio", name: "trapecio" },
  { id: "hombro", name: "hombro" },
  { id: "pecho", name: "pecho" },
  { id: "espalda", name: "espalda", fem: true },
  { id: "biceps", name: "bíceps" },
  { id: "triceps", name: "tríceps" },
  { id: "antebrazo", name: "antebrazo" },
  { id: "abdomen", name: "abdomen", sided: false },
  { id: "oblicuos", name: "oblicuo" },
  { id: "lumbar", name: "lumbar", sided: false },
  { id: "gluteo", name: "glúteo" },
  { id: "cuadriceps", name: "cuádriceps" },
  { id: "isquios", name: "isquio" },
  { id: "aductores", name: "aductor" },
  { id: "rodilla", name: "rodilla", fem: true },
  { id: "gemelo", name: "gemelo" },
  { id: "tobillo", name: "tobillo" },
  { id: "pie", name: "pie" }
];

/** Clave de zona → nombre en el texto: `isquios-d` → «isquio derecho» (lado del deportista). */
export const ZONE_LABEL: Record<string, string> = Object.fromEntries(
  ZONES.flatMap((z) =>
    z.sided === false
      ? [[z.id, z.name]]
      : [
          [`${z.id}-d`, `${z.name} ${z.fem ? "derecha" : "derecho"}`],
          [`${z.id}-i`, `${z.name} ${z.fem ? "izquierda" : "izquierdo"}`]
        ]
  )
);

const norm = (s: string) =>
  s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().replace(/\s+/g, " ").trim();
const BY_NAME = new Map(Object.entries(ZONE_LABEL).map(([k, label]) => [norm(label), k]));
const LINE = /^\s*(molestia|cargado)\s*:/i;

/** Si la línea es `Molestia: …` o `Cargado: …`: su tipo, su prefijo tal cual y sus elementos. */
function parseLine(line: string) {
  const m = LINE.exec(line);
  if (!m) return null;
  const colon = line.indexOf(":");
  const items = line.slice(colon + 1).split(",").map((s) => s.trim()).filter(Boolean);
  return { mark: m[1].toLowerCase() as Mark, prefix: line.slice(0, colon), items };
}

/** Zonas marcadas en el texto, en el orden en que aparecen. */
export function readMarks(text: string): Map<string, Mark> {
  const out = new Map<string, Mark>();
  for (const line of text.split("\n")) {
    const p = parseLine(line);
    for (const item of p?.items ?? []) {
      const k = BY_NAME.get(norm(item));
      if (k) out.set(k, p!.mark);
    }
  }
  return out;
}

/** Marca (`mark`) o quita (`null`) una zona y devuelve el texto nuevo. Solo cambia las líneas afectadas. */
export function setMark(text: string, zone: string, mark: Mark | null): string {
  if (mark && readMarks(text).get(zone) === mark) return text;
  const lines = text.split("\n");
  for (let i = 0; i < lines.length; i++) {
    const p = parseLine(lines[i]);
    if (!p) continue;
    const keep = p.items.filter((s) => BY_NAME.get(norm(s)) !== zone);
    if (keep.length === p.items.length) continue;
    // Sin nada más en la línea, se quita entera.
    lines[i] = keep.length ? `${p.prefix}: ${keep.join(", ")}` : "\u0000";
  }
  const kept = lines.filter((l) => l !== "\u0000");
  if (!mark) return kept.join("\n");
  const label = ZONE_LABEL[zone];
  const at = kept.findIndex((l) => parseLine(l)?.mark === mark);
  if (at >= 0) {
    const p = parseLine(kept[at])!;
    kept[at] = `${p.prefix}: ${[...p.items, label].join(", ")}`;
    return kept.join("\n");
  }
  const rest = kept.join("\n");
  const line = `${MARK_LABEL[mark]}: ${label}`;
  return rest.trim() === "" ? line : rest.endsWith("\n") ? rest + line : `${rest}\n${line}`;
}
