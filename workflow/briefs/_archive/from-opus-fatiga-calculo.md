# From: cálculo de fatiga y músculos de los protocolos (paso 1)

- Hecho: si
- Rama `dev`, sin commit (el brief lo pide).

## Qué cambió (rutas)

- `lib/training/fatigue.ts` (nuevo): funciones puras con las reglas 1–5. Todas las constantes van con nombre en este archivo (`DAILY_RETAIN` 0,63, `WINDOW_DAYS` 10, `FULL_SETS` 15, `ASSIST_WEIGHT`, `KIND_FACTOR`, esfuerzo 0,5–1,4, partido 90 min a 7, cardio a 5, músculos de carrera y partido, umbrales de nivel 10/40/70).
  - `computeFatigue({ today, plans, diaries, runs, sets })` devuelve `{ hasData, muscles[], summary, skipped }`.
  - Cada músculo trae `percent`, `level` (`sin_datos`/`descansado`/`algo`/`cargado`/`muy`, con `LEVEL_LABEL`), `sets` (series equivalentes con la recuperación ya aplicada, 2 decimales), `lastDay` y `sources` (`plan`/`carrera`/`partido`/`importado`, de más a menos).
  - `summary` es una frase: «Más cargado: glúteo e isquios.», «Descansado: ningún músculo cargado.» o «Sin datos todavía.».
  - `skipped` cuenta lo que no se pudo pasar a carga: un ejercicio sin músculos o un cardio sin duración.
  - También exporta `setsFromQty`, `effortFactor`, `timedSets`, `levelFor` y `protocolMuscles`.
  - Las fechas usan `daysBetweenIso` de `lib/run-analysis.ts` (reutilizado, no copiado).
- `lib/plan-data/protocols.json`: campo `muscles` en los 52 protocolos. Quitando `muscles`, cada protocolo es idéntico al de HEAD (comprobado con un script). Se mantiene el formato del archivo: 2 espacios y CRLF, que es el mismo que escribe `db/set-protocol-videos.ts`, y ese script conserva las claves que no conoce.
  - Reparto: 8 `ninguno` (movilidad y sauna), 8 `activacion`, 36 `fuerza`.
- `lib/types.ts`: solo `import type { ExerciseMuscles }` y `muscles?: ExerciseMuscles` en `Protocol`.
- `scripts/verify-fatigue.ts` (nuevo): 60 asserts con las cifras calculadas a mano en comentarios. Comprueba las series de los 52 `qty` contra una tabla escrita a mano.

## Comprobaciones (salida real)

- `npx tsx scripts/verify-fatigue.ts` → `verify-fatigue: 60 ok, 0 fallos`, exit 0.
- Mutación `DAILY_RETAIN` 0,63 → 0,6: `55 ok, 5 fallos` (caída a 1, 2 y 4 días, «sin RPE (ayer)» y «partido hace 2 días»).
- Mutación `FULL_SETS` 15 → 10: `59 ok, 1 fallos` («6 series = 40 %»). El archivo se restauró después (comprobado con `cmp`).
- `npx tsc --noEmit` → exit 0.
- `npm run plan:parity`: la salida completa es idéntica a la de antes del cambio (comparada con `cmp`). Ya salía **exit 1, `193/282 iguales`** antes de tocar nada (primera diferencia el 2026-07-27, que no es de este paso). «Sale igual que antes» se cumple, pero no sale en verde.
- Cubre todo lo que pide el criterio:
  - `""` → 1, `8 reps` → 1, `3×5 m · 1 serie` → 1, `2×8 reps` → 2, `hip-thrust-barra` → 3, `/ pierna` sin duplicar.
  - El `qty` del bloque manda sobre el del protocolo.
  - Caída a 1, 2 y 4 días; principal y secundario.
  - RPE 4, 7, 10 y sin dato.
  - El calentamiento importado no suma, ni la movilidad ni la sauna.
  - Un día con importado no suma el plan pero sí el partido.
  - Hoy sin registro no suma y con registro sí; el futuro no suma.
  - Carrera de 50 min a RPE 4 = 3,33; partido sin RPE = 10,5 (directo y dentro del cálculo).
  - Tope 100; sin datos → `sin_datos` y «Sin datos todavía.».

## Decisiones tomadas (para el paso 4 y para Adrián)

- **RPE del partido:** si el diario de ese día tiene RPE, el partido usa 90 min × ese RPE. Sin RPE, usa 7.
- **Qué es «día con entreno de fuerza importado»:** cualquier serie importada que no sea cardio, también una sin emparejar. Strong y Hevy son de gimnasio.
- **Cardio importado:** usa los músculos de su ejercicio, con minutos × RPE ÷ 60.
- **«Hay datos»:** cuenta si dentro de la ventana hay algún diario con RPE, carrera, serie importada o día de plan que cuente (pasado, o hoy con registro). Un plan con solo movilidad sale «Descansado», no «Sin datos».
- **Entrada de series importadas:** `{ date, muscles | null, warmup, rpe, seconds }`. El paso 4 la monta desde `workout_sets` + catálogo: `warmup` = `set_type` de calentamiento y `date` = día de `started_at`.
- **Músculos de los protocolos:** asignados por mí a partir del nombre y la descripción. Los más discutibles:
  - Todos los hip thrust tienen glúteo e isquios como principales, porque son la familia «fuerza-isquios».
  - `campo-reloj-arena` es fuerza: principales isquios y cuádriceps, secundarios glúteo, gemelo y aductores.
  - Oso y bicho muerto son fuerza de abdomen.
  - `md2-puente-gluteo-medio-elastico` es activación, porque su descripción dice «no fatiga».

  Se cambian editando solo el JSON.

## Rondas

- Intensidad: G2
- Árbitros: 2 · bloqueantes: 1 cerrado / 0 abiertos. El 1.º dio 1 bloqueante: un protocolo sin músculos y un cardio sin duración sumaban 0 en silencio y salían «Descansado». Se arregló con `skipped` y 4 asserts. El 2.º respondió PASA. El 1.º también marcó, como nota menor, un espacio perdido en `lib/types.ts:3`; está corregido.
- Listón: ✔ cálculo puro sin BD ni hora · ✔ constantes con nombre en un archivo · ✔ un dato que falta no se esconde (`skipped`, RPE nulo ≠ 0) · ✔ cifras a mano · ✔ reglas 1–5 tal cual
- Criterio de hecho: ✔ todo (`plan:parity` sale idéntico a antes; antes ya salía exit 1 con 193/282)

## Duda

- `git status --porcelain` cambió entre el antes y el después del árbitro 2: apareció `?? scripts/fixtures/`. Es del worker del paso 2, que lo tiene permitido; el árbitro no podía escribir. Mis 5 archivos tenían el mismo hash antes y después. No se deshizo nada.

## Recomendación

- Ninguna que bloquee. Para el paso 4: mostrar `skipped` en la vista del entrenador cuando sea > 0, por ejemplo «3 ejercicios sin músculos no cuentan».

## Bloquea a Adrián

- no
