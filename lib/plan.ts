import { addDays, dateKey, daysBetween, parseDateLocal } from "@/lib/dates";
import type { ParsedPlan } from "@/lib/plan-data";
import {
  ANTERIOR_FUERZA_V2_DESDE,
  DAY_OVERRIDES,
  DAY_TINT_OVERRIDES,
  POSTERIOR_FUERZA_V2_DESDE,
  SAUNA_DAYS
} from "@/lib/plan-data/calendar";
import type { DayPlan, DayPlanBlock, HtmlMatch, MatchVenue } from "@/lib/types";

function sortedMatches(matches: HtmlMatch[]) {
  return [...matches].sort((a, b) => a.date.localeCompare(b.date));
}

export function rivalLabel(m: HtmlMatch) {
  return m.venue === "casa" ? m.away : m.home;
}

function mdLabelForDay(daysFromStart: number, daysToEnd: number) {
  if (daysFromStart === 0 || daysToEnd === 0) return "MD";
  if (daysFromStart === 1) return "MD+1";
  if (daysFromStart === 2) return "MD+2";
  if (daysToEnd === 1) return "MD-1";
  if (daysToEnd === 2) return "MD-2";
  if (daysToEnd === 3) return "MD-3";
  if (daysToEnd === 4) return "MD-4";
  if (daysToEnd === 5) return "MD-5";
  return null;
}

export function buildMdMap(matches: HtmlMatch[]) {
  const map: Record<string, string> = {};
  const sorted = sortedMatches(matches);
  for (let i = 0; i < sorted.length - 1; i += 1) {
    const start = parseDateLocal(sorted[i].date);
    const end = parseDateLocal(sorted[i + 1].date);
    for (let d = start; d <= end; d = addDays(d, 1)) {
      const key = dateKey(d);
      const label = mdLabelForDay(daysBetween(start, d), daysBetween(d, end));
      if (label) map[key] = label;
    }
  }
  return map;
}

function buildStrengthDayMap(matches: HtmlMatch[], mdMap: Record<string, string>, strengthFrom: string) {
  const map: Record<string, "anterior" | "posterior"> = {};
  const sorted = sortedMatches(matches);

  for (let i = 0; i < sorted.length - 1; i += 1) {
    const start = parseDateLocal(sorted[i].date);
    const end = parseDateLocal(sorted[i + 1].date);
    const workDays: { key: string; tag: string }[] = [];

    for (let d = addDays(start, 1); d < end; d = addDays(d, 1)) {
      const key = dateKey(d);
      if (key < strengthFrom) continue;
      const tag = mdMap[key];
      if (!tag || tag === "MD" || tag === "MD-1" || tag === "MD+1" || tag === "MD+2") continue;
      workDays.push({ key, tag });
    }
    if (!workDays.length) continue;

    const tags = new Set(workDays.map((w) => w.tag));
    let anteriorTag: string | null = null;
    if (tags.has("MD-5")) anteriorTag = "MD-5";
    else if (tags.has("MD-4")) anteriorTag = "MD-4";
    else if (tags.has("MD-3")) anteriorTag = "MD-3";

    let posteriorTag: string | null = null;
    if (anteriorTag === "MD-5") posteriorTag = "MD-3";
    else if (anteriorTag === "MD-4") posteriorTag = "MD-2";
    else if (anteriorTag === "MD-3") posteriorTag = "MD-1";
    if (posteriorTag === "MD-1") posteriorTag = null;

    const antDay = anteriorTag ? workDays.find((w) => w.tag === anteriorTag) : null;
    const postDay = posteriorTag ? workDays.find((w) => w.tag === posteriorTag) : null;

    if (antDay && postDay && daysBetween(parseDateLocal(antDay.key), parseDateLocal(postDay.key)) === 2) {
      map[antDay.key] = "anterior";
      map[postDay.key] = "posterior";
    } else if (antDay && (anteriorTag === "MD-4" || anteriorTag === "MD-3")) {
      map[antDay.key] = "anterior";
    }
  }
  return map;
}

function buildFieldDayMap(strengthMap: Record<string, "anterior" | "posterior">) {
  const map: Record<string, true> = {};
  for (const key of Object.keys(strengthMap)) {
    if (strengthMap[key] !== "anterior") continue;
    const antDate = parseDateLocal(key);
    const fieldKey = dateKey(addDays(antDate, 1));
    const postKey = dateKey(addDays(antDate, 2));
    if (strengthMap[postKey] === "posterior") map[fieldKey] = true;
  }
  return map;
}

