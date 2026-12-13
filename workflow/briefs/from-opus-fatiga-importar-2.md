# From · fatiga-importar-2 · pulir la pantalla de importar

- **Hecho:** sí
- **Qué cambió** (solo los 2 archivos SÍ; sin commit, como pide el brief):
  - `app/a/[id]/historial/historial-client.tsx`
    1. Todo repetido (`fresh === 0`): resumen + aviso «Todos los entrenos… ya estaban» + un solo botón «Elegir otro archivo CSV» que abre el selector. Sin unidad, sin emparejar, sin desplegables, sin Guardar/Cancelar.
    3. `fmtRange()` nuevo: rango por días sin hora; si es el mismo día, solo esa fecha. Se usa en el resumen y también en la fila de «Importaciones», que tenía la misma línea duplicada.
    4. Prop `coach` (= `athleteName !== null`) para el texto de ayuda y el vacío: «Pide al deportista el CSV que exporta su app (Strong: … Hevy: …) y súbelo aquí. Antes de guardar verás lo que entra.» y «Importa su historial…».
    6. `setLine`: el RPE va tras « · » («60 kg × 8 · RPE 7»).
  - `app/styles/historial.css`
    2. `.hist-issues summary` comparte la regla de la flecha con `.hist-workout-sum::after` (mismo selector, sin copiarla) y la rotación con `[open]`; sin marcador nativo; summary de 44 px (`--tap-min`) sin relleno vertical extra en la tarjeta (el hueco va abajo de la lista, `--space-3`). Movimiento reducido incluido.
    5. `.hist-section > .btn ~ [aria-live] .alert { margin-top: var(--space-3) }`: separa del botón el aviso de guardado y el error de archivo.
  - Solo tokens existentes.

## Comprobaciones (salida real)
- `npx tsc --noEmit` → `tsc exit 0`
- Script de Playwright contra `localhost:3010`, cuenta Nora + admin, `strong-clasico.csv` (sale todo `OK`, a 375 y 1440):
  ```
  OK   375 resumen sin hora: "Entrenos | Del 2 mar 2026 al 7 mar 2026 | 4"
  OK   375 desplegable «2 filas no entran · 1 fila entra con algún dato vacío» alto 44 flecha solid matrix(0.707…) → abierto true matrix(-0.707…)
  OK   375 desplegable «4 ejercicios reconocidos» alto 44 flecha solid … → abierto true matrix(-0.707…)
  OK   375 guardado: hueco botón→aviso 12px · Guardados 4 entrenos nuevos.
  OK   375 entrenos aparecen: 4
       series con RPE: ["60 kg × 8 · RPE 7","80,5 kg × 5 · RPE 8","80,5 kg × 5 · RPE 8,5"]
  OK   375 repetido DOM {"unidad":0,"select":0,"guardar":0,"botones":["Elegir otro archivo CSV"]}
  OK   375 «Elegir otro archivo CSV» abre el selector
  OK   375 quitado: 0 entrenos, 0 importaciones
  OK   375 Nora errores JS: 0
  OK   375 entrenador sin «tus entrenos»/«tu historial»
  OK   375 entrenador errores JS: 0
  (y «sin scroll lateral» OK en nuevo/guardado/repetido/entrenador; 1440 idéntico, todo OK)
  ```
  Los desplegables se abren con foco + Enter. Flujo entero: elegir → vista previa → kg → guardar → aparecen 4 → quitar → 0. **Nora queda con 0 importaciones.**
  En una primera pasada salió 1 `pageerror Invalid or unexpected token` en la vista de entrenador a 1440; en la repetición completa salió 0 a las dos anchuras. Lo atribuyo a la recarga en caliente mientras el otro worker guardaba sus archivos (no aparece en el código de esta pantalla).
- Capturas (miradas): `C:\Users\SISTELIN\AppData\Local\Temp\claude\s\225691566126\scratchpad\shots\importar2\` → `nuevo-375.png`, `nuevo-1440.png`, `repetido-375.png`, `repetido-1440.png`, `guardado-375.png`, `guardado-1440.png`, `entrenador-vacio-375.png`, `entrenador-vacio-1440.png`. Script: `run.mjs` en esa misma carpeta. En las capturas de página entera, la cabecera fija sale a media altura: es un efecto de la captura y no un fallo de la página.

## Rondas
- Intensidad: G1
- Árbitros: 0 · bloqueantes: 0 cerrados / 0 abiertos
- Listón: el brief no trae Listón; se mide contra el Criterio de hecho y los 6 puntos de «Qué cambiar» ✔
- Criterio de hecho: ✔ todo

- **Duda:**
- **Recomendación:**
- **Bloquea a Adrián:** no
