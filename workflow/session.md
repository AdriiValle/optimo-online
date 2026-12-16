# Session
Escrito: 2026-12-16
- Objetivo: ninguno abierto. Criterio de producto en `workflow/context/decisions.md` (2026-12-13).
- Rama: `dev` 7af6ad6 publicada en `main` (merge 540d708); después solo notas. `dev` no se sube: un push despliega en Vercel.
- Hecho: 2026-12-13 · publicado en app.optimosport.com con el OK de Adrián («me gusta, publícalo»): fuera Strong/Hevy y la carga calculada; monigote opcional en «Molestias» del diario (fútbol y fuerza; en running no), que escribe en el mismo texto (`diaries.diet_note`). Despliegue `optimo-online-dqvikllkq`, `/login` 200, sin errores en los logs. No mirado con sesión real.
- Hecho: 2026-12-08 · Visus: lunes 7 solo sauna, su rutina MD+2 al miércoles 9, en main (52c98ae).
- Hecho: 2026-12-04 · Gago (running): registro de carreras, recuperación y Análisis en producción; backup en la rama Neon `br-small-cloud-b9f80tsv`.
- Localhost de prueba: `npm run dev:prueba` → http://localhost:3010, `futbol@` y `admin@prueba.optimo.test`, claves en `.env.prueba.local`. La base de prueba caduca el 2027-01-02.
- Hecho: 2026-12-13 · publicado con el OK de Adrián (despliegue `optimo-online-62yuwtxso`): `app/a/[id]/home-client.tsx`, el diario pisaba datos en dos casos: (1) sin plan ni diario hoy, abría otro día como vacío; (2) guardar hoy, mirar otro día y volver: reaparecía lo de antes de guardar, y al guardar otra vez se perdía lo nuevo. Ahora lo que trae la página solo vale al abrirla; después siempre se pide a la base. Reproducido antes y comprobado después con `futbol@` y `running@`; fichas a 375 y 1440 sin errores; `tsc` ok.
- Hecho: 2026-12-16 · PRO-21 en `dev` (sin push): en `/api`, sin sesión 401 JSON (antes 307) y lo ajeno 404 JSON (antes 500 al subir foto o archivo); foto con id no uuid → 404. Prueba `scripts/verify-api-auth.ts` 25/25 (antes 16 fallos). Detalle: `workflow/briefs/from-jefe-pro21-api.md`.
- Abierto (de antes): segmentado de 4 pestañas apretado a 375 px; Visus: jornadas 20-34 sin hora; con los primeros datos de Francisco, revisar Análisis en producción.
- Hecho: 2026-12-13 · borradas de producción `workouts` y `workout_sets`, vacías, con el sí de Adrián en el chat.
- Hecho: 2026-12-14 21:33 · PRO-8, plan del club de Visus (21-dic a 3-ene) **publicado**: `main` `e5e5ed4` y los 23 días (13-dic a 4-ene) grabados en producción; los otros 259 días, sin cambios. Copia de antes y de después en `Optimo/copias-online/` (fuera de git). Sin ver: la ficha real de Ricardo y su tarjeta de Nutrición.
- Pendiente de confirmar, cerca de la fecha: Adrián cree que Visus viene a Sevilla a entrenar el 28, 29 y 30 de diciembre. El 29 es descanso en el plan del club. No está en la app.
- Siguiente:
  0. PRO-21: subir `dev` cuando el máster lo diga; después, mismo 404 para id no uuid en `/api/athletes/[id]/profile|nutrition` y PATCH (siendo admin).
  1. A los días, con el OK de Adrián, borrar las ramas Neon `backup-pre-entrenos` y `prueba-entrenos`.
  Volver atrás: no usar `optimo-online-hjsuhk1z1`, que esperaba esas tablas (la ficha abre, sin la tarjeta); mejor revertir el commit en `main`.
- CURSOR: — · PRO-SEMANA: — · PRO-CERO: —
