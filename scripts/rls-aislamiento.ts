// PRO-18 fase 1: prueba de aislamiento con el rol de la app (online_app, sin BYPASSRLS).
// Entra como cada deportista con el mismo withRls que usa la app y exige 0 filas de los demás en
// diaries, runs, day_plans y meal_items; la nutricionista solo ve a sus deportistas asignados.
// Solo lee. Uso (rama de prueba): tsx scripts/dev-prueba.ts node node_modules/tsx/dist/cli.mjs scripts/rls-aislamiento.ts
import { sql } from "@/lib/db";
import { withRls, type RlsContext } from "@/lib/rls";

type Athlete = { id: string; account_id: string };
const TABLES = ["diaries", "runs", "day_plans", "meal_items"] as const;
const fails: string[] = [];
const check = (ok: boolean, msg: string) => {
  console.log(`${ok ? "ok  " : "FALLA"} ${msg}`);
  if (!ok) fails.push(msg);
};

// meal_items no tiene athlete_id: se cuenta por el meal_slot al que pertenece.
function countFor(table: (typeof TABLES)[number], athleteId: string, ctx: RlsContext) {
  return withRls(ctx, async (tx) => {
    const rows =
      table === "meal_items"
        ? await tx`select count(*)::int n from meal_items mi join meal_slots ms on ms.id = mi.meal_slot_id where ms.athlete_id = ${athleteId}`
        : await tx`select count(*)::int n from ${tx(table)} where athlete_id = ${athleteId}`;
    return rows[0].n as number;
  });
}

async function main() {
  const [me] = await sql()`select current_user u, r.rolbypassrls b, r.rolsuper s,
    (select count(*)::int from pg_tables where schemaname = 'public' and tableowner = current_user) owned
    from pg_roles r where r.rolname = current_user`;
  check(!me.b && !me.s && me.owned === 0, `rol ${me.u}: sin BYPASSRLS, sin superusuario, dueño de 0 tablas`);
  if (me.b || me.s) throw new Error("la prueba no vale con un rol que se salta la seguridad por filas");

  const none: RlsContext = { role: "athlete", accountId: null, athleteId: null };
  for (const t of TABLES) {
    const [r] = await withRls(none, (tx) => tx`select count(*)::int n from ${tx(t)}`);
    check(r.n === 0, `sin identidad: ${t} da 0 filas (${r.n})`);
  }

  const admin: RlsContext = { role: "admin", accountId: null, athleteId: null };
  const athletes = await withRls(admin, (tx) => tx<Athlete[]>`select id, account_id from athletes order by id`);
  check(athletes.length >= 2, `hay al menos 2 deportistas para cruzar (${athletes.length})`);
  const total: Record<string, Record<string, number>> = {};
  for (const b of athletes) {
    total[b.id] = {};
    for (const t of TABLES) total[b.id][t] = await countFor(t, b.id, admin);
  }

  for (const a of athletes) {
    const ctx: RlsContext = { role: "athlete", accountId: a.account_id, athleteId: a.id };
    for (const t of TABLES) {
      const own = await countFor(t, a.id, ctx);
      check(own === total[a.id][t], `deportista ${a.id.slice(0, 8)} ve sus ${t} (${own}/${total[a.id][t]})`);
      for (const b of athletes) {
        if (b.id === a.id) continue;
        const n = await countFor(t, b.id, ctx);
        check(n === 0, `deportista ${a.id.slice(0, 8)} → ${t} de ${b.id.slice(0, 8)} (B tiene ${total[b.id][t]}): ve ${n}`);
      }
    }
  }

  const links = await withRls(admin, (tx) => tx<{ n: string; a: string }[]>`
    select nutritionist_account_id n, athlete_id a from nutritionist_athletes`);
  const nutris = await withRls(admin, (tx) => tx<{ id: string }[]>`select id from accounts where role = 'nutritionist'`);
  check(nutris.length > 0, `hay nutricionista (${nutris.length})`);
  for (const nu of nutris) {
    const mine = new Set(links.filter((l) => l.n === nu.id).map((l) => l.a));
    const ctx: RlsContext = { role: "nutritionist", accountId: nu.id, athleteId: null };
    const seen = await withRls(ctx, (tx) => tx<{ id: string }[]>`select id from athletes`);
    const same = seen.length === mine.size && seen.every((s) => mine.has(s.id));
    check(same, `nutricionista ${nu.id.slice(0, 8)} ve solo a sus deportistas (${seen.length} vistos, ${mine.size} asignados)`);
    for (const b of athletes) {
      const n = await countFor("meal_items", b.id, ctx);
      const want = mine.has(b.id) ? total[b.id].meal_items : 0;
      check(n === want, `nutricionista ${nu.id.slice(0, 8)} → meal_items de ${b.id.slice(0, 8)}: ${n} (espera ${want})`);
      const d = await countFor("diaries", b.id, ctx);
      check(d === 0, `nutricionista ${nu.id.slice(0, 8)} → diaries de ${b.id.slice(0, 8)}: ${d} (espera 0)`);
    }
  }

  await sql().end();
  console.log(fails.length ? `\n${fails.length} FALLOS` : "\nAISLAMIENTO OK");
  process.exit(fails.length ? 1 : 0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
