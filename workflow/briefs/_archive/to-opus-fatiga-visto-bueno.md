# Brief: visto bueno del plan «mapa de fatiga e importar Strong/Hevy»

- Destino: fuerte
- Slug: fatiga-visto-bueno
- Trabajo: app
- Objetivo (1 frase): revisar `workflow/briefs/plan-fatiga-import.md` contra el código real y dejarlo listo para lanzar oleadas.
- **Solo lectura de código.** El único archivo que puedes reescribir es el propio plan (y tu `from`). No implementes nada, no crees ramas Neon, no toques la base de datos.
- Qué hacer:
  1. Abre el disco y pon anclas `archivo:línea` donde cada paso toca algo. Corrige lo que el plan dé por supuesto y no sea verdad.
  2. Vota con las 3 lentes (alcance, riesgo técnico/datos, usuario final) en el formato de `despacho.md`: `OK` / `OK SI` / `NO` y lo que lo mata (top 3). Las condiciones de un `OK SI` pasan al Criterio de hecho de su paso, escritas en el plan.
  3. Comprueba en concreto: (a) que la regla «lo planificado cuenta como hecho» no miente al deportista y que el texto lo dice; (b) que los números del modelo (10 series = 100 %, 63 % al día, minutos × RPE ÷ 60) dan lecturas razonables para una semana de Ricardo tipo (partido, MD+2, fuerza anterior y posterior) y para un corredor de 4 salidas: pon una tabla con las cifras; si no cuadran, cambia las constantes y di por qué; (c) que la clave `(athlete_id, started_at)` no pierde datos; (d) que los pasos paralelos no pisan archivos; (e) si `workouts`/`workout_sets` choca con algo del repo; (f) si `npm run build` en paralelo con un `dev` ajeno pisa `.next` (usar `NEXT_DIST_DIR`); (g) si algo sobra: quita antes que añadir.
  4. Más trozos o menos, si hace falta.
- Archivos / zonas que NO tocar: todo el código, `.tmp-verify/`, `workflow/rd/`, `workflow/inbox/`.
- Criterio de hecho: el plan reescrito en su sitio con anclas y condiciones; `from` de una pantalla con la tabla de votos, la tabla de cifras del punto (b) y los cambios hechos al plan; `git status --porcelain` solo enseña el plan y el `from` como tuyos.
- Listón: banco:informe
- Gauntlet: G1
- Presupuesto: 1 trabajador, 1 rebrief
- Si una nota, plan o memoria choca con lo que hay en disco o en el código, manda el disco: avisa en *Duda* y no sigas la nota.
- Notas permitidas (máx 3): `workflow/context/design-system.md`, `workflow/context/decisions.md`, `workflow/briefs/from-opus-gago-migracion.md`
- Rama: `dev`, sin commit. No arranques servidores. No escribas en la BD de prod.
