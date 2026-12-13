# Session
Escrito: 2026-12-13 18:15
- Objetivo: publicar el arreglo del diario que pisaba datos. Strong/Hevy y la carga calculada, cerrado (criterio en `workflow/context/decisions.md`, 2026-12-13).
- Rama: `dev`, por delante de `main` (eea9197) solo en notas y en quitar el comando `db:rollback:prueba`. `dev` no se sube: un push despliega en Vercel.
- Hecho: 2026-12-13 · publicado en app.optimosport.com con el OK de Adrián («me gusta, publícalo»): fuera Strong/Hevy y la carga calculada; monigote opcional en «Molestias» del diario (fútbol y fuerza; en running no), que escribe en el mismo texto (`diaries.diet_note`). Despliegue `optimo-online-dqvikllkq`, `/login` 200, sin errores en los logs. No mirado con sesión real.
- Hecho: 2026-12-08 · Visus: lunes 7 solo sauna, su rutina MD+2 al miércoles 9, en main (52c98ae).
- Hecho: 2026-12-04 · Gago (running): registro de carreras, recuperación y Análisis en producción; backup en la rama Neon `br-small-cloud-b9f80tsv`.
- Localhost de prueba: `npm run dev:prueba` → http://localhost:3010, `futbol@` y `admin@prueba.optimo.test`, claves en `.env.prueba.local`. La base de prueba caduca el 2027-01-02.
- Hecho, SIN commit ni publicar: `app/a/[id]/home-client.tsx`, el diario pisaba datos en dos casos: (1) sin plan ni diario hoy, abría otro día como vacío; (2) guardar hoy, mirar otro día y volver: reaparecía lo de antes de guardar, y al guardar otra vez se perdía lo nuevo. Ahora lo que trae la página solo vale al abrirla; después siempre se pide a la base. Reproducido antes y comprobado después con `futbol@` y `running@`; fichas a 375 y 1440 sin errores; `tsc` ok.
- Abierto (de antes): `middleware.ts` (apuntado en `mapa/ideas.md`); segmentado de 4 pestañas apretado a 375 px; Visus: jornadas 20-34 sin hora y vacaciones (13-dic a 4-ene) por definir; con los primeros datos de Francisco, revisar Análisis en producción.
- Hecho: 2026-12-13 · borradas de producción `workouts` y `workout_sets`, vacías, con el sí de Adrián en el chat.
- Siguiente:
  1. Con el OK de Adrián: build, commit en `dev`, merge a `main` y push (un despliegue). Antes, `git checkout -- tsconfig.json next-env.d.ts`.
  2. A los días, con el OK de Adrián, borrar las ramas Neon `backup-pre-entrenos` y `prueba-entrenos`.
  Volver atrás: no usar `optimo-online-hjsuhk1z1`, que esperaba esas tablas (la ficha abre, sin la tarjeta); mejor revertir el commit en `main`.
- CURSOR: — · PRO-SEMANA: — · PRO-CERO: —
