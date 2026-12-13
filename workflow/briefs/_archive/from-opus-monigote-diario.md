# De Opus: monigote en Molestias del diario

**Hecho: si**

## Que cambio
**Parte A: se quita el mapa de carga.**
- Fuera: `lib/training/{fatigue,load-queries,muscles,body-paths}.ts`, `scripts/verify-fatigue.ts`, `app/a/[id]/muscle-map.tsx`, `app/styles/muscles.css`.
- Vuelven a como estaban en 52c98ae: `lib/plan-data/protocols.json` y `lib/types.ts`.

**Parte B: monigote opcional dentro de «Molestias».**
- `lib/body-paths.ts` (nuevo, generado; conserva la nota MIT): siluetas de frente y de espaldas, con zonas que incluyen rodilla, tobillo, pie y cuello.
- `lib/body-marks.ts` (nuevo): lee y escribe las líneas `Molestia: …` / `Cargado: …` del texto, que es la única fuente.
  - No distingue tildes.
  - Respeta el resto del texto libre.
- `scripts/verify-body-marks.ts` (nuevo): 26 asserts.
- `app/a/[id]/molestias-field.tsx` (nuevo):
  - Desplegable «Marcar en el cuerpo (opcional)» con dos vistas: de frente y de espaldas.
  - Al tocar una zona se elige «Molestia», «Cargado» o «Quitar», y la lista de marcadas aparece debajo del texto.
  - Con teclado: las zonas se recorren con Tab y Enter pasa el foco a los botones.
  - Las zonas pequeñas (pie, tobillo, trapecio, bíceps, aductores) llevan debajo un área de toque más ancha.
- `app/styles/body-marks.css` (nuevo) e `@import` en `app/globals.css`.
- `app/a/[id]/home-client.tsx`: el textarea de Molestias pasa a ser `MolestiasField` (prop `body`).
- `app/a/[id]/page.tsx`: los trazos salen del servidor (`BODY`) solo para deportistas que no son de running y no son admin.
- `app/styles/admin.css`: `white-space: pre-line` en las molestias de Análisis, para que cada línea se vea aparte.

**No se tocó:** `db/schema.sql`, `app/api/**`, `run-log.tsx`, `middleware.ts`, `package.json` ni `.env*`.

**Sin commit:** el brief dice «Sin commit ni push» y eso manda sobre la orden general de commitear.

## Salidas
- **grep** `fatigue|fatiga|carga por músculo|series equiv|Músculos hoy` en app lib scripts: 3 coincidencias, ninguna es un resto de la función.
  - `lib/plan-data/calendar.ts:415` («poca fatiga, sin agujetas»).
  - `lib/plan-data/protocols.json:106` y `:231`: textos de ejercicios («riesgo de fatiga», «no fatiga ni deja agujetas»).
  - Las tres ya estaban en 52c98ae, antes del mapa.
- **`git diff 52c98ae --stat -- app lib db`:**
  - `home-client.tsx` 23, `page.tsx` 2, `globals.css` 1, `admin.css` 3, `db/rollback/2026-12-12-entrenos.sql` 12, `db/seed-prueba.ts` 171.
  - `db/schema.sql` no cambia.
  - Nuevos sin seguimiento: `molestias-field.tsx`, `body-marks.css`, `lib/body-marks.ts`, `lib/body-paths.ts` y `scripts/verify-body-marks.ts`.
- **tsc:** exit 0.
- **Prueba:** «26 asserts OK, 0 fallidos».
- **Build** (`NEXT_DIST_DIR=.next-b9`): exit 0 y «Compiled successfully».
  - Solo los avisos de bcryptjs en Edge, que ya estaban.
  - `/a/[id]`: 28.2 kB; First Load JS 165 kB.
- **Peso:**
  - JS añadido en el cliente (molestias-field + body-marks): 4,8 KB minificado, 2,1 KB gzip.
  - Los trazos no van en el JS: 0 chunks de `static/` contienen un fragmento de trazo.
  - Los trazos viajan en el payload RSC, solo a deportistas que no son de running: unos 39 KB, 15 KB gzip.
  - CSS: 2,5 KB.
- **E2E en 3010** (Playwright, toques reales con hasTouch a 375 y clic a 1440): 98/98, «TODO OK».
  - `fuerza` y `futbol`: marcar, cambiar, quitar, guardar, recargar y que siga; texto libre intacto; cambiar de día pinta el de ese día.
  - Lados correctos: de frente, la rodilla izquierda queda a la derecha de la pantalla; de espaldas, el isquio derecho queda a la derecha.
  - Teclado: Tab llega a las zonas, Enter lleva el foco a «Molestia» y el aria-label lee, por ejemplo, «Cuello, cargado».
  - Botones de al menos 44 px.
  - Guardar sin abrir el monigote funciona igual que antes.
  - `running`: sin monigote y su registro igual.
  - Admin en la ficha de Marco: Análisis lee las molestias, cada línea aparte, y no hay mapa de carga.
  - 0 errores de consola y sin scroll lateral.
- **Datos:**
  - Marco (`futbol`) queda hoy con «Molestia: rodilla izquierda, isquio derecho» y «Cargado: gemelo izquierdo».
  - `fuerza` queda hoy vacío.
  - El 6 de diciembre de `futbol`, que pisó la prueba, se devolvió a los valores del seed (rpe 9, sueño 7,5 h, calidad 7).
- **Limpieza:** servidor parado, `.next-3010` y `.next-b9` borrados, y `git checkout -- tsconfig.json next-env.d.ts` hecho.

## Capturas
Todas en `C:\Users\SISTELIN\AppData\Local\Temp\claude\s\225691566126\scratchpad\shots\monigote\`, y todas miradas:
- `marcado-375.png`: limpia, monigote abierto y marcado.
- `marcado-375-espalda.png`.
- `elegir-375.png` y `elegir-1440.png`.
- `fuerza-375/1440-pagina.png` y `futbol-375/1440-pagina.png`.
- `running-375/1440.png`.
- `admin-marco-375/1440.png`.

## Rondas
- Intensidad: G1
- Árbitros: 0 · bloqueantes: 3 cerrados / 0 abiertos
  1. Tras Enter con teclado, el foco a veces se quedaba en la zona: se arregló con un efecto.
  2. Los botones de vista medían 40 px: ahora miden 44.
  3. El pie de espaldas medía 9 px a 375: ahora lleva debajo un área de toque ancha.
- Listón: el brief no trae Listón; se midió contra el Criterio de hecho. ✔ todo
- Criterio de hecho: ✔ todo. El grep da 3 coincidencias, pero son la palabra «fatiga» en textos de ejercicios que ya estaban en 52c98ae, no restos de la función.

## Duda
1. Fallo que ya estaba, no tocado porque cae fuera del brief:
   - Un deportista de `futbol` sin plan hoy abre el diario en el día del partido (6 de diciembre).
   - El servidor solo precarga el diario de hoy, así que ese día se pinta vacío aunque tenga datos guardados.
   - Al guardar se pisan esos datos.

## Recomendacion
Brief aparte, pequeño: si el día inicial no es hoy, el cliente pide el diario de ese día (o el servidor lo precarga). Afecta a cualquier campo del diario, no solo a Molestias.

## Bloquea a Adrian
no
