// PRO-18 fase 1: recorrido de la app con el rol online_app (sin BYPASSRLS) en una rama de prueba.
// Entra con las 6 cuentas por el login de verdad (NextAuth) y pasa por pÃ¡ginas y API de cada papel,
// con escrituras incluidas (la rama es una copia: lo escrito ahÃ­ no llega a producciÃ³n).
// Un 500 o un error de permisos en el log del servidor es lo que se busca.
// Uso: con `npm run dev:prueba` levantado y PRUEBA_PASSWORD en .env.prueba.local (contraseÃ±a puesta
// SOLO en la rama):  tsx scripts/dev-prueba.ts node node_modules/tsx/dist/cli.mjs scripts/rls-recorrido.ts
import { sql } from "@/lib/db";
import { withRls } from "@/lib/rls";

// RECORRIDO_URL: otra base (una preview de Vercel); VERCEL_SHARE: el token _vercel_share de esa preview.
const BASE = process.env.RECORRIDO_URL ?? process.env.AUTH_URL ?? "http://localhost:3010";
const SHARE = process.env.VERCEL_SHARE ?? "";
const PASSWORD = process.env.PRUEBA_PASSWORD ?? "";
const today = new Date().toISOString().slice(0, 10);
const fails: string[] = [];

class Client {
  jar = new Map<string, string>();
  constructor(public who: string) {}
  private cookie() {
    return [...this.jar].map(([k, v]) => `${k}=${v}`).join("; ");
  }
  async req(method: string, path: string, body?: unknown, form?: URLSearchParams) {
    const res = await fetch(BASE + path, {
      method,
      redirect: "manual",
      headers: {
        cookie: this.cookie(),
        ...(body ? { "content-type": "application/json" } : {}),
        ...(form ? { "content-type": "application/x-www-form-urlencoded" } : {})
      },
      body: body ? JSON.stringify(body) : form
    });
    for (const c of res.headers.getSetCookie()) {
      const [kv] = c.split(";");
      const i = kv.indexOf("=");
      this.jar.set(kv.slice(0, i), kv.slice(i + 1));
    }
    return { status: res.status, text: await res.text(), location: res.headers.get("location") };
  }
  async login(email: string) {
    if (SHARE) await this.req("GET", `/?_vercel_share=${SHARE}`);
    const { text } = await this.req("GET", "/api/auth/csrf");
    const { csrfToken } = JSON.parse(text);
    await this.req("POST", "/api/auth/callback/credentials", undefined,
      new URLSearchParams({ csrfToken, email, password: PASSWORD, callbackUrl: BASE + "/" }));
    const s = await this.req("GET", "/api/auth/session");
    return JSON.parse(s.text || "null")?.user?.email?.toLowerCase() === email.toLowerCase();
  }
}

/** expect: cÃ³digos vÃ¡lidos. Un 500 siempre falla. */
async function step(c: Client, method: string, path: string, expect: number[], body?: unknown) {
  const r = await c.req(method, path, body);
  // En dev, notFound() de una pÃ¡gina que ya empezÃ³ a pintar sale como 200 con la marca de 404 de Next.
  const status = r.status === 200 && r.text.includes("NEXT_HTTP_ERROR_FALLBACK;404") ? 404 : r.status;
  const ok = expect.includes(status) && !/row-level security|permission denied/i.test(r.text);
  console.log(`${ok ? "ok  " : "FALLA"} ${c.who.padEnd(14)} ${method.padEnd(6)} ${path} â†’ ${r.status}`);
  if (!ok) fails.push(`${c.who} ${method} ${path} â†’ ${r.status} ${r.text.slice(0, 200)}`);
  return r;
}

