# Brief: mapa de músculos en la ficha

- Destino: fuerte
- Slug: fatiga-mapa
- Trabajo: app
- Objetivo (1 frase): hacer el **paso 4** de `workflow/briefs/plan-fatiga-import.md` (lee el plan entero antes: «Lo que hay en disco», «Decidido», «Formatos», «Reglas de prueba» y tu paso).
- Archivos que SÍ tocar: `lib/training/load-queries.ts`, `lib/training/body-paths.ts`, `app/a/[id]/muscle-map.tsx`, `app/a/[id]/page.tsx`, `app/a/[id]/home-client.tsx`, `app/styles/muscles.css`
- Archivos / zonas que NO tocar: `lib/training/fatigue.ts` y `lib/training/import/**` (hechos; si hay un fallo, dilo en Duda), `app/a/[id]/historial/**`, `app/api/**`, `app/ajustes/**`, `app/panel/**`, `app/styles/historial.css`, `db/schema.sql`; nutrición, auth, integraciones, calendario, `lib/plan.ts`, `.tmp-verify/`, `workflow/rd/`, `workflow/inbox/`, `.claude/`, `page-1440.png`.
- Otros workers trabajan a la vez en el mismo directorio: si `tsc` falla por un archivo que no es tuyo, anótalo y sigue; no lo arregles.
- Criterio de hecho: el del paso 4 del plan, punto por punto, con la salida real de cada comprobación en el `from`. Lo que no pase se dice; no se redondea.
- Listón: `workflow/context/design-system.md` | banco:app
- Gauntlet: G2
- Presupuesto: 1 trabajador, 2 rebriefs
- Si una nota, plan o memoria choca con lo que hay en disco o en el código, manda el disco: avisa en *Duda* y no sigas la nota.
- Notas permitidas (máx 3): `workflow/context/design-system.md` (obligatorio), `workflow/briefs/from-opus-fatiga-calculo.md`, `workflow/briefs/from-opus-fatiga-tablas.md`
- Trabaja en este directorio, en `dev`, **sin commit**. No arranques otro servidor en el puerto de Adrián (3000/3001). Tu servidor, en 3010 con `NEXT_DIST_DIR=.next-3010` contra la rama Neon de prueba; páralo al acabar. El `build`, con `NEXT_DIST_DIR=.next-b4`. Las **dos** URL de `.env.prueba.local` van siempre en el entorno (si falta una, esa iría a producción). Arranca siempre con `npm run dev:prueba` (nunca `next dev` a pelo) y entra con las cuentas de `db/seed-prueba.ts`. El paso 5 usa la misma BD a la vez: no borres tablas ni toques deportistas que no sean Lucía, Marco y Nora; para ver carga importada, mete filas tuyas en `workouts`/`workout_sets` de Lucía y quítalas al acabar. Enseña `skipped` al entrenador cuando sea > 0 («3 ejercicios sin músculos no cuentan»). Al acabar, si `git diff --quiet -- tsconfig.json next-env.d.ts` falla, `git checkout -- tsconfig.json next-env.d.ts` (los reescribe Next). Trazos del cuerpo: `C:/Users/SISTELIN/AppData/Local/Temp/claude/s/225691566126/scratchpad/body/bodyFront.ts` y `bodyBack.ts` (MIT, aviso de licencia en el archivo; redondea coordenadas para que pese poco). No escribas en la BD de prod (`ep-fancy-dust-b9isyd8c`, la de `.env.local`). No despliegues nada. No uses datos reales de clientes.
- Código sin jerga en pantalla: los textos los lee un deportista, en español y cortos.
