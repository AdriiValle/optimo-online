# Brief · fatiga-mapa-2 · correcciones del mapa de músculos (rebrief 1 de 2 del paso 4)

El mapa funciona (tu predecesor: `workflow/briefs/from-opus-fatiga-mapa.md`). El master lo ha mirado en 375 y 1440 con las cuatro cuentas de prueba y pide estos arreglos. Nada más: ni cálculo, ni consultas, ni rediseño.

> Lee este brief entero con `Read` usando `offset`/`limit`: un plugin recorta las lecturas largas.
> El otro worker (importar) ya terminó: no toques sus archivos igualmente.

## Archivos SÍ
- `app/a/[id]/muscle-map.tsx`
- `app/a/[id]/home-client.tsx` (solo la tarjeta `MuscleCard`, líneas ~280-300, y sus dos llamadas)
- `app/a/[id]/page.tsx` (solo si hace falta para pasar una prop)
- `app/styles/muscles.css`
- `lib/training/body-paths.ts` (solo `BODY.back.base`)

## Archivos NO
Otro worker escribe AHORA en `lib/training/workouts.ts`, `app/api/athletes/[id]/workouts/**`, `app/a/[id]/historial/**` y `app/styles/historial.css`: no los abras para escribir. Tampoco `lib/training/fatigue.ts`, `load-queries.ts`, `db/**`, `scripts/**`, `package.json`, `.env*`, `.tmp-verify/`, `workflow/rd/`, `workflow/inbox/`, `.claude/`, `page-1440.png`.

## Qué cambiar
1. **Título.** «Hoy» no dice qué es. Deportista: «Tus músculos hoy». Entrenador: «Músculos hoy». Sigue siendo el `h2` con `id="mmap-title"`.
2. **Orden.** Título → frase resumen (`mmap-summary`, «Más cargado: …») → figuras → «Toca un músculo…» (`mmap-said`) → leyenda → lista → aviso → enlace «Historial de entrenos». La frase clave se lee antes que el dibujo.
3. **Cabeza de la espalda.** La figura de espaldas sale sin cabeza (solo orejas y cuello). En el original hay una pieza `hair` (y `head`) en `C:\Users\SISTELIN\AppData\Local\Temp\claude\s\225691566126\scratchpad\body\bodyBack.ts`: métela en `BODY.back.base` con el mismo tratamiento (absolutas, enteros). Si el `viewBox` la corta, ajústalo y comprueba que las dos figuras siguen a la misma altura.
4. **Centrado.** En escritorio la pareja de figuras queda pegada a la izquierda. Céntrala en la tarjeta, con la leyenda y el resto del texto alineados como ahora.
5. **Deportista: lista visible a demanda.** Hoy es `sr-only`. Pásala a un `<details>` nativo «Ver por músculo», cerrado por defecto, con nombre y nivel en palabra (sin porcentajes ni series). Objetivo táctil ≥ 44 px, foco visible. Antes mira si la ficha ya tiene un patrón de desplegable y úsalo.
6. **Entrenador: lista más corta.** Los músculos sin carga o que redondean a 0 % no llevan fila propia: van juntos en una última línea «Sin carga reciente: antebrazo, bíceps, espalda…». Los demás siguen como están.
7. **Entrenador: texto sin partir.** A 375 px el detalle («9 series equiv. · último: ayer · partido, plan (sin confirmar)») se rompe en 2-3 líneas porque comparte columna con el porcentaje. Que el detalle ocupe el ancho entero de la fila, debajo del nombre y el porcentaje.
8. **Textos según quién mira.** El aviso dice «tu plan… aunque no lo hayas hecho… lo que haces»: es para el deportista. Para el entrenador, en tercera persona («su plan… aunque no lo haya hecho… lo que hace fuera de aquí»). En el vacío del entrenador, «aquí verá» → «aquí verás».

Solo tokens de `app/globals.css`/`muscles.css`; ningún color, sombra ni tamaño sueltos.

## Entorno
- Ya hay un servidor de PRUEBA del master en `http://localhost:3010` con recarga automática: úsalo. No lo pares, no arranques otro y no toques el 3000 ni el 3011.
- `.env.local` apunta a PRODUCCIÓN. No ejecutes nada que conecte a la base fuera de ese servidor. Claves de las cuentas de prueba en `.env.prueba.local`: no las imprimas ni las copies al informe.
- Capturas: reutiliza `lib.mjs`, `mapa.mjs` y `admin.mjs` de `C:\Users\SISTELIN\AppData\Local\Temp\claude\s\225691566126\scratchpad\shots\`; guarda las tuyas en una subcarpeta `v2\` de ahí, nunca en el repo.
- Build: `NEXT_DIST_DIR=.next-b4`. Si `tsconfig.json` o `next-env.d.ts` ya estaban cambiados por el servidor en marcha, déjalos: los restaura el master al final.
- Sin commit, sin push, sin dependencias nuevas.

## Criterio de hecho (pega la salida real)
- `npx tsc --noEmit` exit 0 (si falla solo por archivos del otro worker, dilo y nombra el archivo).
- `npx tsx scripts/verify-fatigue.ts` → 60 ok, 0 fallos.
- Deportista (fuerza, futbol, running) y entrenador (ficha de futbol) a 375 y 1440: sin scroll lateral (`scrollWidth <= clientWidth`), 0 errores de consola, y captura mirada por ti.
- En el DOM: el `h2` correcto por rol; `mmap-summary` antes que `mmap-figs`; el centro de `mmap-figs` a ±2 px del centro de la tarjeta a 1440; `<details>` cerrado al cargar y abre con teclado (Enter) para el deportista; ninguna fila «0 %» en la lista del entrenador y sí la línea «Sin carga reciente».
- La figura de espaldas tiene cabeza (captura ampliada).
- Tocar un músculo sigue diciendo su estado en `mmap-said`.
- El HTML del deportista no contiene porcentajes ni «series equiv.».

## Informe
`workflow/briefs/from-opus-fatiga-mapa-2.md`: qué cambió por archivo, salida de cada comprobación, rutas de las capturas, dudas. Corto.