function microcycleHasMd5(matches: HtmlMatch[], mdMap: Record<string, string>, iso: string) {
  const sorted = sortedMatches(matches);
  const d = parseDateLocal(iso);
  for (let i = 0; i < sorted.length - 1; i += 1) {
    const start = parseDateLocal(sorted[i].date);
    const end = parseDateLocal(sorted[i + 1].date);
    if (d <= start || d >= end) continue;
    for (let cur = addDays(start, 1); cur < end; cur = addDays(cur, 1)) {
      if (mdMap[dateKey(cur)] === "MD-5") return true;
    }
    return false;
  }
  return false;
}

function isquioComplementariaForPosterior(md: string, _weekHasMd5: boolean) {
  if (md === "MD-3" || md === "MD-2") return "activacion-complementaria-isquios-2";
  return "activacion-complementaria-isquios-1";
}

// MD+1 con entrenamiento de club (cualquier día salvo domingo): rutina básica Óptimo; el recovery completo lo hace el equipo.
function md1HasClubTraining(iso: string) {
  return parseDateLocal(iso).getDay() !== 0;
}

function sessionDurationMinutes(
  md: string | null,
  iso: string,
  parsed: ParsedPlan,
  strengthMap: Record<string, "anterior" | "posterior">,
  fieldMap: Record<string, true>
) {
  if (md === "MD+1") return md1HasClubTraining(iso) ? 15 : null;
  if (!md || md === "MD" || md === "MD-1") return null;
  const blocks = parsed.mdOnlineBlocks[md];
  if (!blocks) return null;
  const strengthRole = iso >= parsed.strengthFrom ? strengthMap[iso] : null;
  let min = 7;
  let max = 7;
  if (strengthRole === "posterior" || (blocks.specific && blocks.specific.length)) {
    min += 5;
    max += 5;
  }
  if (strengthRole === "anterior") {
    min += 5;
    max += 10;
  } else if (strengthRole === "posterior") {
    min += 5;
    max += 10;
  } else if (blocks.activation && blocks.activation.length) {
    min += 5;
    max += 10;
  }
  if (strengthRole) {
    min += 10;
    max += 10;
  }
  if (md === "MD-2") {
    min += 5;
    max += 5;
  }
  if (blocks.frontal?.length) {
    min += 10;
    max += 14;
  }
  if (iso >= parsed.strengthFrom && fieldMap[iso]) {
    min += 8;
    max += 12;
  }
  return Math.round((min + max) / 2);
}

function pushProtocol(parsed: ParsedPlan, blocks: DayPlanBlock[], protocolId: string, qtyOverride?: string) {
  const p = parsed.protocols[protocolId];
  if (!p) return;
  blocks.push({
    kind: "protocol",
    protocolId,
    label: p.label,
    qty: qtyOverride ?? p.qty ?? null,
    info: p.info ?? null,
    video: p.video ?? null,
    blurb: p.blurb ?? null
  });
}

