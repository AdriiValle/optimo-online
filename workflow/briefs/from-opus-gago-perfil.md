# from-opus-gago-perfil (paso 3: perfil físico del deportista, FC máx/zonas, vacíos)

Hecho: sí

## Qué cambió (rama dev, sin commit: los commits los hace el maestro, como dicen el brief y el plan)

- `next.config.ts`: `distDir: process.env.NEXT_DIST_DIR ?? ".next"`.
- `.gitignore`: `/.next-*`.
- `lib/queries.ts`: tipo `AthleteHeartProfile` (`hrMax`, `hrZones`); `athleteProfile` lee `hr_max` y `hr_zones`; `updateAthleteProfile` escribe `hrMax` y `hrZones` si llegan; `athleteHome` devuelve `hasMeals` (si hay algún `meal_slot`).
- `app/api/athletes/[id]/profile/route.ts`:
  - El deportista propio entra vía `canSeeAthlete`. Si no es el suyo, 404.
  - Le dan 403 las claves de dieta y `hrZones` (se mira el JSON crudo antes de zod). Solo recibe `{ birthDate, heightCm, weightKg, hrMax, hrZones }`.
  - A la nutricionista le dan 403 `hrMax` y `hrZones`. El resto, igual que antes.
  - El admin edita además `hrMax` (120–230) y `hrZones` (4 enteros entre 40 y 100, estrictamente crecientes; si no, 422).
- `app/nutricion/[athleteId]/athlete-profile-form.tsx`:
  - Nuevas props `mode: "full" | "body"` (por defecto `"full"`) y `heart` (por defecto `false`).
  - Nueva sección «Frecuencia cardiaca» con FC máxima. Con `heart`, el admin ve también «Límite Z1–Z4» en %, el rango en lpm debajo y Z5 fija.
  - Errores en línea.
  - Nuevos exports: `bpmAt` y `zoneRange`.
  - El payload de Amanda no cambia.
- `app/a/[id]/home-client.tsx`:
  - `AdminProfileCard` pasa a ser `ProfileCard`, con una variante `self` para el deportista.
  - En running, la tarjeta muestra «FC máx» en lugar de «Nacimiento». Para el admin añade los chips «Zonas FC».
  - La hoja se titula «Tu perfil físico» o «Perfil del deportista».
  - Entreno sin ningún día planificado: «Aún no tienes entrenamientos asignados» (para el admin, «Sin entrenamientos asignados»).
- `app/a/[id]/nutrition-pane.tsx`: prop `hasMenu`. Si no hay ningún plato, ni suplementos ni indicaciones, el jugador ve una sola tarjeta «Aún no tienes menú», sin segmentado.
- `app/a/[id]/page.tsx`:
  - `selfProfile` solo se carga si es deportista de running.
  - `hasMeals` pasa a la home.
  - Los escudos se filtran a los rivales de sus planes, para que «Widzew» no viaje en el HTML de otros.
- `app/styles/admin.css`: `.adm-fis-chip--zone` y `.adm-fis-chip-key`, también en alto contraste.
- Pruebas, sin commit: `.tmp-verify/gago-perfil/` (`mint.mjs`, `api.mjs`, `ui.mjs`, `cap.mjs`, `report.json`, `api-ui.txt` y 22 capturas).

## Para los pasos 4 y 5

- **Rama Neon `test-gago-ui`**:
  - id `br-tiny-sky-b9tcrpy1`, endpoint `ep-wispy-cloud-b9v5qljk`, proyecto `noisy-meadow-03777185`.
  - Caduca el 2026-12-10T21:53:18Z. **No la borré.**
  - Cadena de conexión: `neonctl connection-string test-gago-ui --project-id noisy-meadow-03777185 [--pooled]`.
  - Antes de usarla, comprueba que la URL no contiene `ep-fancy-dust-b9isyd8c` y que `select current_setting('neon.endpoint_id', true)` devuelve `ep-wispy-cloud-b9v5qljk`.
  - Ojo: la URL lleva `&`. Para cargarla en bash, léela línea a línea y nunca con `source`, porque el `&` sin comillas lanza el resto en segundo plano.
- **Estado de los datos en la rama**:
  - Francisco Gago (`3cf38036-806c-4da4-ab97-43ff211eb218`, running): nacimiento 1990-05-14, 178 cm, 72 kg, FC máx 188, zonas por defecto `{60,70,80,90}`. No tiene ni plan ni `meal_slots`.
  - Visus (`9d27d850-…4181`): trío reescrito con sus mismos valores.
  - Nutricionista asignada: solo a Visus.
