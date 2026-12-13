# From: fatiga-tablas (paso 3 de plan-fatiga-import)

- **Hecho:** sí. Pasan todas las comprobaciones del Criterio de hecho; la salida real está abajo.
- Sin commit, como pide el brief. Todo está en `dev`.

## Qué cambió (rutas)

- **`db/schema.sql`**, bloque nuevo al final («Entrenos importados de Strong y Hevy (12-dic-2026)»):
  - **`workouts`:**
    - `athlete_id`, `source` (`strong`|`hevy`) y `title` (≤ 200, por defecto '').
    - `started_at timestamp` sin zona, con `CHECK (started_at = date_trunc('minute', started_at))` y rango 1990–2100.
    - `duration_s` (0–7 días), `note` (≤ 2000), `import_id uuid NOT NULL`, `created_by` y `created_at`.
    - `UNIQUE (athlete_id, started_at)` y `UNIQUE (id, athlete_id)`; el segundo es el destino de la FK de las series.
    - Índice `workouts_import_idx (import_id)`.
  - **`workout_sets`:**
    - `workout_id`, `athlete_id`, `position` (0–100000) y `exercise_name` (1–200).
    - `exercise_id text` nulo posible (1–100) y `set_type` (`normal|warmup|dropset|failure`).
    - Medidas: `weight_kg` (−500…2000; los asistidos pueden venir negativos), `reps` (0–1000), `rpe numeric(3,1)` (1–10), `distance_m` (0–1 000 000) y `duration_s` (0–86400).
    - **FK compuesta** `(workout_id, athlete_id) → workouts(id, athlete_id) ON DELETE CASCADE`: una serie no puede colgar del entreno de otro deportista.
    - Índice `workout_sets_workout_idx (workout_id)`.
  - **RLS** en las dos tablas, igual que en `runs`: ENABLE + FORCE, y `DROP POLICY IF EXISTS` + política `*_all` con `app_is_admin() OR athlete_id = app_athlete_id()` en USING y en WITH CHECK.
- **`db/rollback/2026-12-12-entrenos.sql`:** `DROP TABLE IF EXISTS workout_sets` y luego `workouts`, en una transacción.
- **`db/seed-prueba.ts`:** 1 admin y 3 deportistas inventados.
  - Lucía Prueba (fuerza, `other`), Marco Prueba (fútbol) y Nora Prueba (running).
  - Tienen plan y diarios de los días −9…0 relativos a hoy, más 1 o 2 días futuros para el caso «futuro no suma».
  - Marco tiene partido con RPE (−6) y sin diario (−1). Nora tiene 5 carreras; una es de 50 min a RPE 4. Lucía no tiene diario hoy (hoy sin registro).
  - Es repetible: rehace plan, diarios y carreras de esas cuentas y no toca `workouts`.
  - Se niega a sembrar si falta una de las dos URL, si alguna apunta al host de producción o si `neon.endpoint_id` no coincide con la URL.
  - Cuentas: `admin@prueba.optimo.test` y `fuerza|futbol|running@prueba.optimo.test`. Las contraseñas están solo en `.env.prueba.local`.
- **`scripts/dev-prueba.ts`:** envoltorio que carga **todo** `.env.prueba.local` encima del entorno.
  - Se niega a arrancar si falta `DATABASE_URL` o `DATABASE_URL_UNPOOLED`, si alguna contiene `ep-fancy-dust-b9isyd8c` o si las dos son de endpoints distintos.
  - Pone `NEXT_DIST_DIR=.next-3010` si no viene ya en el entorno.
  - Antes de lanzar el comando imprime el endpoint de prueba.
- **`package.json`:** scripts `dev:prueba` (next dev en 3010), `db:migrate:prueba`, `db:seed:prueba` y `db:rollback:prueba` (psql). Todos pasan por `scripts/dev-prueba.ts`.
- **`app/globals.css`:** imports de `muscles.css` e `historial.css`, delante de `a11y.css`.
- **`app/styles/muscles.css`** y **`app/styles/historial.css`:** vacíos, con un comentario.
- **`.env.prueba.local`** (ignorado, `!!` en `git status --ignored`):
  - `DATABASE_URL` (pooler) y `DATABASE_URL_UNPOOLED` de la rama de prueba.
  - `AUTH_URL=http://localhost:3010` y un `AUTH_SECRET` propio.
  - `PRUEBA_ADMIN_PASSWORD` y `PRUEBA_ATHLETE_PASSWORD`.
