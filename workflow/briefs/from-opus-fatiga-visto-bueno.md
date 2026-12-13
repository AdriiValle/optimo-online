# from: visto bueno del plan fatiga + importar

- Hecho: si
- Qué cambió: `workflow/briefs/plan-fatiga-import.md` (reescrito con anclas `archivo:línea`, condiciones en los Criterios de hecho y 2 entradas quitadas). Este `from`. Nada de código, BD ni ramas Neon.

## Votos

| Lente | Voto | Lo que lo mata (top 3) |
|---|---|---|
| Alcance | OK SI | 1) entradas en Ajustes y en el alta del panel: el alta se cierra sola (`app/panel/create-form.tsx:52-53`), habría que inventar un estado de éxito → **quitadas**, un solo enlace «Historial de entrenos» en la tarjeta del mapa para los dos roles 2) el `qty` que cuenta es el del bloque (`lib/plan.ts:181`, `qtyOverride`), no el del protocolo 3) los `to-opus-fatiga-*.md` ya escritos no llevan estos cambios |
| Riesgo técnico/datos | OK SI | 1) `db/env.ts:14` y Next cargan `.env.local` (producción) para la variable que falte: migrar/sembrar/arrancar con solo `DATABASE_URL` de prueba manda `DATABASE_URL_UNPOOLED` (la de `db:migrate`, `lib/db.ts:25`) a **producción** → las dos URL obligatorias y guarda que se niega 2) `npm run build` sin `NEXT_DIST_DIR` escribe en `.next` y rompe el `dev` de Adrián en 3001 → carpeta propia por paso + `git diff --quiet tsconfig.json next-env.d.ts` 3) clave por minuto: hay que truncar (no redondear) y `timestamp` sin zona, y no insertar series de entrenos que ya estaban |
| Usuario final | OK SI | 1) con 10 series = 100 % todo sale en rojo (Ricardo 4 de 10 días «Muy cargado», el corredor al día siguiente de una suave también) → **15** 2) «lo planificado cuenta como hecho» solo es honesto si el texto lo dice entero y a la vista → texto literal en el plan y origen «plan (sin confirmar)» para el entrenador 3) el mapa del deportista tiene que ser el de **hoy** y salir también en días sin sesión (`home-client.tsx:793-825`) |

## Cifras (punto b)

Nivel: D descansado · A algo · C cargado · M muy. Fin de cada día, 0,63/día. Músculos de los protocolos supuestos por mí (los fija el paso 1). Sesiones reales de `lib/plan.ts:230-276` y `calendar.ts:410-424`: posterior v2 = glúteo 10, isquios 9, cuádriceps 4; anterior v2 = cuádriceps 9,5, glúteo 4,75; MD+2 (RPE 5) = glúteo 5; partido 90' RPE 7 = 10,5 en cuád./isquios/gemelo.

| Ricardo (cuád · isq · glúteo) | 100 % = 10 | **100 % = 15** |
|---|---|---|
| Dom partido | 100M · 100M · 53C | 70M · 70M · 35A |
| Lun MD+1 | 66C · 66C · 33A | 44C · 44C · 22A |
| Mar MD+2 | 70M · 42C · 71M | 47C · 28A · 47C |
| Mié anterior | 100M · 26A · 92M | 93M · 18A · 61C |
| Jue posterior | 100M · 100M · 100M | 85M · 71M · 100M |
| Vie MD-2 | 89M · 76M · 100M | 59C · 50C · 72M |
| Sáb MD-1 | 56C · 48C · 68C | 37A · 32A · 45C |
| Dom partido | 100M · 100M · 95M | 94M · 90M · 64C |

| Corredor (cuád = gemelo) | 100 % = 10 | **100 % = 15** |
|---|---|---|
| Lun 40' RPE 5 | 33A | 22A |
| Mié 50' RPE 7 series | 72M | 48C |
| Vie 40' RPE 5 | 62C | 41C |
| Dom 90' RPE 6 tirada | 100M | 76M |
| Lun 40' RPE 5 | 100M | 70M |
| Mié 50' RPE 4 | 75M | 50C |

Por qué 15: con 10 una sesión normal (~10 series) ya es el tope y no se distingue de un partido; el mapa satura y se deja de mirar. Con 15 la sesión de gimnasio da «Cargado», partido o tirada larga «Muy cargado», y Ricardo llega al MD-1 en «Algo cargado». El 0,63 se queda: tras el partido baja a «Algo cargado» a las ~72 h, que cuadra.

## Otros puntos del brief

- (a) No miente si el texto lo dice: el plan lleva la frase literal («…aunque no lo hayas hecho…»), visible junto a la figura, y el Criterio del paso 4 lo comprueba.
- (c) La clave no pierde series de entrenos nuevos. Lo que pierde a propósito: cambios en un entreno ya importado (no se actualiza; la vista previa lo dice) y un entreno que vino en dos archivos desaparece si quitas el primero (la confirmación lo dice). Viajes con otra zona horaria dan duplicado, no pérdida.
- (d) Sin archivos en común dentro de cada oleada (tabla al final de Pasos).
- (e) Sin choque: solo existe `device_workouts` (Polar, `db/schema.sql:272`); no hay tabla, tipo ni ruta `workouts`/`historial`.
- (f) Sí lo pisa: `next.config.ts` ya lee `NEXT_DIST_DIR`, pero el plan solo lo ponía al servidor, no al build. Corregido.
- (g) Quitado: `app/ajustes/ajustes-client.tsx` y `app/panel/create-form.tsx`. Aclarado: el cardio no aplica dos veces el RPE.

## Rondas
- Intensidad: G1
- Árbitros: 0 · bloqueantes: 3 cerrados (URL de prod por la variable que falta, build en `.next`, tope 10) / 0 abiertos
- Listón: ✔ banco:informe (votos, cifras con tabla, anclas comprobadas a mano, cambios al plan listados)
- Criterio de hecho: ✔ todo (plan reescrito con anclas y condiciones; `from` con tabla de votos y de cifras; `git status` solo suma estos dos como míos)

- Duda: los briefs de oleada ya escritos (`to-opus-fatiga-calculo/csv/tablas/mapa/importar.md`) son anteriores a esta revisión: llevan el tope 10, las entradas de Ajustes/panel, `build` sin carpeta propia y no piden las dos URL. No los he tocado porque no entraban en mi brief.
- Recomendación: el master los actualiza con el plan antes de lanzar la oleada 1 (o los rehace a partir de él). Lo más grave es el de tablas (riesgo de migrar en producción).
- Bloquea a Adrián: no
