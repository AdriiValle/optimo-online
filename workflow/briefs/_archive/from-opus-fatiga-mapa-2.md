# from-opus-fatiga-mapa-2

- Hecho: si
- Sin commit ni push (lo pide el brief). Sin dependencias nuevas. No he tocado `page.tsx`, `tsconfig.json` ni `next-env.d.ts`.

## Qué cambió
- `lib/training/body-paths.ts`: añadida la pieza `hair` de `bodyBack.ts` al final de `BODY.back.base`. Va en coordenadas absolutas, con enteros, desplazada x−724 como el resto, y el comando repetido queda implícito. `head` ya estaba: lo que faltaba era el pelo. Ocupa y 96–209, dentro del `viewBox` (que empieza en 92), así que no he cambiado el `viewBox` y las dos cabezas quedan a la misma altura. Para comprobar el conversor, he pasado el cuello con el mismo script y sale idéntico al trazo que ya existía.
- `app/a/[id]/muscle-map.tsx`:
  - `muscleMapParts` ahora devuelve `{ title, summary, figure, details }`.
  - Título según rol: «Tus músculos hoy» para el deportista y «Músculos hoy» para el entrenador.
  - `summary` es texto plano. Pasarlo como elemento JSX creado en el servidor provocaba el aviso de React «unique key» en la ficha del entrenador.
  - El aviso de estimación va en segunda persona para el deportista y en tercera para el entrenador. En el vacío del entrenador, «aquí verá» pasa a «aquí verás».
  - Deportista: la lista va en un `<details className="nut-details">` cerrado («Ver por músculo»). Reutiliza el plegable que ya existe en la ficha (Nutrición), con objetivo táctil de 46 px y foco con `--focus-ring`. Cada fila muestra el nombre y el nivel en palabra.
  - Entrenador: las filas con `percent === 0` (el porcentaje ya llega redondeado) salen de la lista y se juntan en una última fila «Sin carga reciente: antebrazo, bíceps…». El detalle de series es el tercer hijo de la fila.
- `app/a/[id]/home-client.tsx`: solo `MuscleCard` y el tipo `MuscleMapParts`. El orden queda así: `h2` {title} → `p.mmap-summary` → figuras → `mmap-said` → `details`. Las dos llamadas no cambian: el spread ya pasa las props nuevas.
- `app/styles/muscles.css`:
  - `.mmap-figs` lleva `margin-inline: auto` para centrar la pareja de figuras.
  - `.mmap-list .list-row` pasa a `flex-wrap: wrap; row-gap: 0; align-items: baseline`.
  - `.mmap-sub` lleva `flex-basis: 100%`, así que el detalle baja a su propia línea y ocupa todo el ancho.
  - Solo uso tokens.

## Comprobaciones (salida real)
- `npx tsc --noEmit` → exit 0.
- `npx tsx scripts/verify-fatigue.ts` → `verify-fatigue: 60 ok, 0 fallos`.
- Script `shots\v2\check.mjs` contra :3010, resumido:
```
dep-fuerza 375   scroll 375/375 err 0 |h2 Tus músculos hoy |sum<figs true |centro 0 |details false enter true h 46 outline solid |% false series false |said Isquios: cargado
dep-futbol 375   scroll 375/375 err 0 |h2 Tus músculos hoy |sum<figs true |centro 0 |details false enter true h 46 outline solid |% false series false |said Isquios: cargado
dep-running 375  scroll 375/375 err 0 |h2 Tus músculos hoy |sum<figs true |centro 0 |details false enter true h 46 outline solid |% false series false |said Isquios: muy cargado
admin-futbol 375 scroll 375/375 err 0 |h2 Músculos hoy |sum<figs true |centro 0 |0% 0 |idle Sin carga reciente: antebrazo, bíceps, espalda, lumbar, pecho, trapecio, tríceps |said Isquios: cargado |nota ...en su plan...
dep-fuerza 1440  scroll 1440/1440 err 0 |h2 Tus músculos hoy |sum<figs true |centro 0 |details false enter true h 46 outline solid |% false series false |said Isquios: cargado
dep-futbol 1440  scroll 1440/1440 err 0 |h2 Tus músculos hoy |sum<figs true |centro 0 |details false enter true h 46 outline solid |% false series false |said Isquios: cargado
dep-running 1440 scroll 1440/1440 err 0 |h2 Tus músculos hoy |sum<figs true |centro 0 |details false enter true h 46 outline solid |% false series false |said Isquios: muy cargado
admin-futbol 1440 scroll 1440/1440 err 0 |h2 Músculos hoy |sum<figs true |centro 0 |0% 0 |idle Sin carga reciente: ... |said Isquios: cargado |nota ...en su plan...
```
  Leyenda de la salida:
  - `centro`: px entre el centro de `.mmap-figs` y el de la tarjeta.
  - `enter`: `<details>` abierto tras enfocar el `summary` y pulsar Enter.
  - `%` / `series`: si el HTML del deportista contiene porcentajes o «series equiv.».
  - `said`: el texto de `mmap-said` tras tocar isquios. El toque se simula con `dispatchEvent` sobre el trazo, porque un clic en el centro del recuadro puede caer en un hueco del dibujo.
- Capturas, todas miradas: `C:\Users\SISTELIN\AppData\Local\Temp\claude\s\225691566126\scratchpad\shots\v2\`.
  - Por rol y ancho: `dep-{fuerza,futbol,running}-{375,1440}.png` y `admin-futbol-{375,1440}.png`.
  - Cabeza ampliada: `cabeza-espalda-375.png`. La figura de espaldas ya tiene cabeza.
  - En las capturas de la tarjeta se cuelan la cabecera y la barra de pestañas fijas. Es un efecto de la captura por elemento, no del layout.

## Rondas
- Intensidad: G1
- Árbitros: 0 · bloqueantes: 1 cerrados / 0 abiertos (el aviso React «unique key» en la ficha del entrenador, que apareció con mi cambio, quedó resuelto)
- Listón: el brief no fija uno, así que mido contra el Criterio de hecho.
- Criterio de hecho: ✔ todo

- Duda: punto 7. A 375 px el detalle del entrenador ya ocupa todo el ancho, debajo del nombre y el porcentaje, pero «9 series equiv. · último: ayer · partido, plan (sin confirmar)» sigue partiéndose en 2 líneas (antes eran 2-3). No cabe en ~310 px con letra Footnote. A 1440 cabe en una línea.
- Recomendación: dejarlo así. Si se quiere en una línea, acortar «plan (sin confirmar)» a «plan» y explicarlo una sola vez en la nota de la tarjeta. Es un cambio de texto: lo decide el master.
- Bloquea a Adrián: no