function buildBlocks(
  parsed: ParsedPlan,
  iso: string,
  md: string | null,
  match: HtmlMatch | undefined,
  strengthMap: Record<string, "anterior" | "posterior">,
  fieldMap: Record<string, true>
): DayPlanBlock[] {
  const blocks: DayPlanBlock[] = [];
  if (match) {
    const rival = rivalLabel(match);
    const short = parsed.shortNames[rival] || rival;
    const venueText = match.venue === "casa" ? "casa" : "fuera";
    const timeText = match.time ? match.time : "—";
    blocks.push({ kind: "match", text: `Partido · ${short} (${venueText}) · ${timeText}` });
    if (md === "MD") blocks.push({ kind: "note", text: "Sin sesión de gimnasio Óptimo este día." });
  }

  if (md === "MD-1") {
    blocks.push({
      kind: "note",
      text: "Sesión previa al partido con el club (concentrados). Sin entrenamiento Óptimo."
    });
  } else if (md === "MD+1" && md1HasClubTraining(iso)) {
    blocks.push({ kind: "section", title: "Base" });
    for (const id of parsed.baseOnline) pushProtocol(parsed, blocks, id);
    blocks.push({ kind: "section", title: "Activación" });
    pushProtocol(parsed, blocks, "activacion-basica-aductores");
    pushProtocol(parsed, blocks, "activacion-basica-isquios-1");
    pushProtocol(parsed, blocks, "activacion-basica-lumbar-1");
    blocks.push({ kind: "note", text: "Rutina básica; el recovery completo lo haces con el equipo." });
  } else if (md === "MD+1") {
    blocks.push({
      kind: "note",
      text: "Recuperación según minutos del partido; te concretamos la sesión cuando toque."
    });
  } else if (md && parsed.mdOnlineBlocks[md]) {
    const mdBlocks = parsed.mdOnlineBlocks[md];
    const strengthRole = iso >= parsed.strengthFrom ? strengthMap[iso] : null;
    blocks.push({ kind: "section", title: "Base" });
    for (const id of parsed.baseOnline) pushProtocol(parsed, blocks, id);

    if (strengthRole === "posterior") {
      blocks.push({ kind: "section", title: "Específica" });
      pushProtocol(parsed, blocks, "rutina-movilidad-4");
      blocks.push({ kind: "section", title: "Activación" });
      pushProtocol(parsed, blocks, "activacion-basica-isquios-1");
      pushProtocol(parsed, blocks, isquioComplementariaForPosterior(md, microcycleHasMd5(parsed.matches, buildMdMap(parsed.matches), iso)));
      blocks.push({ kind: "section", title: "Fuerza" });
      if (parsed.posteriorFuerzaV2.includes(iso) || iso >= POSTERIOR_FUERZA_V2_DESDE) {
        pushProtocol(parsed, blocks, "fuerza-isquios-mancuernas-bilateral");
        const sube = iso >= "2026-11-19"; // semana del partido en domingo: más carga y 2 series en salidas a cajón
        pushProtocol(parsed, blocks, sube ? "fuerza-isquios-mancuernas-unilateral-12-5" : "fuerza-isquios-mancuernas-unilateral");
        pushProtocol(parsed, blocks, sube ? "hip-thrust-barra-60" : "hip-thrust-barra-50");
        pushProtocol(parsed, blocks, sube ? "fuerza-isquios-salida-cajon-sagital-medball-2s" : "fuerza-isquios-salida-cajon-sagital-medball");
        pushProtocol(parsed, blocks, sube ? "fuerza-isquios-salida-cajon-frontal-abierto-medball-2s" : "fuerza-isquios-salida-cajon-frontal-abierto-medball");
      } else {
        pushProtocol(parsed, blocks, "fuerza-isquios-bilateral");
        pushProtocol(parsed, blocks, "fuerza-isquios-isometrico-cuna");
        blocks.push({
          kind: "note",
          text: "2 series del bloque: hip thrust sin peso + isométrico de cuña."
        });
        pushProtocol(parsed, blocks, "fuerza-isquios-unilateral");
        pushProtocol(parsed, blocks, "fuerza-isquios-mancuernas-miniband");
        pushProtocol(parsed, blocks, "hip-thrust-barra");
      }
    } else if (strengthRole === "anterior") {
      blocks.push({ kind: "section", title: "Específica" });
      pushProtocol(parsed, blocks, "movilidad-cadera-lumbar-1");
      blocks.push({ kind: "section", title: "Activación" });
      pushProtocol(parsed, blocks, "oso-isometrico");
      pushProtocol(parsed, blocks, "oso-pierna-atras-rodilla-pecho");
      pushProtocol(parsed, blocks, "oso-pierna-extendida-mano-contraria");
      pushProtocol(parsed, blocks, "bicho-muerto-elastico-empeines");
      pushProtocol(parsed, blocks, "caballero-isometrico-rodilla-cerca-suelo");
      pushProtocol(parsed, blocks, "caballero-subida-posicion-a");
      pushProtocol(parsed, blocks, "caballero-tandem");
      blocks.push({ kind: "section", title: "Fuerza" });
      if (parsed.anteriorFuerzaV2.includes(iso) || iso >= ANTERIOR_FUERZA_V2_DESDE) {
        pushProtocol(parsed, blocks, "fuerza-cuadriceps-unilateral");
        pushProtocol(parsed, blocks, "fuerza-cuadriceps-zancada-caballero-mancuernas");
        pushProtocol(parsed, blocks, "fuerza-cuadriceps-salto-cajon-carga");
        pushProtocol(parsed, blocks, "fuerza-cuadriceps-hop-jump-trx");
      } else {
        pushProtocol(parsed, blocks, "fuerza-cuadriceps-bilateral");
        pushProtocol(parsed, blocks, "fuerza-cuadriceps-unilateral");
        pushProtocol(parsed, blocks, "fuerza-cuadriceps-salto-cajon");
      }
    } else {
      if (mdBlocks.specific?.length) {
        blocks.push({ kind: "section", title: "Específica" });
        for (const id of mdBlocks.specific) pushProtocol(parsed, blocks, id);
      }
      if (mdBlocks.activation?.length) {
        blocks.push({ kind: "section", title: "Activación" });
        for (const id of mdBlocks.activation) pushProtocol(parsed, blocks, id);
      }
      if (mdBlocks.frontal?.length) {
        blocks.push({ kind: "section", title: "Cadera y glúteo" });
        for (const id of mdBlocks.frontal) pushProtocol(parsed, blocks, id);
      }
    }

    if (iso >= parsed.strengthFrom && fieldMap[iso]) {
      blocks.push({ kind: "section", title: "Campo" });
      pushProtocol(parsed, blocks, "campo-reloj-arena");
      blocks.push({
        kind: "note",
        text: "Diagonales del campo en progresión hasta ~90% Vmax; el ancho del campo en trote y luego la otra diagonal. 1 serie × 4 progresiones en diagonal. En semanas siguientes subiremos series/reps y cambiaremos ejercicios."
      });
    }

    if (md === "MD-2") {
      blocks.push({ kind: "section", title: "Aceleración" });
      pushProtocol(parsed, blocks, "aceleracion-sled-push");
      blocks.push({
        kind: "note",
        text: "5 m por salida, lo más rápido/fuerte posible (trineo ≥45–50 kg). Más adelante subiremos series y repeticiones y añadiremos pliometría; de momento sin plyo."
      });
    }
  } else if (!match) {
    blocks.push({ kind: "note", text: "Sin bloque asignado para este día." });
  }

  return blocks;
}

