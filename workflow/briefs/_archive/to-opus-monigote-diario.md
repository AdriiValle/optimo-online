# Brief · monigote-diario · fuera la carga calculada; el monigote solo para marcar molestias

> Lee este brief entero con `Read` usando `offset`/`limit`: un plugin recorta las lecturas largas.

Adrián no quiere que la app calcule ni enseñe qué músculos van cargados. El monigote se queda solo como ayuda **opcional** para que el deportista marque dónde nota molestia o carga, dentro de las «Molestias» que el diario ya tiene. Versión mínima: sin avisos, puntuaciones, pantallas, tablas ni columnas nuevas. El árbol ya tiene sin commit la retirada de Strong y Hevy: no la deshagas.

## A. Quitar la carga calculada
- Borrar `lib/training/fatigue.ts`, `lib/training/load-queries.ts`, `scripts/verify-fatigue.ts`.
- `lib/plan-data/protocols.json` y `lib/types.ts`: devolverlos a como estaban antes (`git show 52c98ae:<ruta>`); solo los cambió esta función.
- `app/a/[id]/page.tsx`, `home-client.tsx`: fuera la lectura, la prop, `MuscleCard` y sus dos usos. Compara con `git show 52c98ae:<ruta>`: salvo lo de la parte B, quedan igual.
- `muscle-map.tsx`, `muscles.css`, `muscles.ts`, `body-paths.ts`: se reutilizan para B, recortando y renombrando lo que convenga.

## B. Monigote en el diario (fútbol y fuerza)
- Dónde: pestaña del diario, sección «Molestias», encima del cuadro de texto que ya existe (`home-client.tsx`, `name="molestias"`). Va en un `<details>` cerrado «Marcar en el cuerpo (opcional)», con el plegable que ya usa la ficha (`nut-details`).
- **Running, no:** su registro (`run-log.tsx`) ya pregunta sí/no, zona y nota. Si el deportista es `running`, el monigote no sale. No toques `run-log.tsx`.
- Gesto: tocar una zona → se elige «Molestia» o «Cargado» (y «Quitar» si ya está marcada). Dos colores con tokens y siempre la palabra, nunca solo color. Debajo, las zonas marcadas en texto.
- Zonas: los músculos que ya hay y además rodilla, tobillo, pie y cuello (piezas `knees`, `ankles`, `feet`, `neck` de los originales en `C:\Users\SISTELIN\AppData\Local\Temp\claude\s\225691566126\scratchpad\body\bodyFront.ts` y `bodyBack.ts`, con el mismo tratamiento de coordenadas que `body-paths.ts`). Conserva la nota de licencia MIT.
- **Lado:** izquierdo/derecho del deportista, no de la pantalla (de frente van cruzados; de espaldas no). Sin lado: abdomen, lumbar, cuello. Cada lado se marca y se colorea por separado.
- **Dónde se guarda:** en el mismo texto de «Molestias» (`dietNote`). El cuadro de texto es la única fuente: marcar escribe o actualiza una línea `Molestia: isquio derecho, rodilla izquierda` y otra `Cargado: gemelo izquierdo`, y el dibujo se pinta leyendo esas líneas. Lo que el deportista escriba a mano no se toca nunca. Se guarda con «Guardar diario», como ahora; sin ruta ni campo nuevo. Al cambiar de día se pinta lo de ese día.
- El entrenador lo lee donde ya lee las molestias (Análisis). Si los saltos de línea se juntan allí, arréglalo con `white-space: pre-line`, nada más.
- Lógica de texto ↔ marcas en un archivo puro pequeño (`lib/body-marks.ts` o similar) con prueba `scripts/verify-body-marks.ts`: marcar, cambiar de tipo, quitar, dejar vacío, respetar el texto libre, ida y vuelta, línea editada a mano con zona desconocida (se conserva).
- Accesible: zonas alcanzables con teclado y con nombre («Isquio derecho, sin marcar»); botones ≥ 44 px. Zonas pequeñas a 375 px: comprueba que se aciertan con el dedo; si no, agranda la figura o el área de toque.
- Peso añadido al JS de la ficha: mide y dilo; los trazos, mejor desde el servidor como hasta ahora.

## No tocar
`db/**` (ninguna migración), `app/api/**`, `run-log.tsx`, `middleware.ts`, `package.json`, `workflow/` salvo tu informe, `.env*`, `.claude/`, `.tmp-verify/`, `page-1440.png`. Sin commit ni push.

## Entorno
`.env.local` apunta a PRODUCCIÓN: solo `npm run dev:prueba` (puerto 3010, base de prueba). Claves de prueba en `.env.prueba.local`: no las imprimas. Guarda diarios solo en las cuentas `fuerza` y `futbol`; al acabar deja a Marco (`futbol`) con el día de hoy marcado: molestia en rodilla izquierda e isquio derecho, cargado en gemelo izquierdo. Capturas: `lib.mjs` de `C:\Users\SISTELIN\AppData\Local\Temp\claude\s\225691566126\scratchpad\shots\`, carpeta `monigote\`. Build en `NEXT_DIST_DIR=.next-b9`. Al acabar: para tu servidor, borra `.next-3010` y `.next-b9`, y `git checkout -- tsconfig.json next-env.d.ts`.

## Criterio de hecho (pega la salida real)
- `grep -rnIiE "fatigue|fatiga|carga por músculo|series equiv|Músculos hoy" app lib scripts`: 0 restos de la función.
- `git diff 52c98ae --stat -- app lib db`: solo lo de la parte B y sin cambios en `db/schema.sql` (aparte de `db/seed-prueba.ts` y `db/rollback/`).
- `tsc` exit 0, prueba nueva sin fallos, build exit 0.
- En 3010 a 375 y 1440, con `fuerza` y `futbol`: marcar con toque real (clic en coordenadas), cambiar, quitar, guardar, recargar y que siga; texto libre intacto; lado correcto de frente y de espaldas; con teclado también. `running`: sin monigote y su registro igual. Admin en la ficha de Marco: lee las molestias en Análisis y no hay mapa de carga. 0 errores de consola, sin scroll lateral.
- Guardar el diario sin abrir el monigote funciona igual que antes.
- Capturas miradas por ti; una limpia a 375 px del monigote abierto y marcado: `monigote\marcado-375.png`.

## Informe
`workflow/briefs/from-opus-monigote-diario.md`, corto: qué cambió, salidas, capturas, dudas.
