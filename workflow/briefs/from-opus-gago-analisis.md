# from-opus-gago-analisis (paso 5 del plan gago-carreras-hrv, ronda 2)

- **Hecho:** sí. Pasan todas las comprobaciones del Criterio de hecho. Se rehicieron hoy, 4-dic, sobre el código final.
- **Commit:** ninguno. Está en `dev`, como piden el brief y el plan: el commit lo hace el master.

## Qué cambió (rutas)

La ronda 1 dejó el trabajo hecho y lo he dado por bueno sin tocar código. Lo revisé con `git diff` y tsc, y lo validé con las pruebas de abajo.

- **`app/a/[id]/run-analysis.tsx`** (nuevo): `RunAnalysis`. Solo formatea lo que devuelven `athleteStatus`, `weeklySummaries` y `monthlySummaries`, y pinta «—» cuando un valor es null. Contiene:
  - tarjeta de estado con `label`, `reasons`, `caveats` y la regla visible;
  - conmutador Semanal / Mensual y navegación ‹ › entre periodos;
  - Volumen: km, número de carreras y tiempo;
  - Carga: sRPE, TRIMP, ACWR con su tramo o «Crónica incompleta: n de 28 días», aguda y crónica;
  - Zonas de FC: barra apilada Z1–Z5 de km y de tiempo, tabla con el rango en lpm, «estimado» marcado y la fila «Sin zona»;
  - Recuperación: HRV frente a la línea base, nota HRV, balance S/P, sueño y días con molestias;
  - tendencia de 12 semanas o 6 meses en columnas que se pueden pulsar, con «Ver tabla»;
  - vacío limpio cuando no hay datos.
- **`app/a/[id]/page.tsx`**: `loadRunAnalysis()` lee carreras y diarios de los últimos 210 días, solo para admin y running. Las filas pasan tal cual: un null sigue siendo null.
- **`app/a/[id]/home-client.tsx`**: la prop `runAnalysis` y el montaje encima de `<Analisis>` en la pestaña «stats». La condición es `running && runAnalysis`.
- **`app/styles/admin.css`**: bloque `.ra-*`, con todos los selectores bajo `.ra-`. Usa solo tokens e incluye alto contraste.
- **Evidencia** en `.tmp-verify/gago-analisis/`, sin commit:
  - datos de prueba: `fixture.sql`, `empty.sql`, `sql.mjs`;
  - cifras de `lib/run-analysis.ts`: `expected.ts` genera `expected.json`;
  - cifras raspadas de la pantalla: `gago.mjs` genera `screen-fixture.json` y `screen-vacio.json`;
  - comparación entre las dos: `compare.mjs` genera `compare.json`;
  - captura de Visus: `visus.mjs`;
  - capturas: `gago-375-fixture.png`, `gago-1440-fixture.png`, `gago-1440-fixture-tabla.png`, `gago-375-vacio.png`, `gago-1440-vacio.png`, `visus-1440-analisis-antes.png` y `visus-1440-analisis-despues.png`.
- **No tocados:** `app/a/[id]/analisis.tsx`, `lib/run-analysis.ts` y `lib/runs.ts`.

## Criterio de hecho (ejecutado hoy, 4-dic)

| Prueba | Resultado |
|---|---|
| Fixture de al menos 5 semanas en `test-gago-ui` | ✔ 52 carreras y 64 diarios de Francisco, del 24-sep al 3-dic (10 semanas), cargados por SQL detrás de la guardia de host. Incluye zonas medidas, zonas estimadas por FC media, carreras sin FC, molestias en diario y en carrera, y huecos. |
| 3010 apunta a la rama | ✔ `GET /api/runs` como admin devuelve las carreras del fixture. En prod `runs` = 0. |
| Pantalla igual a `lib/run-analysis.ts` | ✔ **87 de 87 cifras iguales** en 2 semanas, 2 meses y la tarjeta de estado (`compare.json`, 0 fallos). La tabla va abajo. |
| 0 datos | ✔ «Sin datos» con «Ni carreras ni diario en los últimos 28 días» y la tarjeta vacía «Aún no hay carreras ni recuperación». No aparecen el conmutador ni los ceros (`screen-vacio.json`). |
| Visus idéntico | ✔ Captura a 1440 del Análisis visto por el admin. «Antes» se sacó con el montaje del paso 5 desactivado y «después» con el código final. Los PNG son **byte a byte iguales** (`cmp`). El sha256 del HTML del panel coincide en las dos (`b028ba09…`), y hay 0 `.ra-wrap`. |
| Capturas a 375 y 1440 | ✔ Con datos y vacío. No hay scroll horizontal: `scrollWidth` es 375 y 1440. |
| Consola | ✔ 0 errores en todas las sesiones: Francisco con datos, Francisco vacío, Visus antes y Visus después. |
| `npx tsc --noEmit` | ✔ exit 0 |
| `npx tsx scripts/verify-run-analysis.ts` | ✔ exit 0, 47 asserts correctos |
| `NEXT_DIST_DIR=.next-build npm run build` | ✔ exit 0 |
| `test-gago-ui` borrada | ✔ Borré `br-tiny-sky-b9tcrpy1`. `neonctl branches list` muestra solo `main` y `backup-pre-gago-2026-12-03`. |
| `select count(*) from runs` en prod | ✔ **0**. Lo leí en una transacción `read only` contra `ep-fancy-dust-b9isyd8c`, con `transaction_read_only = on`. |