async function main() {
  if (!PASSWORD) throw new Error("falta PRUEBA_PASSWORD");
  const admin = { role: "admin" as const, accountId: null, athleteId: null };
  const accounts = await withRls(admin, (tx) => tx<{ id: string; email: string; role: string; athlete: string | null }[]>`
    select a.id, a.email, a.role::text role, at.id athlete from accounts a left join athletes at on at.account_id = a.id order by a.role, a.email`);
  const links = await withRls(admin, (tx) => tx<{ n: string; a: string }[]>`select nutritionist_account_id n, athlete_id a from nutritionist_athletes`);
  await sql().end();
  const athletes = accounts.filter((a) => a.athlete).map((a) => a.athlete!);
  const PAGE = [200];
  const HIDDEN = [404, 307, 302];

  for (const acc of accounts) {
    const c = new Client(`${acc.role}:${acc.email}`.slice(0, 14));
    if (!(await c.login(acc.email))) {
      fails.push(`${acc.email}: no entra`);
      console.log(`FALLA ${acc.email}: login`);
      continue;
    }
    console.log(`ok   ${c.who.padEnd(14)} login`);
    await step(c, "GET", "/api/me", acc.role === "nutritionist" ? [404] : [200, 404]);

    if (acc.role === "athlete") {
      const A = acc.athlete!;
      const others = athletes.filter((x) => x !== A);
      await step(c, "GET", "/", [200, 307]);
      await step(c, "GET", `/a/${A}`, PAGE);
      await step(c, "GET", "/ajustes", PAGE);
      await step(c, "GET", `/api/diaries?athleteId=${A}&date=${today}`, [200, 404]);
      await step(c, "POST", "/api/diaries", [200, 201], { athleteId: A, date: today, sleepHours: 7, freeNote: "prueba PRO-18 en rama" });
      await step(c, "GET", `/api/runs?athleteId=${A}`, [200]);
      const run = await step(c, "POST", "/api/runs", [200, 201], { athleteId: A, date: today, distanceKm: 5, durationS: 1500, rpe: 5 });
      const runId = JSON.parse(run.text || "{}")?.run?.id ?? JSON.parse(run.text || "{}")?.id;
      if (runId) await step(c, "DELETE", `/api/runs/${runId}`, [200, 204]);
      await step(c, "GET", `/api/meals?athleteId=${A}&from=${today}&to=${today}`, [200]);
      await step(c, "GET", `/api/athletes/${A}/profile`, [200]);
      await step(c, "PATCH", `/api/athletes/${A}/profile`, [200], { hrMax: 190 });
      await step(c, "GET", `/api/athletes/${A}/photo`, [200, 204, 404]);
      await step(c, "POST", "/api/me/password", [200, 204], { currentPassword: PASSWORD, newPassword: PASSWORD });
      for (const B of others) {
        await step(c, "GET", `/a/${B}`, HIDDEN);
        await step(c, "GET", `/api/diaries?athleteId=${B}&date=${today}`, [404]);
        await step(c, "GET", `/api/runs?athleteId=${B}`, [404]);
        await step(c, "GET", `/api/meals?athleteId=${B}&from=${today}&to=${today}`, [404]);
      }
      await step(c, "GET", "/panel", HIDDEN);
      await step(c, "GET", "/nutricion", HIDDEN);
    }

    if (acc.role === "admin") {
      await step(c, "GET", "/panel", PAGE);
      await step(c, "GET", "/panel/ajustes", PAGE);
      await step(c, "GET", "/api/admin/accounts", [200]);
      await step(c, "GET", "/api/athletes", [200]);
      await step(c, "GET", "/api/admin/nutritionists", [200]);
      for (const A of athletes) {
        await step(c, "GET", `/a/${A}`, PAGE);
        await step(c, "GET", `/api/diaries?athleteId=${A}&date=${today}`, [200, 404]);
        await step(c, "GET", `/api/athletes/${A}/profile`, [200]);
      }
      for (const n of accounts.filter((a) => a.role === "nutritionist")) {
        const mine = links.filter((l) => l.n === n.id).map((l) => l.a);
        await step(c, "PUT", `/api/admin/nutritionists/${n.id}/athletes`, [200, 204], { athleteIds: mine });
      }
      const email = `pro18-${Date.now()}@prueba.optimo.test`;
      await step(c, "POST", "/api/athletes", [200, 201], { name: "Prueba PRO-18", sport: "other", email, password: PASSWORD });
    }

    if (acc.role === "nutritionist") {
      const mine = links.filter((l) => l.n === acc.id).map((l) => l.a);
      const others = athletes.filter((x) => !mine.includes(x));
      await step(c, "GET", "/nutricion", PAGE);
      await step(c, "GET", "/nutricion/alimentos", PAGE);
      await step(c, "GET", "/api/nutrition/athletes", [200]);
      await step(c, "GET", "/api/nutrition/foods", [200]);
      await step(c, "GET", "/api/nutrition/templates", [200]);
      await step(c, "GET", "/api/nutrition/templates/dishes", [200]);
      await step(c, "GET", "/api/nutrition/templates/swaps", [200]);
      for (const A of mine) {
        for (const sub of ["", "/compra", "/informes", "/perfil", "/plantillas", "/seguimiento"]) {
          await step(c, "GET", `/nutricion/${A}${sub}`, PAGE);
        }
        await step(c, "GET", `/api/meals?athleteId=${A}&from=${today}&to=${today}`, [200]);
        await step(c, "PUT", "/api/meals", [200, 201], { athleteId: A, date: today, slot: "breakfast", title: "Prueba PRO-18 en rama" });
        await step(c, "GET", `/api/nutrition/tracking/measurements?athleteId=${A}`, [200]);
        await step(c, "POST", "/api/nutrition/tracking/measurements", [200, 201], {
          athleteId: A, date: today, weightKg: null, bodyFatPct: null, skinfoldSumMm: null, waistCm: null, notes: "prueba PRO-18 en rama" });
        await step(c, "GET", `/api/athletes/${A}/profile`, [200]);
        await step(c, "GET", `/api/diaries?athleteId=${A}&date=${today}`, [404]);
      }
      for (const B of others) {
        await step(c, "GET", `/nutricion/${B}`, HIDDEN);
        await step(c, "GET", `/api/meals?athleteId=${B}&from=${today}&to=${today}`, [404]);
      }
      await step(c, "GET", "/panel", HIDDEN);
    }
  }

  console.log(fails.length ? `\n${fails.length} FALLOS\n${fails.join("\n")}` : "\nRECORRIDO OK");
  process.exit(fails.length ? 1 : 0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
