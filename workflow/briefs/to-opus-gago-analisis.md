# Brief: paso 5 del plan de Francisco Gago — Análisis para Adrián

Rol: fuerte, con thinking. Trabaja en este directorio, en `dev`, sin commit. No arranques otro servidor en el puerto de Adrián (3000/3001); el tuyo va en 3010 con `NEXT_DIST_DIR=.next-3010`. No escribas en la BD de prod: el fixture va por SQL en la rama `test-gago-ui` (id y cookies en `workflow/briefs/from-opus-gago-perfil.md`), tras la guardia de host.

## Ronda 2: retomar, no empezar de cero

Un intento anterior de este mismo paso murió a mitad (exit 4, sin `from`). Dejó en disco, sin commit: `app/a/[id]/run-analysis.tsx` (≈580 líneas), cambios en `app/a/[id]/page.tsx` y `app/a/[id]/home-client.tsx` encima de los pasos 3 y 4, y en `.tmp-verify/gago-analisis/` un fixture (`fixture.sql`, `empty.sql`), `expected.ts/json`, `compare.mjs/json` y capturas. Puede que el fixture ya esté cargado en `test-gago-ui`. Revisa todo eso con ojo crítico (`git diff` de esos archivos), quédate con lo bueno, termina lo que falte y cierra el Criterio de hecho. El master ya restauró `tsconfig.json` y `next-env.d.ts` (los había reescrito `next dev` con distDir propio): haz copia antes de arrancar 3010 o `build` y restáuralos al acabar. Producción comprobada por el master: `runs` = 0. Escribe el `from` aunque te quedes corto, con lo hecho y lo que falta.

## Tarea

Haz el **paso 5** de `workflow/briefs/plan-gago-carreras-hrv.md`. Lee antes el plan entero y los `from` de los pasos 2, 3 y 4 (`from-opus-gago-calculo.md`, `from-opus-gago-perfil.md`, `from-opus-gago-registro.md`).

Lo esencial:
- `app/a/[id]/run-analysis.tsx`, montado **encima** del `Analisis` actual en la pestaña Análisis, solo admin y solo running. `app/a/[id]/analisis.tsx` no se toca; Visus (fútbol) idéntico.
- Todo el cálculo sale de `lib/run-analysis.ts` (`athleteStatus`, `weeklySummaries`, `monthlySummaries`): nada de fórmulas nuevas en la UI. Pasa filas tal cual (los `numeric` pueden llegar como texto; null no es 0).
- Tarjeta de estado con `label`, `reasons` y `caveats`; conmutador Semanal / Mensual; por periodo km, nº carreras, tiempo, barra apilada Z1–Z5 (km y tiempo, «estimado» marcado), sRPE, TRIMP, aguda/crónica/ACWR con su tramo y «crónica incompleta», HRV 7 d vs línea base, nota HRV, balance S/P, sueño, días con molestias; tendencia 12 semanas / 6 meses.
- `page.tsx` carga carreras y diarios de los últimos 210 días solo para admin + running.
- Si dibujas gráficas, sigue la skill `dataviz` y `workflow/context/design-system.md`.
- Al terminar, borra la rama `test-gago-ui`. Prohibido `db:reset-passwords` y tocar `accounts`.

## Criterio de hecho

El del paso 5 del plan, entero: fixture de ≥ 5 semanas en `test-gago-ui`; las cifras de pantalla coinciden con `lib/run-analysis.ts` para 2 semanas y 1 mes (tabla en el `from`); con 0 datos, «Sin datos» y vacío limpio; Visus idéntico (captura 1440 antes/después); capturas 375 y 1440 en `.tmp-verify/`; 0 errores de consola; `npx tsc --noEmit`, `npx tsx scripts/verify-run-analysis.ts` y `npm run build` (`NEXT_DIST_DIR=.next-build`) exit 0; `test-gago-ui` ya no sale en `neonctl branches list --project-id noisy-meadow-03777185`; `select count(*) from runs` = 0 en prod.

- Listón: banco:informe + `workflow/context/design-system.md`
- Gauntlet: G2
