# Session
Escrito: 2026-12-13 14:54
- Objetivo: mapa de músculos cargados en la ficha e importar historial de Strong y Hevy. Plan: `workflow/briefs/plan-fatiga-import.md`.
- Rama: `dev`, commit `eab8319` (código, visto bueno de Adrián el 2026-12-12). Sin subir: un push a `dev` despliega en Vercel. Producción sin tocar: ni código ni migración.
- Hecho: 2026-12-12 · mapa de músculos e importar Strong/Hevy, en `dev` con el visto bueno de Adrián. Fatiga 62 ok, lector CSV 77 ok, `tsc` y build exit 0; recorrido a 375 y 1440 con 0 errores de consola. Hip thrust con barra y mancuernas = glúteo principal, isquios de ayuda en los dos catálogos; los de cuña siguen con los dos principales.
- Hecho: 2026-12-08 · Visus: lunes 7 solo sauna, su rutina MD+2 al miércoles 9, en main (52c98ae).
- Hecho: 2026-12-04 · Gago (running): registro de carreras, recuperación y Análisis en producción; backup en la rama Neon `br-small-cloud-b9f80tsv`.
- Abierto (Adrián): dio el OK para publicar el 2026-12-13 («publica Óptimo Online»). Parado antes del paso 1: el modo automático bloqueó leer los recuentos en la base de producción (deportistas y planes, antes y después de migrar). Falta que autorice esa lectura en el chat de este repo. No hay respaldo hecho, ni migración, ni push. Para verlo en localhost: `npm run dev:prueba` → http://localhost:3010 (cuentas `admin@`, `fuerza@`, `futbol@`, `running@` de `prueba.optimo.test`, claves en `.env.prueba.local`). Al parar el servidor: `git checkout -- tsconfig.json next-env.d.ts`.
- Abierto: el plan de días pasados cuenta como hecho, porque la app no guarda si la sesión se hizo. La rama Neon `prueba-entrenos` caduca el 2027-01-02.
- Abierto (de antes): segmentado de 4 pestañas apretado a 375 px; «Diario» viejo de Análisis cuenta molestias solo por nota; Visus: jornadas 20-34 sin hora y vacaciones (13-dic a 4-ene) por definir; con los primeros datos de Francisco, revisar Análisis en producción y borrar su rama de backup.
- Siguiente: con esa lectura autorizada, publicar siguiendo «Al subir» de `workflow/briefs/plan-fatiga-import.md` (respaldo en Neon → migrar → `dev` a `main` → comprobar; trae cómo volver atrás).
- CURSOR: — · PRO-SEMANA: — · PRO-CERO: —
