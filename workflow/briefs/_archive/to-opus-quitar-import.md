# Brief · quitar-import · quitar la importación de Strong y Hevy

> Lee este brief entero con `Read` usando `offset`/`limit`: un plugin recorta las lecturas largas.

Adrián no quiere mezclar Strong ni Hevy con su app: ninguno de sus jugadores los usa. Se quita la función entera. El **mapa de músculos se queda igual** con plan, diario, carreras y partidos. Es borrar: no añadas nada ni rediseñes.

## Borrar (con `rm`, sin commit)
- `app/a/[id]/historial/`, `app/api/athletes/[id]/workouts/`, `app/styles/historial.css` (y su `@import` en `app/globals.css`)
- `lib/training/workouts.ts`, `lib/training/import/`, `lib/training/exercises.json`
- `scripts/verify-workout-import.ts`, `scripts/fixtures/workout-import/` (y `scripts/fixtures/` si queda vacía)

## Editar
- `lib/training/load-queries.ts`: fuera `importedSets`, el catálogo y el caso `42P01`; ya no devuelve `null`.
- `lib/training/fatigue.ts`: fuera la entrada `sets`, `FatigueImportedSet`, el origen «importado», el contador `skipped` si solo servía a lo importado, y la regla de que un día importado sustituye al gimnasio del plan. El resto del cálculo no cambia ni un número.
- `app/a/[id]/muscle-map.tsx`, `page.tsx`, `home-client.tsx`, `app/styles/muscles.css`: fuera el enlace «Historial de entrenos», el botón «¿Vienes de Strong o Hevy?», las menciones a «entrenos importados», la nota de series sin músculos, las props y los estilos que queden sin uso.
- `lib/training/muscles.ts` y `lib/types.ts`: solo lo que quede sin uso o los comentarios que citen la importación. `protocols.json` no se toca.
- `scripts/verify-fatigue.ts`: fuera las pruebas de lo importado y la que compara con el catálogo. Las demás conservan sus números.
- `db/schema.sql`: fuera el bloque de `workouts` y `workout_sets`. `db/seed-prueba.ts` y `scripts/dev-prueba.ts`: solo comentarios que lo citen.

## No tocar
`db/rollback/2026-12-12-entrenos.sql` y su script en `package.json` (los usa el master para quitar las tablas), `workflow/` salvo tu informe, `middleware.ts`, `.env*`, `.claude/`, `.tmp-verify/`, `page-1440.png`. Nada de migraciones, SQL suelto, commit ni push.

## Entorno
`.env.local` apunta a PRODUCCIÓN: no ejecutes nada que conecte a la base salvo `npm run dev:prueba` (puerto 3010, base de prueba). Claves de prueba en `.env.prueba.local`: no las imprimas. Para capturas: `lib.mjs` de `C:\Users\SISTELIN\AppData\Local\Temp\claude\s\225691566126\scratchpad\shots\`, guarda en la subcarpeta `sinimport\`. Al acabar para tu servidor, borra `.next-3010` y deja limpios `tsconfig.json` y `next-env.d.ts` (`git checkout -- …`).

## Criterio de hecho (pega la salida real)
- `grep -rnIiE "hevy|workout|importad" app lib db scripts` (sin `db/rollback/` ni `node_modules`): solo restos ajenos a esta función, explicados uno a uno.
- `npx tsc --noEmit` exit 0; `npx tsx scripts/verify-fatigue.ts` 0 fallos (di cuántas quedan y cuáles quitaste).
- `NEXT_DIST_DIR=.next-b8 npx tsx scripts/dev-prueba.ts node node_modules/next/dist/bin/next build` exit 0; borra `.next-b8`.
- En 3010, a 375 y 1440: deportistas `fuerza`, `futbol`, `running` y ficha de `futbol` como admin: el mapa sale, 0 errores de consola, sin scroll lateral, sin «Historial de entrenos», «Strong» ni «Hevy». `/a/<id>/historial` da 404.
- El mapa de `fuerza` y `futbol` da los mismos porcentajes que antes del cambio (compáralos como admin, antes y después).

## Informe
`workflow/briefs/from-opus-quitar-import.md`, corto: qué cambió, salidas, capturas, dudas.
