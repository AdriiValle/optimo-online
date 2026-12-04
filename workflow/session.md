# Session
Escrito: 2026-12-04 00:30
- Objetivo: Francisco Gago (running) con cuenta propia, perfil físico editable, Calendario/Nutrición vacíos y limpios, registro de carreras y recuperación (HRV, sueño, molestias) y Análisis semanal/mensual con carga aguda/crónica para Adrián.
- Rama: `dev`, código **sin commit** (Ver antes de subir). Prod ya tiene el esquema nuevo (aditivo).
- Hecho: 2026-12-04 · plan `workflow/briefs/plan-gago-carreras-hrv.md`, 5 pasos con `from` revisados: migración en prod tras backup (rama Neon `backup-pre-gago-2026-12-03` = `br-small-cloud-b9f80tsv`), `lib/run-analysis.ts` (47 asserts), perfil del deportista + vacíos, pestaña Registro (carreras + recuperación, API `app/api/runs/**`), Análisis running encima del de siempre (87/87 cifras = librería). Visus idéntico en capturas. Prod: `runs` = 0.
- Hecho: 2026-12-03 · calendario de Ricardo Visus hasta mayo, subido a `main`.
- Abierto: cuenta de Francisco: la pone Adrián en `/panel/ajustes` (usuario `franciscogago`, hoy `paco@paco.com`, y contraseña); el clasificador bloqueó al master escribir credenciales en prod. Detalles menores del paso 5: segmentado de 4 pestañas apretado a 375 px; el bloque «Diario» viejo de Análisis cuenta molestias solo por nota. Borrar la rama backup cuando esto esté en `main` y probado. Visus: jornadas 20-34 sin hora, sesiones de vacaciones por definir.
- Siguiente: con el visto bueno de Adrián en localhost:3001 (ficha de Francisco: perfil, Registro, Análisis), commit en `dev` de todo el slice (incluye `app/api/runs/`, `lib/runs.ts`, `lib/run-analysis.ts`, `app/a/[id]/run-log.tsx`, `run-analysis.tsx`, `db/schema.sql`, `db/rollback/`, `scripts/verify-run-analysis.ts`) y, con su OK, merge a `main` en worktree temporal y Vercel Ready.
- CURSOR: — · PRO-SEMANA: — · PRO-CERO: —
