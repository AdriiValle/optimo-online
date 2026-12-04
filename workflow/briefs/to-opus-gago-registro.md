# Brief: paso 4 del plan de Francisco Gago — registro de carreras y recuperación

Rol: fuerte, con thinking. Trabaja en este directorio, en `dev`, sin commit. No arranques otro servidor en el puerto de Adrián (3000/3001); el tuyo va en 3010 con `NEXT_DIST_DIR=.next-3010`. No escribas en la BD de prod: todas las pruebas van contra la rama Neon `test-gago-ui` (la creó el paso 3; su id y cómo acuñar cookies están en `workflow/briefs/from-opus-gago-perfil.md`), con la guardia de host.

## Tarea

Haz el **paso 4** de `workflow/briefs/plan-gago-carreras-hrv.md`. Lee antes el plan entero (Decidido, Reglas de prueba, Archivos, paso 4) y los `from` de los pasos 1 y 3 (`from-opus-gago-migracion.md`, `from-opus-gago-perfil.md`): el esquema real de `runs` y de `diaries` está en `db/schema.sql` (bloque final) y los nombres de constraint en el `from` del paso 1.

Lo esencial:
- `lib/runs.ts` + `GET/POST /api/runs` y `PATCH/DELETE /api/runs/[id]`, zod con los rangos de la migración, RPE obligatorio y zonas «las 5 o ninguna» con suma ≤ duración + 60 s. La app tiene BYPASSRLS: cada ruta comprueba `canSeeAthlete` sobre el `athlete_id` **de la fila guardada** y responde 404.
- Diario: las 5 columnas nuevas (`hrv_score`, `ans_balance`, `sleep_rating`, `pain`, `pain_zone`) en la ruta, el tipo `Diary` y las 3 lecturas, sin romper la semántica de «campo tocado».
- Pestaña «Registro» para running (deportista y admin): «Recuperación del día» arriba, «Carreras» del día y de la semana debajo, sheet de alta/edición con ritmo calculado y rango en lpm de cada zona si hay FC máx; editar y borrar. Fútbol: «Diario» intacto.
- Look: `workflow/context/design-system.md` (lista agrupada, sheets, teclado numérico). Prohibido `db:reset-passwords` y tocar `accounts`.

## Criterio de hecho

El del paso 4 del plan, entero (códigos HTTP listados incluido el 404 de Visus sobre la carrera de Francisco en GET/PATCH/DELETE, 422 de zonas y de RPE, `created_by` = admin, semántica «tocado» del diario, capturas 375 y 1440 en `.tmp-verify/`, Visus idéntico, 0 errores de consola, `npx tsc --noEmit` y `npm run build` con `NEXT_DIST_DIR=.next-build` exit 0, `select count(*) from runs` = 0 en prod). No borres `test-gago-ui`: la usa el paso 5.

- Listón: `workflow/context/design-system.md`
- Gauntlet: G2