function buildOverridePlan(
  parsed: ParsedPlan,
  iso: string,
  o: (typeof DAY_OVERRIDES)[string],
  strengthMap: Record<string, "anterior" | "posterior">,
  fieldMap: Record<string, true>
): DayPlan {
  const empty = { matchOpponent: null, matchVenue: null, matchTime: null, matchCompetition: null };
  if (o.kind === "anterior-v2") {
    const sm = { ...strengthMap, [iso]: "anterior" as const };
    const fm = { ...fieldMap };
    delete fm[iso];
    return {
      date: iso,
      mdTag: o.mdTag,
      title: o.mdTag,
      minutes: sessionDurationMinutes(o.mdTag, iso, parsed, sm, fm),
      blocks: [...buildBlocks(parsed, iso, o.mdTag, undefined, sm, fm)],
      ...empty
    };
  }
  if (o.kind === "md-movido") {
    const src = o.sourceMd ?? o.mdTag;
    const fm: Record<string, true> = { ...fieldMap, [iso]: true };
    if (o.sinCampo) delete fm[iso];
    const sm = { ...strengthMap };
    delete sm[iso];
    return {
      date: iso,
      mdTag: o.mdTag,
      title: o.mdTag,
      minutes: sessionDurationMinutes(src, iso, parsed, sm, fm),
      blocks: [...buildBlocks(parsed, iso, src, undefined, sm, fm)],
      ...empty
    };
  }
  if (o.kind === "activacion-general") {
    const blocks: DayPlanBlock[] = [{ kind: "section", title: "Específica" }];
    pushProtocol(parsed, blocks, "movilidad-cadera-lumbar-1");
    blocks.push({ kind: "section", title: "Activación" });
    pushProtocol(parsed, blocks, "activacion-basica-aductores");
    pushProtocol(parsed, blocks, "activacion-basica-isquios-1");
    pushProtocol(parsed, blocks, "activacion-basica-lumbar-1");
    return { date: iso, mdTag: o.mdTag, title: "Activación general", minutes: 20, blocks, ...empty };
  }
  if (o.kind === "posterior-v2") {
    // Con MD-3 el trineo no va en este día (pasa al MD-2); en los demás se mantiene el MD-2 de siempre.
    const postMd = o.mdTag === "MD-3" ? "MD-3" : "MD-2";
    const sm = { ...strengthMap, [iso]: "posterior" as const };
    const fm = { ...fieldMap };
    delete fm[iso];
    return {
      date: iso,
      mdTag: o.mdTag,
      title: "Cadena posterior",
      minutes: sessionDurationMinutes(postMd, iso, parsed, sm, fm),
      blocks: [...buildBlocks(parsed, iso, postMd, undefined, sm, fm)],
      ...empty
    };
  }
  if (o.kind === "isquio-sled") {
    const blocks: DayPlanBlock[] = [{ kind: "section", title: "Base" }];
    for (const id of parsed.baseOnline) pushProtocol(parsed, blocks, id);
    blocks.push({ kind: "section", title: "Específica" });
    pushProtocol(parsed, blocks, "rutina-movilidad-3");
    blocks.push({ kind: "section", title: "Activación" });
    pushProtocol(parsed, blocks, "activacion-basica-isquios-1");
    pushProtocol(parsed, blocks, "activacion-complementaria-isquios-1");
    blocks.push({ kind: "section", title: "Aceleración" });
    pushProtocol(parsed, blocks, "aceleracion-sled-push");
    blocks.push({
      kind: "note",
      text: "5 m por salida, lo más rápido/fuerte posible (trineo ≥45–50 kg). Sin plyo de momento."
    });
    return { date: iso, mdTag: o.mdTag, title: "Isquios + trineo", minutes: 25, blocks, ...empty };
  }
  const titles: Record<string, string> = {
    libre: "Libre",
    vacaciones: "Vacaciones",
    pretemporada: "Pretemporada",
    pendiente: "Pendiente",
    club: "Club",
    "recovery-club": "Recovery club",
    amistoso: "Amistoso"
  };
  const rivalShort = o.rival ? parsed.shortNames[o.rival] ?? o.rival : null;
  return {
    date: iso,
    mdTag: o.mdTag,
    title: o.kind === "amistoso" && rivalShort ? `Amistoso · ${rivalShort}` : o.title ?? titles[o.kind] ?? o.kind,
    minutes: null,
    blocks: [{ kind: "note", text: o.note ?? titles[o.kind] ?? o.kind }],
    ...(o.kind === "amistoso"
      ? { matchOpponent: o.rival ?? "Amistoso", matchVenue: o.venue ?? null, matchTime: null, matchCompetition: "Amistoso" }
      : empty)
  };
}

