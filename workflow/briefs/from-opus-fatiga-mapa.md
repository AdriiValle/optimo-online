# from-opus-fatiga-mapa: paso 4 «Mapa en la ficha»

**Hecho: sí.** Sin commit, como pide el brief. La rama es `dev`.

## Qué cambió

- `lib/training/load-queries.ts` (nuevo): `loadFatigueInput(ctx, athleteId, today)`. Lee los planes, diarios y carreras de los últimos 10 días en una transacción. En otra, en paralelo, lee las series importadas (`workout_sets` + `workouts`). Si salta `42P01` (tablas de entrenos inexistentes) devuelve `null`: la ficha abre y la tarjeta no sale. Cualquier otro error sube.
- `lib/training/body-paths.ts` (nuevo): trazos de frente y espalda sacados de react-native-body-highlighter (MIT, aviso de licencia en la cabecera), con coordenadas redondeadas. Cubre los 15 músculos de `muscles.ts`. Lo usa solo el servidor.
- `app/a/[id]/muscle-map.tsx` (nuevo, de servidor): `muscleMapParts()` devuelve `{figure, details}`. Incluye:
  - las dos figuras (`svg aria-hidden`, cada músculo con `data-say="Glúteo: cargado"`);
  - la frase resumen y la leyenda de 4 niveles en palabras;
  - la lista «Carga por músculo»: visible para el admin (%, series equiv., último día, origen, con el plan como «plan (sin confirmar)»), `sr-only` para el deportista;
  - el aviso de series sin músculos (solo admin, si `skipped > 0`), el texto de estimación literal y el enlace «Historial de entrenos»;
  - el estado vacío con «¿Vienes de Strong o Hevy? Importa tu historial».
- `app/a/[id]/page.tsx`: una lectura más en el `Promise.all` (`loadFatigueInput(ctx, id, historyTo)`), `computeFatigue` en el servidor y la prop `muscleMap`.
- `app/a/[id]/home-client.tsx`: `MuscleCard`, que pinta la tarjeta «Hoy», el toque (lee `data-say` del trazo tocado) y un `aria-live`. El deportista la ve en «Entreno», bajo la sesión, haya sesión o no. El admin la ve arriba del todo en «Análisis».
- `app/styles/muscles.css` (nuevo): solo tokens, sin hex. Los niveles son mezclas de `--warn`/`--danger` con `--surface`. Hay reglas para `prefers-contrast` y `reduced-motion`.

## Pruebas (salida real)

Todo se probó en el servidor propio de 3010 (`npm run dev:prueba`, BD `ep-nameless-cloud-b9j9qwrj`), entrando con las cuentas de `db/seed-prueba.ts`. Para ver carga importada metí 2 entrenos en Lucía (hace 1 y 3 días, con 1 calentamiento y 1 serie sin emparejar) y los borré al final.

Capturas con Playwright (3 deportistas × admin/deportista × 375/1440), con un clic de ratón real sobre el glúteo:
```
admin-lucia@375 scroll 375/375 errores 0 lista 15 (list-group mmap-list) svgOculto true toque «Glúteo: cargado» enlace rgb(29, 29, 31)
admin-lucia@1440 scroll 1440/1440 errores 0 lista 15 (list-group mmap-list) svgOculto true toque «Glúteo: cargado» enlace rgb(29, 29, 31)
admin-marco@375 scroll 375/375 errores 0 lista 15 (list-group mmap-list) svgOculto true toque «Glúteo: cargado» enlace rgb(29, 29, 31)
admin-marco@1440 scroll 1440/1440 errores 0 lista 15 (list-group mmap-list) svgOculto true toque «Glúteo: cargado» enlace rgb(29, 29, 31)
admin-nora@375 scroll 375/375 errores 0 lista 15 (list-group mmap-list) svgOculto true toque «Glúteo: cargado» enlace rgb(29, 29, 31)
admin-nora@1440 scroll 1440/1440 errores 0 lista 15 (list-group mmap-list) svgOculto true toque «Glúteo: cargado» enlace rgb(29, 29, 31)
dep-lucia@375 scroll 375/375 errores 0 lista 15 (sr-only) svgOculto true toque «Glúteo: cargado» enlace rgb(29, 29, 31)
dep-lucia@1440 scroll 1440/1440 errores 0 lista 15 (sr-only) svgOculto true toque «Glúteo: cargado» enlace rgb(29, 29, 31)
dep-marco@375 scroll 375/375 errores 0 lista 15 (sr-only) svgOculto true toque «Glúteo: cargado» enlace rgb(29, 29, 31)
dep-marco@1440 scroll 1440/1440 errores 0 lista 15 (sr-only) svgOculto true toque «Glúteo: cargado» enlace rgb(29, 29, 31)
dep-nora@375 scroll 375/375 errores 0 lista 15 (sr-only) svgOculto true toque «Glúteo: cargado» enlace rgb(29, 29, 31)
dep-nora@1440 scroll 1440/1440 errores 0 lista 15 (sr-only) svgOculto true toque «Glúteo: cargado» enlace rgb(29, 29, 31)
```
El enlace sale en `rgb(29,29,31)` y es correcto: en `tokens.css`, `--accent-text` vale `#1D1D1F` (el acento de la marca es negro). Las capturas están en el scratchpad de la sesión, no en el repo.

