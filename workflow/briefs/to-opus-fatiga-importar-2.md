# Brief · fatiga-importar-2 · pulir la pantalla de importar (rebrief 1 de 2 del paso 5)

> Lee este brief entero con `Read` usando `offset`/`limit`: un plugin recorta las lecturas largas.

El paso 5 funciona y el servidor está aceptado (tu predecesor: `workflow/briefs/from-opus-fatiga-importar.md`). Solo falta pulir la pantalla. Nada de rediseño ni de cambios en rutas, datos o middleware.

## Archivos SÍ
- `app/a/[id]/historial/historial-client.tsx`
- `app/styles/historial.css`

## Archivos NO
Todo lo demás. Otro worker escribe AHORA en `app/a/[id]/muscle-map.tsx`, `home-client.tsx`, `page.tsx`, `app/styles/muscles.css` y `lib/training/body-paths.ts`. Tampoco `middleware.ts`, `lib/training/**`, `app/api/**`, `db/**`, `.env*`, `.tmp-verify/`, `workflow/rd/`, `workflow/inbox/`, `.claude/`, `page-1440.png`.

## Qué cambiar
1. **Archivo sin nada nuevo.** Si todos los entrenos ya estaban, hoy sigue pidiendo kg/lb, sigue pidiendo emparejar y enseña «Guardar 0 entrenos» apagado. En ese caso: el resumen, el aviso «Todos los entrenos de este archivo ya estaban…» y un solo botón para volver a elegir archivo. Sin unidad, sin emparejar y sin botón de guardar.
2. **Desplegables que no lo parecen.** «1 fila no entra» y «2 ejercicios reconocidos» son `<details>` sin señal de que se abren. Ponles la misma flecha que ya tienen los entrenos (`.hist-workout-sum::after`), compartiendo la regla en vez de copiarla, y ajusta el hueco para que no parezcan tarjetas medio vacías (≥ 44 px de toque).
3. **Fechas del resumen sin hora.** «Del 1 dic 2026 · 18:30 al 3 dic 2026 · 07:15» → «Del 1 dic 2026 al 3 dic 2026»; si es el mismo día, solo esa fecha.
4. **Quién mira.** Con `athleteName` (entrenador) los textos no pueden decir «tus entrenos» ni «tu historial». Entrenador: «Pide al deportista el CSV que exporta su app (Strong: … Hevy: …) y súbelo aquí. Antes de guardar verás lo que entra.» y «Aún no hay entrenos. Importa su historial de Strong o Hevy arriba.».
5. **Aire.** El aviso verde «Guardados N entrenos nuevos» queda pegado al botón «Elegir archivo CSV»: sepáralo con un token de espacio. Igual con el error de archivo, si le pasa.
6. **Serie legible.** «70 kg × 8 RPE 8» → «70 kg × 8 · RPE 8».

Solo tokens ya existentes; ningún color ni tamaño suelto.

## Entorno
- Hay un servidor de PRUEBA del master en `http://localhost:3010` con recarga automática: úsalo. No lo pares, no arranques otro y no toques el 3000.
- `.env.local` apunta a PRODUCCIÓN: no ejecutes nada que conecte a la base fuera de ese servidor. Claves de prueba en `.env.prueba.local`: no las imprimas ni las copies al informe.
- Importa solo en la cuenta de **Nora** (`running@prueba.optimo.test`) y con los CSV inventados de `scripts/fixtures/workout-import/`. Al acabar, quita tus importaciones desde la propia pantalla: el otro worker está mirando los mapas de las otras cuentas. Nora debe quedar con 0 importaciones.
- Para capturas puedes usar `C:\Users\SISTELIN\AppData\Local\Temp\claude\s\225691566126\scratchpad\shots\lib.mjs` (`login(browser, who, width)`); guarda en la subcarpeta `importar2\` de ahí, nunca en el repo.
- No hagas `next build`. Si `tsconfig.json` o `next-env.d.ts` salen cambiados, déjalos: los restaura el master.
- Sin commit, sin push, sin dependencias nuevas.

## Criterio de hecho (pega la salida real)
- `npx tsc --noEmit` exit 0 (si falla solo por archivos del otro worker, dilo y nombra el archivo).
- A 375 y 1440, capturas miradas por ti de: vista previa con algo nuevo, vista previa con todo repetido, recién guardado, y vacío como entrenador. Sin scroll lateral (`scrollWidth <= clientWidth`) y 0 errores de JS.
- En el DOM con todo repetido: 0 selectores de unidad, 0 `select` de emparejar, 0 botones «Guardar…».
- Los dos desplegables se abren con teclado (Enter) y muestran su flecha.
- Como entrenador, la página no contiene «tus entrenos» ni «tu historial».
- El flujo entero sigue funcionando: elegir → vista previa → kg → guardar → aparece → quitar → desaparece.

## Informe
`workflow/briefs/from-opus-fatiga-importar-2.md`: qué cambió, salida de cada comprobación, rutas de las capturas, dudas. Corto.