- **Cookies**: `node --env-file=.env.local .tmp-verify/gago-perfil/mint.mjs <salida.json>`, con `DATABASE_URL` de la rama ya exportada (la variable de entorno manda sobre `.env.local`).
  - Hace solo SELECT de `accounts`/`athletes`, con la misma receta que `workflow/load/k6/mint-tokens.mjs`: `encode` de `@auth/core/jwt` con salt `authjs.session-token`.
  - Saca las cookies de `francisco`, `visus`, `admin` y `nutritionist`, con una validez de 6 h. Se usan como `cookie: authjs.session-token=<cookie>`.
  - Guarda la salida en el scratchpad, nunca en el repo.
- **Servidor**: `NEXT_DIST_DIR=.next-3010 AUTH_URL=http://localhost:3010 DATABASE_URL=… DATABASE_URL_UNPOOLED=… npx next dev --port 3010`.
  - Con un distDir propio, `next dev` y `next build` **reescriben `tsconfig.json` y `next-env.d.ts`**. Haz copia antes y restáuralas al acabar; yo lo hice.

## Evidencia

- **API, 12/12 ✔** (`api-ui.txt`):
  - Francisco: PATCH trío + `hrMax` → 200 y releído igual. Con `allergies` → 403. Con `hrZones` → 403. Contra Visus, PATCH y GET → 404. Su GET no trae la clave `allergies`.
  - Admin: `[60,70,80,90]` → 200 y `[70,60,80,90]` → 422.
  - Nutricionista: trío → 200; `hrMax` → 403.
- **Guardado desde las hojas, 10/10 ✔**:
  - El deportista guarda peso y FC máx y la tarjeta se actualiza.
  - El admin guarda las zonas `[62,72,82,92]`; con zonas desordenadas ve el error en línea; después las restaura.
  - La nutricionista guarda su perfil de siempre sin `hrMax`/`hrZones` y no ve «Frecuencia cardiaca».
- **Home de Visus a 375**: antes (HEAD en un worktree temporal en :3011) y después (:3010) son **idénticas byte a byte**, sin tarjeta.
- **HTML de la home de Francisco**: 0 «Sin bloque asignado», 0 «Widzew», 0 «Ricardo».
- **Capturas a 375 y 1440** en `.tmp-verify/gago-perfil/`: Entreno, Nutrición, tarjeta y hoja de Francisco, y tarjeta y hoja del admin.
- **Consola**: 0 errores en todos los escenarios.
- **Compilación**: `npx tsc --noEmit` → exit 0; `NEXT_DIST_DIR=.next-build npm run build` → exit 0.
- **Prod**: sin escrituras. Todas las conexiones pasaron por la guarda de host. No ejecuté `db:reset-passwords`, no escribí en `accounts` y no lancé ningún seed.

## Rondas

- Intensidad: G2
- Árbitros: 1 · bloqueantes: 0 cerrados / 0 abiertos (PASA; `git status` igual antes y después)
- Listón: ✔ design-system (lista agrupada, `.day-empty`, tokens) · ✔ coherente con la tarjeta «Perfil físico» del admin
- Criterio de hecho: ✔ todo

## Duda

- **Incidente ya resuelto.** Al quitar el worktree temporal, `git worktree remove --force` atravesó el junction de `node_modules` y borró `node_modules/.bin`, `@auth/core` y `@next/env` del repo.
  - Lo restauré con `npm install`: `package.json` y `package-lock.json` sin cambios, `npm ls` limpio, 0 paquetes faltantes, y build y tsc en verde después.
  - El servidor de Adrián en :3001 pudo ver esos módulos ausentes durante unos 30 s. Si muestra algún error raro, basta con reiniciarlo.
- Decisiones menores:
  - En running, la tarjeta del admin muestra «FC máx» en lugar de «Nacimiento»; la edad ya sale del nacimiento.
  - El vacío de Nutrición solo aparece si además no hay suplementos ni indicaciones.
  - El GET de la nutricionista ahora devuelve también `hrMax`/`hrZones`, solo de lectura. Lo señaló el árbitro y no es bloqueante.
- La prueba de zonas desordenadas solo comprueba que se ve el error en línea, no que no salga ningún PATCH. El código valida antes del `fetch`.

## Recomendación

- Que el maestro haga el commit de estos 9 archivos.
- En los pasos 4 y 5, restaurar `tsconfig.json` y `next-env.d.ts` tras cada `next dev`/`build` con distDir propio.
- No usar junctions dentro de worktrees que luego se borran con git.

Bloquea a Adrián: no
