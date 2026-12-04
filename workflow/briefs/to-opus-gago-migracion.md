# Brief: paso 1 del plan de Francisco Gago — migración

Rol: fuerte, con thinking. Trabaja en este directorio, en `dev`, sin commit. No arranques otro servidor en el puerto de Adrián (3000/3001); en este paso no hace falta servidor. No escribas en la BD de prod salvo en el sub-paso (i) del plan, después del backup.

## Tarea

Haz el **paso 1** de `workflow/briefs/plan-gago-carreras-hrv.md` (sección «Pasos», punto 1), respetando la sección «Reglas de prueba» y «Archivos» del mismo plan. Lee el plan entero antes de empezar: allí están el SQL exacto (columnas, CHECKs, `runs`, policy, línea del trigger), el orden (a)→(j) y los comandos de `neonctl` (siempre con `--project-id noisy-meadow-03777185`).

Recordatorios que no se negocian:
- Guardia de host antes de cualquier escritura en una rama: si la URL contiene `ep-fancy-dust-b9isyd8c` (prod), abortar. Comprobar el endpoint con una consulta, no suponer.
- Prohibido `npm run db:reset-passwords` y cualquier `db/*.ts` que escriba datos.
- El backup (rama `backup-pre-gago-2026-12-03` sin compute + `pg_dump --data-only -t athletes -t diaries` a `.tmp-verify/`) va **antes** de tocar prod.
- No toques ningún archivo fuera de `db/schema.sql` y `db/rollback/2026-12-03-gago.sql` (el paso 2 corre a la vez en `lib/run-analysis.ts` y `scripts/verify-run-analysis.ts`).
- No cambies credenciales ni filas de `accounts`.

## Criterio de hecho

El del paso 1 del plan, entero. El `from` trae: id de la rama backup, ruta del dump, salida de `neonctl branches list` sin `test-gago-mig`, la tabla de conteos antes/después (Visus 282/1/116, Gago 0/0/0, Valle 0/1/0), el resultado de las pruebas RLS con `rls_probe` y del trigger, exit codes de rollback, re-migrate y los dos `db:migrate` en prod, y `npx tsc --noEmit` exit 0.

- Listón: banco:backend
- Gauntlet: G2
