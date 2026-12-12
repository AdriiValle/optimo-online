# Session
Escrito: 2026-12-12 21:09
- Objetivo: mapa de músculos cargados en la ficha e importar historial de Strong y Hevy. Plan: `workflow/briefs/plan-fatiga-import.md`.
- Rama: `dev`. Todo el código SIN commit hasta el visto bueno de Adrián; producción y Vercel sin tocar. El commit de estas notas está sin subir: subir `dev` despliega en Vercel (plan gratis al 65 %).
- Hecho: 2026-12-12 · mapa e importación terminados y probados en localhost con datos inventados: fatiga 60 ok, lector CSV 77 ok, valores en el borde 136 ok, `tsc` y build exit 0; recorrido a 375 y 1440 (el entrenador importa → el mapa cambia → el deportista lo ve → quitar → vuelve) con 0 errores de consola; sin las tablas nuevas la ficha abre igual, sin la tarjeta.
- Hecho: 2026-12-08 · Visus: lunes 7 solo sauna, su rutina MD+2 al miércoles 9, en main (52c98ae).
- Hecho: 2026-12-04 · Gago (running): registro de carreras, recuperación y Análisis en producción; backup en la rama Neon `br-small-cloud-b9f80tsv`.
- Abierto (Adrián): mirar el mapa y la importación (`npm run dev:prueba` → http://localhost:3010; cuentas `admin@`, `fuerza@`, `futbol@`, `running@` de `prueba.optimo.test`, claves en `.env.prueba.local`). Confirmar como entrenador los músculos de cada ejercicio (hip thrust = glúteo e isquios; trineo = cuádriceps y glúteo; campo `muscles` de `lib/plan-data/protocols.json` y `lib/training/exercises.json`).
- Abierto: el plan de días pasados cuenta como hecho, porque la app no guarda si la sesión se hizo. La rama Neon `prueba-entrenos` caduca el 2027-01-02.
- Abierto (de antes): segmentado de 4 pestañas apretado a 375 px; «Diario» viejo de Análisis cuenta molestias solo por nota; Visus: jornadas 20-34 sin hora y vacaciones (13-dic a 4-ene) por definir; con los primeros datos de Francisco, revisar Análisis en producción y borrar su rama de backup.
- Siguiente: con el visto bueno de Adrián, commit del código en `dev`; con su OK para subir: copia en Neon → `npm run db:migrate` en producción → `dev` a `main` → borrar la rama `prueba-entrenos`. Antes de commitear: `git checkout -- tsconfig.json next-env.d.ts` si el servidor los dejó cambiados.
- CURSOR: — · PRO-SEMANA: — · PRO-CERO: —
