# from-opus-fatiga-csv: paso 2 (lector CSV Strong/Hevy y catálogo)

**Hecho:** sí

## Qué cambió (rutas, todo nuevo y sin commit, en `dev`)

- `lib/training/import/parse.ts`: `parseWorkoutCsv(texto, { unit })` y `parseLocalMinute`.
  - Devuelve `ok:false` con `vacio`, `no-reconocido`, `grande`, `filas` o `entrenos` y un mensaje corto en español.
  - Si va bien, devuelve `source`, `unit` (null = hay que preguntar), `unitInFile`, los entrenos, las filas saltadas `{line, reason}` y los avisos `{line, reason}`.
  - Cada entreno lleva `startedAt` `YYYY-MM-DD HH:MM` en hora local truncada al minuto, `title`, `durationS` y `note`. Cada serie lleva `order`, `exerciseName`, `setType`, `weightKg`, `reps`, `rpe`, `distanceM`, `seconds` y `line`.
  - Límites: 4 MB en bytes, 60 000 filas, 5 000 entrenos. El título y el ejercicio se recortan a 200 caracteres y la nota a 2 000.
- `lib/training/import/catalog.ts`: `CATALOG`, `normalizeName`, `matchExercise` (nombre o alias exacto tras normalizar) y `suggestExercises` (hasta 3, por palabras en común).
- `lib/training/exercises.json`: 149 ejercicios con nombre en español, alias de Strong y Hevy en inglés y español, y músculos. Más 15 «Otro ejercicio de …», uno por músculo de `MUSCLES`.
- `scripts/verify-workout-import.ts`: 77 asserts. Las muestras reales se leen desde fuera del repo (`WORKOUT_SAMPLES_DIR`, por defecto la carpeta del scratchpad). Si no existen, se omite la tabla.
- `scripts/fixtures/workout-import/`: `strong-clasico.csv`, `strong-nuevo.csv`, `hevy-kg-en.csv`, `hevy-es.csv` y `hevy-lb.csv`. Todos los datos son inventados.

## Criterio de hecho, punto por punto (salida real)

`npx tsx scripts/verify-workout-import.ts` → exit 0:

```
77 ok · 0 fallos
```

Cada caso tiene su assert (todos en verde):

| Caso | Cómo se prueba | Resultado |
|---|---|---|
| 5 fixtures (Strong clásico, Strong nuevo, Hevy kg inglés, Hevy español, Hevy libras) | Entrenos y series comparados a mano | ✔ |
| BOM | `﻿` + archivo da el mismo resultado, y también en `hevy-es` | ✔ |
| CRLF | `\r\n` da el mismo resultado, con los mismos números de línea | ✔ |
| BOM + CRLF juntos | Mismo resultado | ✔ |
| Salto de línea entre comillas | Nota de Strong con `""` doblado; descripción multilínea de Hevy; las líneas de las filas siguientes son correctas | ✔ |
| Coma decimal | `80,5`, `25,5` (Strong nuevo con `;`), `36,6` (Hevy español) | ✔ |
| `W/D/F` | Pasan a `warmup`, `dropset` y `failure` | ✔ |
| `Rest Timer` y `Note` | Fuera, no cuentan como serie ni como saltada | ✔ |
| Mes primero con PM | `Jul 17, 2026, 6:35 PM` → 18:35; `12:05 AM` → 00:05; `12:10 PM` → 12:10; también `p. m.` y el espacio fino de iOS | ✔ |
| `18:51:52` y `18:51` | Mismo inicio | ✔ |
| `18:51:59` | Se queda en 18:51; `23:59:59` del 31-dic no cambia de año | ✔ |
| Mismo minuto | 07:30:05 y 07:30:59 forman un solo entreno con 3 series | ✔ |
| Fecha imposible | 29-feb de un año no bisiesto, mes 13, 31-jun, 24:00, `31 abr`, `13:35 PM`, segundos `:99`, años 1989 y 2100. La fila se salta como «Fecha no válida» con su línea. El 29-feb de un bisiesto sí vale | ✔ |
| RPE fuera de rango | RPE 12: la serie entra sin RPE y avisa «Esfuerzo (RPE): valor no válido, se guarda vacío» | ✔ |
| Fila corta | Se salta como «Faltan columnas» con su línea | ✔ |
| Archivo que no es de ninguna | PDF → `no-reconocido`; vacío y solo BOM con espacios → `vacio`; otro CSV → `no-reconocido` | ✔ |
| Por encima del límite | 4 MB + 1 byte → `grande` (también con `ñ`, que cuenta 2 bytes); 60 000 filas entran y 60 001 → `filas`; 5 000 entrenos entran y 5 001 → `entrenos`; textos de 500 recortados a 200 | ✔ |
| Texto que empieza por `=` | Se guarda tal cual como texto: título `=HYPERLINK(...)` y ejercicio `=1+1` | ✔ |
| Alias únicos | Ids únicos. Ningún nombre o alias se repite tras normalizar, ni entre ejercicios ni dentro del mismo | ✔ |
| `muscles` válidos | Todos los `muscles` pasan `isMuscleId`. `ninguno` va sin músculos, nadie repite músculo como principal y secundario, y todo ejercicio con músculos tiene al menos un principal | ✔ |
| Catálogo | Hay ≥120 ejercicios (149) y un «Otro ejercicio de …» por músculo | ✔ |
| `matchExercise` | Alias exacto; ignora mayúsculas, tildes y espacios; empareja también por el nombre en español; un nombre desconocido o solo parecido da null | ✔ |
| `suggestExercises` | Devuelve 3 con la más parecida primero; sin palabras en común, o con solo palabras vacías, no devuelve ninguna | ✔ |
| Entradas hostiles (añadidas tras el árbitro) | `\0` y caracteres de control fuera de título y ejercicio; un nombre que solo tiene caracteres de control se salta; duración `99999999999h`, `0x10`, `1e3`, segundos > 1 día y Hevy con fin 73 años después quedan vacíos con aviso; el recorte no parte un emoji | ✔ |