Vacío: los 3 deportistas de prueba tienen datos, así que lo rendericé en el servidor con una entrada vacía (`renderToStaticMarkup`):
```
deportista figura: null
 <div class="mmap-empty" role="status"><strong>Sin datos todavía</strong><span>Cuando tengas plan, carreras o entrenos importados, aquí verás qué músculos llevas cargados.</span><a class="btn btn--tinted" href="/a/x/historial">¿Vienes de Strong o Hevy? Importa tu historial</a></div>
admin figura: null
 <div class="mmap-empty" role="status"><strong>Sin datos todavía</strong><span>Cuando tenga plan, carreras o entrenos importados, aquí verá qué músculos lleva cargados.</span><a class="btn btn--tinted" href="/a/x/historial">¿Vienes de Strong o Hevy? Importa tu historial</a></div>
```

Peso:
- **JS de cliente añadido:** solo `MuscleCard`, unos 0,44 KB gzip (731 B en bruto dentro de `.next-b4/static/chunks/app/a/[id]/page-a338cdcee54de4c3.js`). `grep -c mmap-base` en ese chunk da `0`: los trazos no van en el JS.
- **Datos RSC en línea** (`self.__next_f`): `payload total gzip 33511, sin mapa 22149`, es decir unos 11,4 KB gzip.
- **Total que llega en scripts:** unos 11,8 KB gzip, por debajo de 15 KB.
- **Marcado HTML de la figura:** otros 13,7 KB gzip. No es JS.

Build y tipos:
```
NEXT_DIST_DIR=.next-b4 (con dev-prueba) next build → ✓ Compiled successfully · ƒ /a/[id]  26.7 kB  164 kB · exit 0
  (el único aviso es el de siempre: bcryptjs/crypto en Edge Runtime, no es mío)
npx tsc --noEmit → tsc exit=0   (antes y después de restaurar tsconfig)
git diff --quiet -- tsconfig.json next-env.d.ts → antes: 1 · git checkout -- … · después: 0 · tras tsc: 0
```

Accesibilidad:
- El nivel siempre va también en palabras: en el toque, la leyenda, la lista y el resumen. El color nunca va solo.
- El lector de pantalla oye la lista «Carga por músculo» (15 elementos). Los `svg` van `aria-hidden` y el toque se anuncia con `aria-live="polite"`.
- Contraste del texto (tokens): `--label` `#1D1D1F` sobre `#FFF` ≈ 16,8:1; `--label-secondary` `#6E6E73` ≈ 5,1:1. Los dos pasan AA. Las manchas de color de la figura son decorativas: el dato va en texto.

Limpieza:
- `lucia.mjs clean` → `borrados 2`, 0 series huérfanas, `workouts` vacía.
- Servidor de 3010 parado (procesos 3200/26440/23344/7664) → `3010 libre`. No toqué el 3011 de otro worker.

## Rondas
- Intensidad: G2
- Árbitros: 2 · bloqueantes: 1 cerrados / 0 abiertos (el 1.º encontró `tsconfig.json` y `next-env.d.ts` sucios por los builds; restaurados con `git checkout`; el 2.º respondió PASA. Ninguno de los dos cambió el disco: `git status --porcelain` igual antes y después)
- Listón: ✔ tokens del design-system sin hex, componentes de la casa (`card`, `list-group`/`list-row`, `btn--plain`/`btn--tinted`, `sr-only`), textos en español cortos · ✘ ninguno
- Criterio de hecho: ✔ todo

## Duda

1. El aviso de omitidos dice «N series sin músculos no cuentan», no «ejercicios». `skipped` cuenta series o bloques, no ejercicios, y decir «ejercicios» daría un número falso.
2. La tarjeta del entrenador se titula «Hoy» igual que la del deportista; el brief dice «lo mismo + lista».
3. Quien usa solo el teclado y ve la pantalla no puede «tocar» un músculo. El deportista tiene el resumen y la lista solo para lector de pantalla; el admin ve la lista completa. El criterio queda cumplido, pero la lista no se ve en el panel del deportista.
4. Nora (running) sale con glúteo «cargado» por las carreras. Es la regla de `fatigue.ts`, que no he tocado.

## Recomendación

1. Dejar «series».
2. Dejar «Hoy».
3. Si se quiere, en un paso futuro, un `<details>` «Ver por músculo» visible para el deportista. No lo hago porque no está en el brief.
4. Nada.

## Bloquea a Adrián
No.

Decidí medir el «JS añadido» como bundle de cliente + datos RSC en línea, porque los trazos viajan en el payload aunque no estén en el chunk. Decidí verificar el vacío con un render estático porque no podía vaciar a ningún deportista de prueba sin tocar datos del paso 5.
