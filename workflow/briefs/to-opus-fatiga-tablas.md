# Brief: tablas de entrenos, rama Neon de prueba y datos inventados

- Destino: fuerte
- Slug: fatiga-tablas
- Trabajo: app
- Objetivo (1 frase): hacer el **paso 3** de `workflow/briefs/plan-fatiga-import.md` (lee el plan entero antes: «Lo que hay en disco», «Decidido», «Formatos», «Reglas de prueba» y tu paso).
- Archivos que SÍ tocar: `db/schema.sql` (bloque nuevo al final), `db/rollback/2026-12-12-entrenos.sql`, `db/seed-prueba.ts`, `package.json` (scripts), `scripts/dev-prueba.*` si hace falta, `.env.prueba.local`, `app/globals.css` (dos imports), `app/styles/muscles.css` y `app/styles/historial.css` (vacíos con un comentario)
- Archivos / zonas que NO tocar: `lib/**`, `app/a/**`, `app/api/**`, `.env.local`; nutrición, auth, integraciones, calendario, `lib/plan.ts`, `.tmp-verify/`, `workflow/rd/`, `workflow/inbox/`, `.claude/`, `page-1440.png`.
- Otros workers trabajan a la vez en el mismo directorio: si `tsc` falla por un archivo que no es tuyo, anótalo y sigue; no lo arregles.
- Criterio de hecho: el del paso 3 del plan, punto por punto, con la salida real de cada comprobación en el `from`. Lo que no pase se dice; no se redondea.
- Listón: banco:backend
- Gauntlet: G2
- Presupuesto: 1 trabajador, 2 rebriefs
- Si una nota, plan o memoria choca con lo que hay en disco o en el código, manda el disco: avisa en *Duda* y no sigas la nota.
- Notas permitidas (máx 3): `workflow/briefs/from-opus-gago-migracion.md` (cómo se probó la migración anterior), `db/rollback/2026-12-03-gago.sql`
- Trabaja en este directorio, en `dev`, **sin commit**. No arranques otro servidor en el puerto de Adrián (3000/3001). Tu servidor, si lo arrancas, en 3010 con `NEXT_DIST_DIR=.next-3010`; páralo al acabar. **Riesgo principal:** `db/env.ts` y Next cargan `.env.local` (producción) para la variable que falte; pon siempre `DATABASE_URL` **y** `DATABASE_URL_UNPOOLED` de prueba en el entorno y comprueba el host antes de cada escritura. **Deja viva** la rama Neon `prueba-entrenos` con el seed cargado: la usan los pasos siguientes. Las claves no se escriben en el `from` ni en ningún archivo que entre en git. No escribas en la BD de prod (`ep-fancy-dust-b9isyd8c`, la de `.env.local`). No despliegues nada. No uses datos reales de clientes.
- Código sin jerga en pantalla: los textos los lee un deportista, en español y cortos.
