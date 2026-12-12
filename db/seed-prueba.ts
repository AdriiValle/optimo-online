// Datos inventados para la rama Neon de prueba (prueba-entrenos). Nunca contra producción.
// Uso: npm run db:seed:prueba (carga .env.prueba.local). Repetible: rehace plan, diarios y carreras
// de estas 4 cuentas con fechas relativas a hoy; no toca workouts ni nada más.
import bcrypt from "bcryptjs";
import { unpooledSql } from "../lib/db";
import { addDays, dateKey } from "../lib/dates";
import protocols from "../lib/plan-data/protocols.json";
import type { DayPlanBlock, Sport } from "../lib/types";

const PROD_HOST = "ep-fancy-dust-b9isyd8c";

function need(name: string) {
  const v = process.env[name];
  if (!v) throw new Error(`${name} missing (¿has usado npm run db:seed:prueba?)`);
  return v;
}

function p(id: string): DayPlanBlock {
  const proto = (protocols as Record<string, { label: string; qty?: string; info?: string; video?: string; blurb?: string }>)[id];
  if (!proto) throw new Error(`protocolo ${id} no existe`);
  return {
    kind: "protocol",
    protocolId: id,
    label: proto.label,
    qty: proto.qty ?? null,
    info: proto.info ?? null,
    video: proto.video ?? null,
    blurb: proto.blurb ?? null
  };
}

const section = (title: string): DayPlanBlock => ({ kind: "section", title });

const FUERZA_PIERNA = [section("Movilidad"), p("rutina-movilidad-1"), section("Fuerza"), p("fuerza-cuadriceps-bilateral"), p("fuerza-cuadriceps-zancada-caballero-mancuernas"), p("hip-thrust-barra"), p("fuerza-isquios-mancuernas-bilateral")];
const FUERZA_ISQUIOS = [section("Activación"), p("activacion-basica-isquios-1"), section("Fuerza"), p("fuerza-isquios-unilateral"), p("hip-thrust-barra-50"), p("aceleracion-sled-push"), p("tren-superior-empujes-1")];
const FUERZA_CORE = [section("Core"), p("oso-isometrico"), p("bicho-muerto-elastico-empeines"), p("md2-plancha-lateral-aduccion-subir-bajar"), p("md2-aduccion-supino-90-45")];
const MOVILIDAD = [p("rutina-movilidad-2"), p("sauna-exposicion")];

type Day = { offset: number; title: string; minutes: number; blocks: DayPlanBlock[]; match?: string; rpe?: number };
type Run = { offset: number; km: number; min: number; rpe: number };
type Athlete = { email: string; name: string; sport: Sport; team: string | null; days: Day[]; runs: Run[] };

// offset = días desde hoy (0 = hoy, negativo = pasado). Sin `rpe` = día sin diario.
const ATHLETES: Athlete[] = [
  {
    email: "fuerza@prueba.optimo.test",
    name: "Lucía Prueba",
    sport: "other",
    team: null,
    days: [
      { offset: -9, title: "Pierna", minutes: 60, blocks: FUERZA_PIERNA, rpe: 7 },
      { offset: -7, title: "Isquios y empuje", minutes: 55, blocks: FUERZA_ISQUIOS, rpe: 8 },
      { offset: -5, title: "Core", minutes: 30, blocks: FUERZA_CORE, rpe: 5 },
      { offset: -4, title: "Movilidad", minutes: 25, blocks: MOVILIDAD, rpe: 3 },
      { offset: -2, title: "Pierna", minutes: 60, blocks: FUERZA_PIERNA, rpe: 9 },
      { offset: -1, title: "Isquios y empuje", minutes: 55, blocks: FUERZA_ISQUIOS },
      { offset: 0, title: "Core", minutes: 30, blocks: FUERZA_CORE },
      { offset: 2, title: "Pierna", minutes: 60, blocks: FUERZA_PIERNA }
    ],
    runs: []
  },
  {
    email: "futbol@prueba.optimo.test",
    name: "Marco Prueba",
    sport: "football",
    team: "CD Inventado",
    days: [
      { offset: -9, title: "MD-3", minutes: 50, blocks: FUERZA_ISQUIOS, rpe: 6 },
      { offset: -7, title: "MD-1", minutes: 20, blocks: MOVILIDAD, rpe: 4 },
      { offset: -6, title: "Partido", minutes: 90, blocks: [{ kind: "match", text: "CD Inventado – Atlético Ficticio" }], match: "Atlético Ficticio", rpe: 9 },
      { offset: -5, title: "MD+1", minutes: 25, blocks: MOVILIDAD, rpe: 3 },
      { offset: -3, title: "MD-4", minutes: 55, blocks: FUERZA_PIERNA, rpe: 7 },
      { offset: -2, title: "MD-3", minutes: 50, blocks: FUERZA_CORE, rpe: 6 },
      { offset: -1, title: "Partido", minutes: 90, blocks: [{ kind: "match", text: "Unión Imaginaria – CD Inventado" }], match: "Unión Imaginaria" },
      { offset: 0, title: "MD+1", minutes: 25, blocks: MOVILIDAD, rpe: 4 },
      { offset: 3, title: "MD-4", minutes: 55, blocks: FUERZA_PIERNA }
    ],
    runs: []
  },
  {
    email: "running@prueba.optimo.test",
    name: "Nora Prueba",
    sport: "running",
    team: null,
    days: [
      { offset: -8, title: "Fuerza", minutes: 40, blocks: FUERZA_CORE, rpe: 5 },
      { offset: -4, title: "Fuerza", minutes: 45, blocks: FUERZA_PIERNA, rpe: 6 },
      { offset: -3, title: "Movilidad", minutes: 20, blocks: MOVILIDAD },
      { offset: 1, title: "Fuerza", minutes: 40, blocks: FUERZA_CORE }
    ],
    runs: [
      { offset: -9, km: 8, min: 50, rpe: 4 },
      { offset: -6, km: 12, min: 62, rpe: 6 },
      { offset: -2, km: 5, min: 22, rpe: 8 },
      { offset: -1, km: 21.1, min: 115, rpe: 7 },
      { offset: 0, km: 6, min: 35, rpe: 3 }
    ]
  }
];

