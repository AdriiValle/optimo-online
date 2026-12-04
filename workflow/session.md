# Session
Escrito: 2026-12-04 10:30
- Objetivo: Francisco Gago (running) con cuenta propia, perfil físico editable, Calendario/Nutrición vacíos y limpios, registro de carreras y recuperación (HRV, sueño, molestias) y Análisis semanal/mensual con carga aguda/crónica para Adrián.
- Rama: `dev` → `main` (subido el 2026-12-04, d298086; Vercel Ready).
- Hecho: 2026-12-04 · plan `workflow/briefs/plan-gago-carreras-hrv.md`, 5 pasos con `from` revisados: migración en prod tras backup (rama Neon `backup-pre-gago-2026-12-03` = `br-small-cloud-b9f80tsv`), `lib/run-analysis.ts` (47 asserts), perfil del deportista + vacíos, pestaña Registro (carreras + recuperación, API `app/api/runs/**`), Análisis running encima del de siempre (87/87 cifras = librería). Visus idéntico en capturas. Prod: `runs` = 0.
- Hecho: 2026-12-03 · calendario de Ricardo Visus hasta mayo, subido a `main`.
- Abierto: cuenta de Francisco: usuario ya `franciscogago`; la contraseña la pone Adrián en Ajustes y le manda el WhatsApp de `workflow/inbox/whatsapp-francisco-gago.txt`. Detalles menores del paso 5: segmentado de 4 pestañas apretado a 375 px; el bloque «Diario» viejo de Análisis cuenta molestias solo por nota. Borrar la rama backup cuando esto esté en `main` y probado. Visus: jornadas 20-34 sin hora, sesiones de vacaciones por definir.
- Siguiente: que Adrián ponga la contraseña de Francisco y le mande el WhatsApp; con sus primeros datos, revisar Análisis en producción. Después, borrar la rama Neon de backup `br-small-cloud-b9f80tsv`.
- CURSOR: — · PRO-SEMANA: — · PRO-CERO: —