- **Neon:**
  - Rama `prueba-entrenos` = `br-wild-bird-b9bjfdbo`, endpoint `ep-nameless-cloud-b9j9qwrj`.
  - Creada con `--schema-only` (`init_source: parent-schema`) desde `main`, con caducidad `2027-01-02T12:00:00Z` (21 días).
  - **Queda viva** con el seed cargado. Tiene además el rol `rls_probe` (NOLOGIN NOBYPASSRLS) de la prueba de RLS.

## Comprobaciones (salida real)

- **Guardia antes de cada escritura:**
  - Cada comando imprime `dev-prueba: BD de prueba ep-nameless-cloud-b9j9qwrj (no es producción)`.
  - El seed comprueba además `neon.endpoint_id`.
  - El test SQL arranca con `endpoint ep-nameless-cloud-b9j9qwrj` y `guardia ok`.
- **Migrar ×2:** `migrate ok` + `migrate 1 exit=0`, y `migrate ok` + `migrate 2 exit=0`.
- **Seed ×2:** `seed-prueba ok · ep-nameless-cloud-b9j9qwrj · 1 admin y 3 deportistas · hoy 2026-12-12`, exit 0 las dos veces.
- **RLS con `rls_probe`** (`rolbypassrls = f`; las dos tablas tienen `relrowsecurity` y `relforcerowsecurity` = t). Dentro de una transacción con ROLLBACK:
  - `PASA A lee solo lo suyo: 1 entreno, 0 de B, 0 series de B`
  - `PASA insert entreno de B: new row violates row-level security policy for table "workouts"`
  - `PASA insert serie de B: new row violates row-level security policy for table "workout_sets"`
  - `PASA serie propia en entreno de B: … violates foreign key constraint "workout_sets_workout_fk"`
  - `PASA mover entreno a B: new row violates row-level security policy for table "workouts"`
  - `PASA update/delete sobre lo de B: 0 filas`
  - `PASA A inserta lo suyo`
  - `PASA admin ve los 3 entrenos`
  - `PASA sin rol ve 0`
- **CHECKs:** `PASA 22 casos malos rechazados de 22`. Los casos:
  - `started_at` `18:51:52` y `18:51:00.5`, `source` `fitnotes`, fecha 1980, `started_at` NULL e `import_id` NULL.
  - `title` 201, `note` 2001, duración −1 y 604801.
  - Posición −1, nombre vacío y de 201, `exercise_id` vacío, `set_type` `rest`, RPE 0,5 y 11, reps −1, kg 2001, metros −1 y segundos 86401.
  - Serie con el `athlete_id` de otro en el entreno de A.
  - Bordes válidos aceptados: `PASA bordes válidos aceptados`.
- **UNIQUE:**
  - `PASA UNIQUE mismo minuto: duplicate key value violates unique constraint "workouts_athlete_started_key"`
  - `PASA ON CONFLICT (athlete_id, started_at) DO NOTHING: 0 filas`
- **Cascada:** `PASA borrar entreno borra sus series (0 quedan)`. Tras el ROLLBACK, `workouts` = 0 y `workout_sets` = 0.
- **Rollback y volver a migrar:**
  - `npm run db:rollback:prueba` da `DROP TABLE` ×2, `COMMIT` y `rollback exit=0`. Después, `ep-nameless-cloud-b9j9qwrj|t|t`: las dos tablas `to_regclass` nulas.
  - Re-migrar: `migrate ok` y `re-migrate exit=0`. El test entero vuelve a pasar: 14 líneas PASA, exit 0.