### Cifras: pantalla = `lib/run-analysis.ts` (today = 2026-12-04)

En cada celda el valor de la pantalla coincide exactamente con el de la librería, formateado. «est» significa que la zona está marcada como estimada.

| Cifra | Semana 30 nov–6 dic (en curso) | Semana 16–22 nov | Noviembre 2026 |
|---|---|---|---|
| Km | 37,72 | 65,33 | 232,93 |
| Carreras | 4 | 6 | 23 |
| Tiempo | 3 h 31 min | 6 h 12 min | 22 h 04 min |
| sRPE | 1024,7 | 1858,2 | 6659,6 |
| TRIMP | 489,6 | 770,9 | 2810,6 |
| ACWR | 1,08 | 1,25 | 1,11 |
| Aguda | 256,31 | 265,46 | 256,31 |
| Crónica | 237,61 | 212,44 | 230,99 |
| HRV media | 57,3 | 66,4 | 65,4 |
| Línea base | 63,9 ± 5,1 ms | 66,9 ± 2,1 ms | 65,3 ± 4,6 ms |
| Nota HRV | 6 | 7,6 | 7,4 |
| Balance S/P | -1,1 | +1,6 | +1,1 |
| Sueño | 6,5 | 7,6 | 7,3 |
| Días con molestias | 2 | 1 | 2 |
| Z1 km / tiempo | 4,11 / 23 min | 6,07 / 34 min | 23,45 / 2 h 11 min |
| Z2 km / tiempo | 10,97 / 1 h 01 min | 25,91 / 2 h 26 min | 97,12 / 9 h 10 min |
| Z3 km / tiempo | 13,05 / 1 h 16 min est | 17,77 / 1 h 43 min est | 63,71 / 6 h 08 min est |
| Z4 km / tiempo | 3,69 / 18 min | 4,48 / 23 min | 15,58 / 1 h 20 min |
| Z5 km / tiempo | 1,8 / 9 min | 1,8 / 9 min | 6,27 / 31 min |
| Sin zona | 1 · 4,1 km | 2 · 9,3 km | 6 · 26,8 km |

También coinciden diciembre (mes en curso) y el estado.

Estado: «Cargado». Motivos:
- HRV de 7 días en 57,7 ms, por debajo de la línea base menos media DE (63,9 − 0,5 × 5,1 = 61,3 ms);
- 3 días con molestias en los últimos 7.

ACWR 1,08, sueño de 7 días 6,4 y ningún aviso.

## Entorno

- 3010 arrancó con `NEXT_DIST_DIR=.next-3010` contra la rama y ya está parado. No toqué 3000/3001.
- Restauré `tsconfig.json` y `next-env.d.ts` desde una copia después de `next dev` y de `build`; no salen modificados.
- Borré `.next-3010` y `.next-build`.
- Las cookies acuñadas estaban en el scratchpad y ya las borré.
- No ejecuté `db:reset-passwords` ni toqué `accounts`.
- El montaje que desactivé para la captura «antes» está restaurado, con el mismo sha256 antes y después del árbitro.

## Rondas

- Intensidad: G2
- Árbitros: 1 · bloqueantes: 0 cerrados / 0 abiertos (PASA; `git status --porcelain` y sha256 del entregable iguales antes y después)
- Listón: ✔ banco:informe (cada cifra sale de la librería, los datos insuficientes se dicen en `caveats` y en «Crónica incompleta», el estado lleva motivos) · ✔ design-system (tokens, cifras tabulares, vacío Headline + Subhead, el color nunca va solo)
- Criterio de hecho: ✔ todo

## Duda

Hay tres cosas que no bloquean. Dos las señaló el árbitro:

1. A 375 px, las columnas de la tendencia miden unos 25 px de ancho, menos que 44. Es una selección secundaria: las flechas ‹ › del periodo sí miden 44 y hacen lo mismo.
2. A 375 px, la pestaña «Entrenamiento» del segmentado (Entrenamiento · Registro · Nutrición · Análisis) se queda apretada contra el borde. Es del paso 4 y no la he tocado.
3. El bloque «Diario» de abajo (`analisis.tsx`, intocable) dice «Sin molestias registradas», porque solo lee `diet_note`. El análisis nuevo de encima cuenta las molestias desde `pain`, así que las dos cifras pueden no coincidir.

## Recomendación

- El master hace el commit de `run-analysis.tsx`, `page.tsx`, `home-client.tsx` y `admin.css` junto con los pasos 3 y 4.
- Para (2), si se quiere arreglar, un retoque de CSS del segmentado en running a menos de 400 px, en otro brief.
- Para (3), dejarlo así: `analisis.tsx` está fuera del plan.

## Bloquea a Adrián

No.