Muestras reales (fuera del repo, de terceros: aquí solo cifras). 0 excepciones:

| archivo | fuente | entrenos | series | saltadas | avisos | % reconocido |
|---|---|---|---|---|---|---|
| h1.csv | hevy | 2 | 22 | 0 | 0 | 81.8 % |
| h2.csv | hevy | 1 | 4 | 0 | 0 | 100 % |
| h3.csv | hevy | 80 | 1922 | 0 | 0 | 100 % |
| h4.csv | hevy | 28 | 311 | 0 | 0 | 100 % |
| h5.csv | hevy | 17 | 330 | 0 | 0 | 96.7 % |
| h6.csv | hevy | 1 | 3 | 0 | 0 | 100 % |
| h7.csv | hevy | 1 | 3 | 0 | 0 | 100 % |
| h8.csv | hevy | 15 | 215 | 0 | 0 | 100 % |
| s1.csv | strong | 3 | 6 | 0 | 0 | 100 % |
| s2.csv | strong | 15 | 250 | 0 | 0 | 100 % |
| s3.csv | strong | 2 | 30 | 0 | 0 | 100 % |
| s4.csv | strong | 86 | 1903 | 0 | 0 | 99.7 % |
| s5.csv | strong | 4 | 48 | 0 | 0 | 100 % |
| s6.csv | strong | 1 | 3 | 0 | 0 | 100 % |
| s7.csv | strong | 5 | 67 | 0 | 0 | 100 % |

El objetivo de ≥85 % se cumple en `s2`, `s4`, `h3`, `h5` y `h8`; cada uno tiene su assert. `og.txt` no se leyó.

`npx tsc --noEmit` → exit 0 (sin salida).

## Rondas

- Intensidad: G2
- Árbitros: 2 · bloqueantes: 2 cerrados / 0 abiertos
- Listón: ✔ backend correcto en bordes (fechas, unidades, límites, CRLF/BOM/comillas) · ✔ validación en la frontera (todo número y texto queda dentro de los CHECK de `db/schema.sql`; `\0` y caracteres de control fuera) · ✔ 0 excepciones con muestras reales y entradas hostiles · ✔ tests que fallan de verdad (la primera pasada pilló alias repetidos)
- Criterio de hecho: ✔ todo

El árbitro 1 encontró dos bloqueantes. `durationS` no tenía tope y rompía el CHECK de `workouts`. Además, `\0` y los caracteres de control pasaban a columnas `text` y el recorte podía partir emojis. Los dos están arreglados y tienen su prueba. El árbitro 2 dio PASA.

## Duda

1. **El disco manda sobre la nota (`db/schema.sql`, del paso 1, ya está en disco).** Alineé el lector con sus CHECK:
   - `setType` usa `normal | warmup | dropset | failure`, los mismos valores que `workout_sets.set_type`.
   - Reps de 0 a 1 000, segundos por serie hasta 86 400, duración del entreno hasta 604 800 y años de 1990 a 2099.
   - El peso queda entre 0 y 1 000 kg. Es más estricto que el CHECK (-500 a 2 000), porque un peso negativo (ejercicio asistido) llega como vacío y con aviso.
2. **El % reconocido sale alto porque el catálogo se armó mirando los nombres de esas mismas muestras.** Los alias se escribieron a mano, sin copiar filas. Con exports de otros deportistas el % será menor; para eso están `suggestExercises` y los «Otro ejercicio de …».
3. **`git status` cambió durante el árbitro 1, pero no por el árbitro.** Mis archivos tenían el mismo md5 antes y después. `next-env.d.ts` y `tsconfig.json` dejaron de salir modificados (mtime 12:31:12, el patrón de un `next dev` o `next build` reescribiéndolos). Durante el árbitro 2 apareció `workflow/briefs/from-opus-fatiga-tablas.md`, que es la salida de otro worker. No es mío ni del árbitro, y no deshice nada.

## Recomendación

- **(1)** El paso que guarde en la BD (importar) puede usar `setType` tal cual. Si se quieren pesos negativos para los asistidos, basta con cambiar el `0, 1000` de `checked(...)` del peso en `parse.ts` por `-500, 2000`.
- **(2)** Cuando entren exports reales de clientes, mirar qué nombres quedan sin emparejar y añadirlos como alias en `exercises.json`. El verificador comprueba que sigan siendo únicos.
- **(3)** Que el orquestador confirme quién tocó `next-env.d.ts` y `tsconfig.json`.

## Bloquea a Adrián

No.
