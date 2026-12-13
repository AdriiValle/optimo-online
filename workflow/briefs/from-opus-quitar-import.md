# From · quitar-import

- **Hecho:** sí
- **Bloquea a Adrián:** no

## Qué cambió (sin commit, como pide el brief)

**Borrado (rm):** `app/a/[id]/historial/`, `app/api/athletes/[id]/workouts/`, `app/styles/historial.css` (+ su `@import` en `app/globals.css`), `lib/training/workouts.ts`, `lib/training/import/`, `lib/training/exercises.json`, `scripts/verify-workout-import.ts`, `scripts/fixtures/` (solo tenía `workout-import/`).

**Editado:**
- `lib/training/load-queries.ts`: fuera `importedSets`, el catálogo y el caso `42P01`; devuelve `Promise<FatigueInput>` (nunca `null`).
- `lib/training/fatigue.ts`: fuera `FatigueImportedSet`, `sets` de la entrada, el origen `"importado"`, `CARDIO_DEFAULT_RPE` (solo lo usaba lo importado), «hoy registrado» por serie importada y la regla «día importado sustituye al gimnasio del plan». Cabecera de reglas 1 y 4 al día. **`skipped` se queda**: también cuenta protocolos del plan sin músculos y tiene su prueba; solo cambié su comentario.
- `app/a/[id]/muscle-map.tsx`: fuera `Link`, la prop `athleteId`, el botón «¿Vienes de Strong o Hevy?», el enlace «Historial de entrenos», la nota de series sin músculos y «entrenos importados» del texto vacío («Cuando tenga plan o carreras…»).
- `app/a/[id]/page.tsx`: `muscleMapParts` sin `athleteId` y sin la rama `null`.
- `app/a/[id]/home-client.tsx`: `muscleMap` pasa a obligatorio (ya no puede ser `null`); fuera las dos comprobaciones `muscleMap ?`.
- `app/styles/muscles.css`: fuera `.mmap-link` y `.mmap-empty .btn` (ya no tienen elementos).
- `lib/training/muscles.ts`: fuera `CatalogExercise` (huérfano) y «y catálogo» del comentario. `lib/types.ts`: nada que tocar.
- `scripts/verify-fatigue.ts`: ver abajo.
- `db/schema.sql`: fuera el bloque `workouts` + `workout_sets` (62 líneas, el final del archivo). `db/seed-prueba.ts`: «no toca workouts ni nada más» → «no toca nada más». `scripts/dev-prueba.ts`: no cita la importación, sin cambios.

## Salidas

**grep** `grep -rnIiE "hevy|workout|importad" app lib db scripts` (sin `db/rollback/`): quedan 23 líneas, todas ajenas:
- `device_workouts`, `upsertDeviceWorkouts`, `PolarWorkoutRow`, `workoutsCount` en `app/api/integrations/polar/refresh/route.ts`, `lib/integrations/polar.ts`, `lib/integrations/sync-diary.ts`, `db/schema.sql:272-308`: integración Polar (sesiones del reloj).
- «Importada/Importadas/Menú importado» en `app/nutricion/[athleteId]/menu-word-import.tsx` y «plato importado desde Word» en `lib/menu-import/format-meal.ts`: importación del menú de Word de nutrición.
- `grep "Strong\b"`: 0 resultados.

**tsc:** `npx tsc --noEmit` → exit 0.

**verify-fatigue:** `verify-fatigue: 52 ok, 0 fallos` (antes 62). Quité 10: catálogo vs plan (hip thrust), calentamiento importado, serie importada RPE 10, cardio importado sin RPE, el bloque «día con importado» (4: plan no suma, partido suma, serie suma, origen partido), cardio importado sin duración y serie sin emparejar. Cambié 1 sin tocar su número: «partido sin RPE en el cálculo: isquios 10,5» registraba hoy con una serie sin emparejar; ahora lo hace con una carrera a RPE 0 (suma 0), y sigue dando 10,5.

**build:** `NEXT_DIST_DIR=.next-b8 npx tsx scripts/dev-prueba.ts node node_modules/next/dist/bin/next build` → exit 0, 36/36 páginas. Solo los avisos de siempre de `bcryptjs` en Edge (`lib/auth.ts`). `.next-b8` borrado.

**3010** (script `check.mjs` en `…\shots\sinimport\`):
```
fuerza 375 mapa 1 scroll 375 errores 0  prohibido no
futbol 375 mapa 1 scroll 375 errores 0  prohibido no
running 375 mapa 1 scroll 375 errores 0  prohibido no
admin-futbol 375 mapa 1 scroll 375 errores 0  prohibido no
fuerza 1440 mapa 1 scroll 1440 errores 0  prohibido no
futbol 1440 mapa 1 scroll 1440 errores 0  prohibido no
running 1440 mapa 1 scroll 1440 errores 0  prohibido no
admin-futbol 1440 mapa 1 scroll 1440 errores 0  prohibido no
historial 230b6caa / 9f76fcc9 / 6c73a0ec → 404 (en 375 y en 1440)
```
«prohibido» = el texto de la página contiene «Historial de entrenos», «Strong» o «Hevy».

**Porcentajes como admin, antes y después** (`antes.json` / `despues.json`, con `diff`):
- Lucía (fuerza) y Marco (fútbol): **iguales** (Lucía: glúteo 39, abdomen 18, isquios 17…; Marco: isquios 35, cuádriceps 34, gemelo 31…).
- Nora (running): pierde pecho 20, bíceps 14, hombro 10, tríceps 10 y antebrazo 7. Esa carga venía de entrenos importados que quedaban en la base de prueba. Es lo esperado: las tablas siguen ahí hasta el rollback, pero la app ya no las lee. Sus piernas no cambian.

**Capturas:** `C:\Users\SISTELIN\AppData\Local\Temp\claude\s\225691566126\scratchpad\shots\sinimport\` → `dep-{fuerza,futbol,running}-{375,1440}.png`, `admin-futbol-{375,1440}.png`.

**Limpieza:** servidor 3010 parado, `.next-3010` y `.next-b8` borrados, `tsconfig.json` y `next-env.d.ts` restaurados con `git checkout`.

## Rondas
- Intensidad: G1
- Árbitros: 0 · bloqueantes: 1 cerrado / 0 abiertos (al cortar `schema.sql` por número de línea borré la última línea de la política de `runs`; lo restauré con `git checkout` y volví a cortar buscando el texto. El diff final solo quita el bloque de entrenos)
- Listón: el brief no tiene Listón; lo medí contra el Criterio de hecho
- Criterio de hecho: ✔ todo

## Duda

## Recomendación
Sin duda. Para quitar las tablas de verdad, el master tiene `npm run db:rollback:prueba` y `db/rollback/2026-12-12-entrenos.sql` (no los he tocado). Cuando se quiten, los porcentajes de Nora en la base de prueba ya serán los de «después».