- **Producción sin cambios** (transacción `READ ONLY`, solo SELECT): `{"ep":"ep-fancy-dust-b9isyd8c","ro":"on","w":null,"s":null,"prueba_accounts":"0"}`.
- **`npm run dev:prueba`:**
  - `/login` da `login=200 tras 3 intentos`; el log muestra el endpoint de prueba y `Local: http://localhost:3010`.
  - Además, un login real como `futbol@prueba.optimo.test` da `callback=302 -> http://localhost:3010/`. `/api/me` devuelve `"name":"Marco Prueba"`: esa cuenta solo existe en la rama de prueba (en prod hay 0).
  - Servidor parado (solo mi árbol de procesos) y 3010 libre. No toqué 3000.
- **Sin `DATABASE_URL_UNPOOLED` en `.env.prueba.local`:** `dev-prueba: DATABASE_URL_UNPOOLED no está en .env.prueba.local. No arranco.` y `exit=1`.
- **Con el host de prod en `DATABASE_URL`:** `dev-prueba: DATABASE_URL apunta a producción (ep-fancy-dust-b9isyd8c). No arranco.` y `exit=1`. Después, el archivo quedó restaurado byte a byte (mismo sha256).
- **Contraseñas solo en `.env.prueba.local`:** `PRUEBA_ADMIN_PASSWORD`, `PRUEBA_ATHLETE_PASSWORD` y `AUTH_SECRET` aparecen fuera de `.env.prueba.local` en `0 archivos` cada una (búsqueda en el repo sin `node_modules`, `.git` ni `.next*`).
- **`npx tsc --noEmit`:** exit 0.
- **`git diff --quiet -- tsconfig.json next-env.d.ts`:** exit 0. `next dev` con `.next-3010` los había reescrito y los dejé como estaban con `git checkout --`; antes de mi arranque estaban limpios.
- El test SQL está en el scratchpad (`…\scratchpad\prueba-tablas.sql`), no en el repo: no estaba entre los archivos permitidos.

## Rondas
- Intensidad: G2
- Árbitros: 1 · bloqueantes: 0 cerrados / 0 abiertos (PASA; `git status --porcelain` igual antes y después)
- Listón: ✔ idempotente (migrar ×2, seed ×2) · ✔ reversible (rollback + volver a migrar) · ✔ CHECKs sin huecos · ✔ RLS igual que `runs` probada sin bypass · ✔ integridad entreno↔deportista (FK compuesta) · ✔ nada contra prod · ✔ sin secretos en git
- Criterio de hecho: ✔ todo

## Duda
- **Next reescribe `tsconfig.json` y `next-env.d.ts` en cada `npm run dev:prueba`** (añade `.next-3010/types`). La regla de prueba ya lo cubre: dejarlos como estaban al acabar. Los pasos 4 y 5 lo van a ver igual.
- **Paso 5 en 3011:** `dev:prueba` lleva `--port 3010` fijo. Para 3011: `NEXT_DIST_DIR=.next-3011 npm run dev:prueba -- --port 3011`. El envoltorio respeta un `NEXT_DIST_DIR` que ya venga en el entorno, y gana el último `--port`.
- **Topes de texto:** el lector del paso 2 tiene que recortar o rechazar antes de insertar (título ≤ 200, nombre de ejercicio ≤ 200, nota ≤ 2000, RPE 1–10, kg −500…2000). Si no, un CHECK tumba la transacción entera de la importación.
- **Riesgos menores que vio el árbitro (no bloquean):**
  - `db:rollback:prueba` pasa la URL a `psql` como argumento: se ve en la lista de procesos local.
  - `POLAR_*` siguen saliendo de `.env.local`, pero la rama de prueba no tiene tokens.
  - Se admite una serie con todas las medidas nulas.
- El plan dice `.gitignore:4`, pero en disco la regla `.env*.local` está en `.gitignore:6`. El efecto es el mismo.

## Recomendación
- Pasos 4 y 5: arrancar siempre con `npm run dev:prueba` (o `npm run db:*:prueba`), nunca con `next dev` a pelo.
- Al acabar, `git checkout -- tsconfig.json next-env.d.ts` si `git diff --quiet` falla.
- Paso 2: recortar los textos a los topes de arriba.

## Bloquea a Adrián
- No.
