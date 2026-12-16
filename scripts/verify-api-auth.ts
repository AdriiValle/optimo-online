// PRO-21: el middleware en /api responde JSON (401 sin sesión, 404 si no es tuyo), nunca 307 ni 500.
// Solo lee: ninguna subida llega a escribir (todas deben acabar en 401/404 antes del update).
// Uso: con `npm run dev:prueba` levantado (http://localhost:3010):
//   tsx scripts/dev-prueba.ts node node_modules/tsx/dist/cli.mjs scripts/verify-api-auth.ts
const BASE = process.env.AUTH_URL ?? "http://localhost:3010";
const fails: string[] = [];
// PNG 1×1 válido: así la ruta pasa la validación del archivo y lo que decide es el permiso.
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64");

class Client {
  jar = new Map<string, string>();
  constructor(public who: string) {}
  async req(method: string, path: string, body?: BodyInit, type?: string) {
    const headers: Record<string, string> = { cookie: [...this.jar].map(([k, v]) => `${k}=${v}`).join("; ") };
    if (type) headers["content-type"] = type;
    const res = await fetch(BASE + path, { method, redirect: "manual", headers, body });
    for (const c of res.headers.getSetCookie()) {
      const [kv] = c.split(";");
      const i = kv.indexOf("=");
      this.jar.set(kv.slice(0, i), kv.slice(i + 1));
    }
    return { status: res.status, text: await res.text(), type: res.headers.get("content-type") ?? "", location: res.headers.get("location") ?? "" };
  }
  async login(email: string, password: string) {
    const { csrfToken } = JSON.parse((await this.req("GET", "/api/auth/csrf")).text);
    await this.req("POST", "/api/auth/callback/credentials",
      new URLSearchParams({ csrfToken, email, password, callbackUrl: BASE + "/" }), "application/x-www-form-urlencoded");
    const user = JSON.parse((await this.req("GET", "/api/auth/session")).text || "null")?.user;
    if (!user) throw new Error(`${email}: no entra`);
    return user as { athleteId: string | null };
  }
}

function photo() {
  const f = new FormData();
  f.set("photo", new Blob([PNG], { type: "image/png" }), "p.png");
  return f;
}

async function step(c: Client, label: string, method: string, path: string, expect: number, opts: { json?: boolean; body?: () => BodyInit; login?: boolean } = {}) {
  const r = await c.req(method, path, opts.body?.());
  // En dev, notFound() de una página que ya empezó a pintar sale como 200 con la marca de 404 de Next.
  const status = r.status === 200 && r.text.includes("NEXT_HTTP_ERROR_FALLBACK;404") ? 404 : r.status;
  const ok = status === expect
    && (!opts.json || r.type.includes("application/json"))
    && (!opts.login || r.location.includes("/login"));
  console.log(`${ok ? "ok   " : "FALLA"} ${c.who.padEnd(8)} ${label.padEnd(44)} ${method.padEnd(5)} ${path} → ${r.status}`);
  if (!ok) fails.push(`${c.who} ${label}: ${method} ${path} → ${r.status} ${r.type} ${r.text.slice(0, 120)}`);
}

async function main() {
  const adminPw = process.env.PRUEBA_ADMIN_PASSWORD, athletePw = process.env.PRUEBA_ATHLETE_PASSWORD;
  if (!adminPw || !athletePw) throw new Error("faltan PRUEBA_ADMIN_PASSWORD / PRUEBA_ATHLETE_PASSWORD");
  const ghost = crypto.randomUUID();

  const anon = new Client("anónimo");
  for (const p of ["/api/me", "/api/athletes", `/api/athletes/${ghost}/profile`, "/api/diaries", "/api/nutrition/foods", "/api/integrations/polar/connect"]) {
    await step(anon, "API sin sesión → 401 JSON", "GET", p, 401, { json: true });
  }
  await step(anon, "subir foto sin sesión → 401 JSON", "POST", `/api/athletes/${ghost}/photo`, 401, { json: true, body: photo });
  await step(anon, "página sin sesión → 307 al login", "GET", "/panel", 307, { login: true });
  await step(anon, "página sin sesión → 307 al login", "GET", `/a/${ghost}`, 307, { login: true });
  await step(anon, "público: login", "GET", "/login", 200);
  await step(anon, "público: NextAuth", "GET", "/api/auth/session", 200);
  await step(anon, "público: NextAuth", "GET", "/api/auth/providers", 200);
  await step(anon, "público: logo", "GET", "/logo-optimo.png", 200);

  const admin = new Client("admin");
  await admin.login("admin@prueba.optimo.test", adminPw);
  const list = JSON.parse((await admin.req("GET", "/api/athletes")).text);
  const athleteIds: string[] = (list.data ?? list.athletes ?? list).map((a: { id: string }) => a.id);

  const me = new Client("futbol");
  const { athleteId } = await me.login("futbol@prueba.optimo.test", athletePw);
  const other = athleteIds.find((id) => id !== athleteId);
  if (!athleteId || !other) throw new Error("no encuentro el deportista propio y otro");

  await step(me, "subir foto a otro deportista → 404 JSON", "POST", `/api/athletes/${other}/photo`, 404, { json: true, body: photo });
  await step(me, "subir foto a uno que no existe → 404 JSON", "POST", `/api/athletes/${ghost}/photo`, 404, { json: true, body: photo });
  await step(me, "subir foto con id que no es uuid → 404 JSON", "POST", "/api/athletes/xyz/photo", 404, { json: true, body: photo });
  await step(me, "ver foto de otro → 404 JSON", "GET", `/api/athletes/${other}/photo`, 404, { json: true });
  await step(me, "perfil de otro → 404 JSON", "GET", `/api/athletes/${other}/profile`, 404, { json: true });
  await step(me, "subir menú (solo nutricionista) → 404 JSON", "POST", "/api/nutrition/menu-import", 404, { json: true, body: photo });
  await step(me, "API de admin → 404 JSON", "GET", "/api/admin/accounts", 404, { json: true });
  await step(me, "página de otro → 404", "GET", `/a/${other}`, 404);
  await step(me, "su propia API sigue → 200", "GET", `/api/athletes/${athleteId}/profile`, 200, { json: true });

  await step(admin, "subir foto a uno que no existe → 404 JSON", "POST", `/api/athletes/${ghost}/photo`, 404, { json: true, body: photo });
  await step(admin, "subir foto con id que no es uuid → 404 JSON", "POST", "/api/athletes/xyz/photo", 404, { json: true, body: photo });
  await step(admin, "ver foto con id que no es uuid → 404 JSON", "GET", "/api/athletes/xyz/photo", 404, { json: true });
  // Cuerpos válidos: así decide el id. Con un id que no existe, los update no tocan ninguna fila.
  const bodies: [string, string, unknown][] = [
    ["PATCH", "", { name: "Prueba PRO-21" }],
    ["GET", "/profile", undefined],
    ["PATCH", "/profile", { hrMax: 190 }],
    ["PATCH", "/nutrition", { dietNotes: null, supplements: [] }]
  ];
  for (const [method, sub, body] of bodies) {
    for (const [what, id] of [["no es uuid", "xyz"], ["no existe", ghost]]) {
      await step(admin, `${sub || "ficha"}: id que ${what} → 404 JSON`, method, `/api/athletes/${id}${sub}`, 404,
        { json: true, body: body === undefined ? undefined : () => JSON.stringify(body) });
    }
  }

  console.log(fails.length ? `\n${fails.length} FALLOS\n${fails.join("\n")}` : "\nPRO-21 OK");
  process.exit(fails.length ? 1 : 0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
