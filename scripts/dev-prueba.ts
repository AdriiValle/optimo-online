// Ejecuta un comando contra la rama Neon de prueba (prueba-entrenos) y nunca contra producción.
// Carga TODO .env.prueba.local en el entorno, pisando lo que hubiera: así db/env.ts y Next, que
// rellenan con .env.local (producción) solo lo que falta, no tienen nada que rellenar.
// Uso: tsx scripts/dev-prueba.ts <cmd> [args...]   ({DATABASE_URL_UNPOOLED} en args se sustituye)
import { spawn } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

const PROD_HOST = "ep-fancy-dust-b9isyd8c";
const FILE = ".env.prueba.local";

function fail(msg: string): never {
  console.error(`dev-prueba: ${msg}. No arranco.`);
  process.exit(1);
}

const path = resolve(process.cwd(), FILE);
if (!existsSync(path)) fail(`falta ${FILE}`);

const vars: Record<string, string> = {};
for (const line of readFileSync(path, "utf8").split(/\r?\n/)) {
  const t = line.trim();
  if (!t || t.startsWith("#")) continue;
  const i = t.indexOf("=");
  if (i > 0) vars[t.slice(0, i)] = t.slice(i + 1);
}

const endpoints = new Set<string>();
for (const name of ["DATABASE_URL", "DATABASE_URL_UNPOOLED"]) {
  const v = vars[name];
  if (!v) fail(`${name} no está en ${FILE}`);
  if (v.includes(PROD_HOST)) fail(`${name} apunta a producción (${PROD_HOST})`);
  let host: string;
  try {
    host = new URL(v).hostname;
  } catch {
    fail(`${name} no es una URL`);
  }
  endpoints.add(host.split(".")[0].replace(/-pooler$/, ""));
}
if (endpoints.size !== 1) fail("DATABASE_URL y DATABASE_URL_UNPOOLED son de ramas distintas");

const env: NodeJS.ProcessEnv = { ...process.env, ...vars };
env.NEXT_DIST_DIR ??= ".next-3010";

const [cmd, ...rest] = process.argv.slice(2);
if (!cmd) fail("falta el comando");
const args = rest.map((a) => a.replaceAll("{DATABASE_URL_UNPOOLED}", vars.DATABASE_URL_UNPOOLED));

console.error(`dev-prueba: BD de prueba ${[...endpoints][0]} (no es producción)`);
const child = spawn(cmd === "node" ? process.execPath : cmd, args, { stdio: "inherit", env });
child.on("exit", (code, signal) => process.exit(code ?? (signal ? 1 : 0)));
child.on("error", (err) => fail(err.message));
for (const sig of ["SIGINT", "SIGTERM"] as const) process.on(sig, () => child.kill(sig));
