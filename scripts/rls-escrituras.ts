// PRO-18 fase 1: escrituras que el recorrido HTTP no alcanza (acciones de servidor del deportista y
// lo que escriben el callback y la sincronización de Polar), con las funciones reales de la app,
// el rol online_app y la identidad del deportista. Cada caso va en su transacción y se deshace al final.
// Uso (rama de prueba): tsx scripts/dev-prueba.ts node node_modules/tsx/dist/cli.mjs scripts/rls-escrituras.ts
import { randomBytes } from "node:crypto";
import { sql, type Tx } from "@/lib/db";
import { withRls, type RlsContext } from "@/lib/rls";
import { saveIntegrationTokens, upsertIntegrationStatus, loadIntegrationTokens } from "@/lib/integrations/store";
import { applyDeviceDiaryPatch, upsertDeviceWorkouts } from "@/lib/integrations/sync-diary";
import { setMealCheckStatus, clearMealCheck } from "@/lib/nutrition/checks-queries";
import { setShoppingCheck } from "@/lib/nutrition/shopping-queries";

const ROLLBACK = new Error("rollback");
const fails: string[] = [];

async function tryCase(name: string, ctx: RlsContext, fn: (tx: Tx) => Promise<unknown>) {
  try {
    await withRls(ctx, async (tx) => {
      await fn(tx);
      throw ROLLBACK;
    });
  } catch (err) {
    if (err === ROLLBACK) return console.log(`ok   ${name}`);
    fails.push(`${name}: ${(err as Error).message}`);
    console.log(`FALLA ${name}: ${(err as Error).message}`);
  }
}

async function main() {
  const admin: RlsContext = { role: "admin", accountId: null, athleteId: null };
  const athletes = await withRls(admin, (tx) => tx<{ id: string; account_id: string }[]>`select id, account_id from athletes`);
  const cfg = { clientId: "x", clientSecret: "x", redirectUri: "x", encKey: randomBytes(32) };
  const today = new Date().toISOString().slice(0, 10);

  for (const a of athletes) {
    const me: RlsContext = { role: "athlete", accountId: a.account_id, athleteId: a.id };
    const tag = a.id.slice(0, 8);
    await tryCase(`${tag} callback Polar: estado + tokens`, me, async (tx) => {
      await upsertIntegrationStatus(tx, a.id, "polar", "connected", { lastError: null });
      await saveIntegrationTokens(tx, a.id, "polar", { accessToken: "t", refreshToken: "", tokenExpiresAt: null, externalUserId: "1" }, cfg);
      await upsertIntegrationStatus(tx, a.id, "polar", "error", { lastError: "x" });
      if (!(await loadIntegrationTokens(tx, a.id, "polar", cfg))) throw new Error("no relee sus tokens");
    });
    await tryCase(`${tag} sincronización: diario + entrenos del reloj`, me, async (tx) => {
      await applyDeviceDiaryPatch(tx, a.id, today, "polar", { sleepHours: 7, restingHr: 50 });
      await upsertDeviceWorkouts(tx, a.id, today, "polar", [
        { externalId: "pro18", sport: "RUNNING", durationSeconds: 60, calories: 10, avgHr: 120, payload: {} }
      ]);
    });
    await tryCase(`${tag} lista de la compra`, me, (tx) => setShoppingCheck(tx, a.id, today, "pro18", true));
    const [slot] = await withRls(admin, (tx) => tx<{ id: string }[]>`select id from meal_slots where athlete_id = ${a.id} limit 1`);
    if (slot) {
      await tryCase(`${tag} marcar plato hecho y quitarlo`, me, async (tx) => {
        if (!(await setMealCheckStatus(tx, slot.id, "done"))) throw new Error("no guardó la marca");
        await clearMealCheck(tx, slot.id);
      });
    }
    // Otro deportista no puede escribir tokens ni diario de A.
    const b = athletes.find((x) => x.id !== a.id);
    if (b) {
      const other: RlsContext = { role: "athlete", accountId: b.account_id, athleteId: b.id };
      try {
        await withRls(other, (tx) => upsertIntegrationStatus(tx, a.id, "polar", "connected", { lastError: null }));
        fails.push(`${b.id.slice(0, 8)} escribió la integración de ${tag}`);
        console.log(`FALLA ${b.id.slice(0, 8)} escribió la integración de ${tag}`);
      } catch {
        console.log(`ok   ${b.id.slice(0, 8)} no puede escribir la integración de ${tag}`);
      }
    }
  }
  await sql().end();
  console.log(fails.length ? `\n${fails.length} FALLOS` : "\nESCRITURAS OK");
  process.exit(fails.length ? 1 : 0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
