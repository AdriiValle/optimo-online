# Brief: importar el historial y verlo en la ficha

- Destino: fuerte
- Slug: fatiga-importar
- Trabajo: app
- Objetivo (1 frase): hacer el **paso 5** de `workflow/briefs/plan-fatiga-import.md` (lee el plan entero antes: «Lo que hay en disco», «Decidido», «Formatos», «Reglas de prueba» y tu paso).
- Archivos que SÍ tocar: `lib/training/workouts.ts`, `app/api/athletes/[id]/workouts/**`, `app/a/[id]/historial/**`, `app/styles/historial.css`
- Archivos / zonas que NO tocar: `lib/training/import/**` y `lib/training/exercises.json` (hechos; si hay un fallo, dilo en Duda), `lib/training/load-queries.ts`, `app/a/[id]/page.tsx`, `app/a/[id]/home-client.tsx`, `app/styles/muscles.css`, `app/ajustes/**`, `app/panel/**`, `db/schema.sql`; nutrición, auth, integraciones, calendario, `lib/plan.ts`, `.tmp-verify/`, `workflow/rd/`, `workflow/inbox/`, `.claude/`, `page-1440.png`.
- Otros workers trabajan a la vez en el mismo directorio: si `tsc` falla por un archivo que no es tuyo, anótalo y sigue; no lo arregles.
- Criterio de hecho: el del paso 5 del plan, punto por punto, con la salida real de cada comprobación en el `from`. Lo que no pase se dice; no se redondea.
- Listón: `workflow/context/design-system.md` | banco:backend
- Gauntlet: G2
- Presupuesto: 1 trabajador, 2 rebriefs
- Si una nota, plan o memoria choca con lo que hay en disco o en el código, manda el disco: avisa en *Duda* y no sigas la nota.
- Notas permitidas (máx 3): `workflow/context/design-system.md` (obligatorio), `workflow/briefs/from-opus-fatiga-csv.md`, `workflow/briefs/from-opus-fatiga-tablas.md`
- Trabaja en este directorio, en `dev`, **sin commit**. No arranques otro servidor en el puerto de Adrián (3000/3001). Tu servidor, en 3011 con `NEXT_DIST_DIR=.next-3011` contra la rama Neon de prueba; páralo al acabar. El `build`, con `NEXT_DIST_DIR=.next-b5`. Arranca con `NEXT_DIST_DIR=.next-3011 npm run dev:prueba -- --port 3011` (nunca `next dev` a pelo); ojo, `AUTH_URL` de `.env.prueba.local` es la de 3010: no cambies ese archivo, sigue en 3011 aunque el login redirija. El paso 4 usa la misma BD a la vez: crea tus propios deportistas de prueba desde la API de admin y bórralos al acabar; no toques a Lucía, Marco ni Nora. Los CHECK de `workouts`/`workout_sets` (final de `db/schema.sql`) tumban la transacción entera: valida antes. Al acabar, si `git diff --quiet -- tsconfig.json next-env.d.ts` falla, `git checkout -- tsconfig.json next-env.d.ts` (los reescribe Next). Las **dos** URL de `.env.prueba.local` van siempre en el entorno (si falta una, esa iría a producción). No escribas en la BD de prod (`ep-fancy-dust-b9isyd8c`, la de `.env.local`). No despliegues nada. No uses datos reales de clientes.
- Código sin jerga en pantalla: los textos los lee un deportista, en español y cortos.