function withSauna(parsed: ParsedPlan, plan: DayPlan): DayPlan {
  if (!SAUNA_DAYS.includes(plan.date)) return plan;
  const blocks = [...plan.blocks];
  blocks.push({ kind: "section", title: "Sauna" });
  pushProtocol(parsed, blocks, "sauna-exposicion");
  return { ...plan, blocks };
}

export function buildDayPlans(parsed: ParsedPlan): DayPlan[] {
  const mdMap = buildMdMap(parsed.matches);
  const strengthMap = buildStrengthDayMap(parsed.matches, mdMap, parsed.strengthFrom);
  const fieldMap = buildFieldDayMap(strengthMap);
  const byDate: Record<string, HtmlMatch> = {};
  for (const m of parsed.matches) {
    if (!byDate[m.date]) byDate[m.date] = m;
  }

  const dates = new Set([...Object.keys(mdMap), ...Object.keys(byDate), ...Object.keys(DAY_OVERRIDES)]);
  const plans: DayPlan[] = [];
  for (const iso of [...dates].sort()) {
    const override = DAY_OVERRIDES[iso];
    if (override) {
      plans.push(withSauna(parsed, buildOverridePlan(parsed, iso, override, strengthMap, fieldMap)));
      continue;
    }
    const md = mdMap[iso] ?? null;
    const match = byDate[iso];
    const minutes = sessionDurationMinutes(md, iso, parsed, strengthMap, fieldMap);
    const title = match
      ? `Partido · ${parsed.shortNames[rivalLabel(match)] || rivalLabel(match)}`
      : md ?? "Sesión";
    plans.push(
      withSauna(parsed, {
        date: iso,
        mdTag: md,
        title,
        minutes,
        blocks: buildBlocks(parsed, iso, md, match, strengthMap, fieldMap),
        matchOpponent: match ? rivalLabel(match) : null,
        matchVenue: (match?.venue as MatchVenue | undefined) ?? null,
        matchTime: match?.time ?? null,
        matchCompetition: match?.comp ?? null
      })
    );
  }
  return plans;
}

export function loadClassForMdTag(tag: string | null) {
  if (!tag || tag === "MD" || tag === "MD-1") return null;
  const byTag: Record<string, string> = {
    "MD+2": "load-md-plus2",
    "MD-2": "load-md-minus2",
    "MD+1": "load-md-plus1",
    "MD-3": "load-md-minus3",
    "MD-4": "load-md-minus4",
    "MD-5": "load-md-minus5",
    // Sesiones del club en vacaciones: mismos tintes, de suave a fuerte.
    "Resist.": "load-md-minus2",
    "Interv.": "load-md-minus3",
    "Fuerza": "load-md-minus4"
  };
  return byTag[tag] ?? null;
}

export function loadClassForDay(iso: string, tag: string | null) {
  return iso in DAY_TINT_OVERRIDES ? DAY_TINT_OVERRIDES[iso] : loadClassForMdTag(tag);
}

export const LOAD_TINT_FROM = "2026-10-19";