const ADMIN_EMAIL = "admin@prueba.optimo.test";

async function main() {
  for (const name of ["DATABASE_URL", "DATABASE_URL_UNPOOLED"]) {
    if (need(name).includes(PROD_HOST)) throw new Error(`${name} apunta a producción: no siembro`);
  }
  const adminHash = await bcrypt.hash(need("PRUEBA_ADMIN_PASSWORD"), 12);
  const athleteHash = await bcrypt.hash(need("PRUEBA_ATHLETE_PASSWORD"), 12);
  const today = new Date();
  const key = (offset: number) => dateKey(addDays(today, offset));

  const client = unpooledSql();
  const [{ endpoint }] = await client<{ endpoint: string }[]>`select current_setting('neon.endpoint_id', true) as endpoint`;
  if (!endpoint || endpoint === PROD_HOST || !need("DATABASE_URL_UNPOOLED").includes(endpoint)) {
    await client.end();
    throw new Error(`endpoint ${endpoint ?? "?"} no es la rama de prueba: no siembro`);
  }

  await client.begin(async (tx) => {
    await tx`select set_config('app.current_role', 'admin', true)`;
    const [admin] = await tx<{ id: string }[]>`
      insert into accounts (email, password_hash, role) values (${ADMIN_EMAIL}, ${adminHash}, 'admin')
      on conflict (email) do update set password_hash = excluded.password_hash, role = 'admin'
      returning id
    `;

    for (const a of ATHLETES) {
      const [acc] = await tx<{ id: string }[]>`
        insert into accounts (email, password_hash, role) values (${a.email}, ${athleteHash}, 'athlete')
        on conflict (email) do update set password_hash = excluded.password_hash, role = 'athlete'
        returning id
      `;
      const [ath] = await tx<{ id: string }[]>`
        insert into athletes (account_id, name, sport, team) values (${acc.id}, ${a.name}, ${a.sport}, ${a.team})
        on conflict (account_id) do update set name = excluded.name, sport = excluded.sport, team = excluded.team
        returning id
      `;
      await tx`delete from day_plans where athlete_id = ${ath.id}`;
      await tx`delete from diaries where athlete_id = ${ath.id}`;
      await tx`delete from runs where athlete_id = ${ath.id}`;

      for (const d of a.days) {
        await tx`
          insert into day_plans (athlete_id, date, title, minutes, blocks, match_opponent, match_venue)
          values (${ath.id}, ${key(d.offset)}::date, ${d.title}, ${d.minutes}, ${tx.json(d.blocks)},
                  ${d.match ?? null}, ${d.match ? "casa" : null})
        `;
        if (d.rpe != null) {
          await tx`
            insert into diaries (athlete_id, date, sleep_hours, sleep_quality, rpe, feeling)
            values (${ath.id}, ${key(d.offset)}::date, 7.5, 7, ${d.rpe}, 7)
          `;
        }
      }
      for (const r of a.runs) {
        await tx`
          insert into runs (athlete_id, date, distance_km, duration_s, rpe, created_by)
          values (${ath.id}, ${key(r.offset)}::date, ${r.km}, ${r.min * 60}, ${r.rpe}, ${admin.id})
        `;
      }
    }
  });

  await client.end();
  console.log(`seed-prueba ok · ${endpoint} · 1 admin y ${ATHLETES.length} deportistas · hoy ${key(0)}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
