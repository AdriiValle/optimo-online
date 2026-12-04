# from-opus-gago-registro (paso 4 del plan gago-carreras-hrv)

## Hecho: si

Sin commit, en `dev`, como pedía el brief.

## Que cambio (rutas)

**API de carreras (nuevo)**
- `lib/runs.ts`: `runsBetween`, `runById`, `insertRun`, `updateRun`, `deleteRun`. Usan `tx.unsafe` dentro de `withRls`.
- `app/api/runs/schema.ts`: zod `CreateSchema` y `PatchSchema`. También:
  - `toRunInput` (fusiona el PATCH con la fila guardada);
  - `crossCheck`: zonas todas o ninguna, suma ≤ duración + 60 s, FC máx ≥ media;
  - `pgError`.
- `app/api/runs/route.ts`:
  - `GET ?athleteId&from&to`: por defecto los últimos 28 días; máximo 400.
  - `POST`: el RPE es obligatorio; responde 201 con `created_by` = la cuenta que llama.
- `app/api/runs/[id]/route.ts`: `PATCH` y `DELETE`. El permiso es `canSeeAthlete` sobre el `athlete_id` de la **fila guardada**; si no lo ve, 404. Sin GET, así que responde 405.

**Diario**
- `app/api/diaries/route.ts`: 5 campos nuevos (`hrvScore`, `ansBalance`, `sleepRating`, `pain`, `painZone`), con la semántica de «campo tocado»: lo que no viene en el cuerpo no se toca.
- `lib/types.ts`: `Diary` con los 5 campos y el tipo `Run`.
- `lib/queries.ts`: lectura y escritura de esos campos.

**UI: pestaña «Registro» (solo running)**
- `app/a/[id]/run-log.tsx` (nuevo): `RunLog`, con estas piezas:
  - `RecoveryForm`, «Recuperación del día»:
    - los campos del reloj se ven en solo lectura si Polar los da;
    - Balance S/P lleva un botón ±;
    - Dolor es un Sí/No que, con Sí, abre la zona y la nota;
    - valida en línea al salir de cada campo.
  - `RunsSection`, «Carreras de hoy»/«Carreras del …»: estado vacío, total de «Esta semana» y las carreras de los demás días.
  - `RunSheet`:
    - campos: km, h:mm:ss, ritmo calculado, FC media y máxima, RPE, Z1–Z5 en min:s con el rango en lpm (`zoneRange`) y la molestia;
    - editar, y borrar con confirmación en el pie (el rojo relleno solo en la confirmación final);
    - las mismas validaciones que la API.
- `app/a/[id]/home-client.tsx`:
  - Pestañas del deportista: Entreno · Nutrición · Registro.
  - Pestañas del admin: Entrenamiento · Registro · Nutrición · Análisis, sin DeviceCard.
  - En fútbol, `diaryForm` («Diario») sigue igual.
- `app/a/[id]/page.tsx`: pasa `runHeart` (`hrMax`, `hrZones`) a running, desde el perfil (admin) o desde `selfProfile` (deportista).
- `app/styles/player.css`: bloque final «Registro» (`.run-*`).
- `home-client.tsx`, `page.tsx`, `types.ts` y `queries.ts` ya traían cambios del paso 3 (perfil); los míos van encima.

**Pruebas y evidencia** (`.tmp-verify/gago-registro/`)
- `api.mjs`: 30/30, en `api-report.json`.
- `ui.mjs`: 82/82, en `ui-report.json`.
- `visus.mjs`: capturas antes y después.
- Capturas:
  - `francisco-375-registro.png` y `francisco-1440-registro.png`;
  - `admin-375-registro.png` y `admin-1440-registro.png`;
  - las del sheet: `*-sheet.png`, `*-375-sheet-borrar.png`;
  - `visus-375-diario-antes.png` y `-despues.png`.

## Rondas

Intensidad: G2 · Árbitros: 2 · bloqueantes: 2 cerrados / 0 abiertos · Listón: ✔ · Criterio de hecho: ✔ todo

**Árbitro 1** (Plan, sonnet, solo lectura; `git status` idéntico antes y después). Encontró 2 bloqueantes:
1. La validación solo saltaba al guardar. Ahora valida en línea al salir de cada campo (`touched` + `onBlur`; al pulsar Guardar se muestran todos los errores).
2. El botón ± medía 36 px en táctil. Ahora mide 44 px (`--tap-min`) y solo baja a 36 px con `pointer: fine`.

**Árbitro 2:** comprobó que los dos bloqueantes estaban cerrados. Veredicto: PASA.

**Criterio de hecho**

| Prueba | Resultado |
|---|---|
| API de Francisco | POST 201, PATCH 200, DELETE 200 |
| Visus sobre la carrera de Francisco | PATCH, DELETE y GET dan 404; POST para Francisco también 404 |
| Validación | zonas > duración + 60 s → 422; sin RPE → 422; RPE null → 422 |
| Admin crea una carrera | 201 con `created_by` = admin |
| Recuperación | se guarda y se relee con los 5 campos |
| POST solo con `hrv` | no borra `sleep_rating` ni el resto |
| Diario de Visus a 375 | idéntico antes y después (mismo sha256 `592f668a…`) |
| Capturas | 375 y 1440, del deportista y del admin |
| Consola | 0 errores en las 4 sesiones |
| `npx tsc --noEmit` | exit 0 |
| `NEXT_DIST_DIR=.next-build npm run build` | exit 0, sobre el código final |
| `select count(*) from runs` | 0 en prod (`ep-fancy-dust…`) y 0 en la rama test |
| Rama `test-gago-ui` | se conserva |

**Entorno**
- El servidor de 3010 está parado y el puerto libre. No toqué 3000/3001.
- `tsconfig.json` y `next-env.d.ts` están restaurados desde copia; no salen como modificados.

## Duda

1. **Lectura en prod:** `SET default_transaction_read_only` no surtió efecto a través del pooler de Neon. Solo lancé SELECT (`count(*)`), así que no hubo riesgo. Aun así, la guardia de solo lectura no está garantizada por la sesión.
2. **Datos que quedan en la rama test:** el diario de hoy (3-dic) de Francisco en `test-gago-ui` conserva los datos de recuperación de las pruebas (sueño 7, HRV 70, balance −1,5, dolor en «rodilla izq.»). La tabla `runs` de test está a 0. No lo limpié porque no hay un DELETE de diario por API, y los scripts `db/*.ts` están prohibidos.
3. **Dolor sin contestar:** «Dolor» del diario es un valor de tres estados: `null` = sin contestar, `true`, `false`. En la UI arranca en `null`, salvo diarios antiguos con nota en `dietNote`, que se ven como «Sí» porque esa nota era la nota de molestia.
4. **Bug encontrado y corregido:** los minutos de zona estaban limitados a 59, y una Z2 de 75 min no se podía meter. Ya no hay tope cuando no existe campo de horas.

## Recomendacion

- **(1)** Para pruebas futuras contra prod, usar `DATABASE_URL_UNPOOLED`, donde `default_transaction_read_only` sí aplica, o abrir la transacción con `BEGIN READ ONLY`.
- **(2)** Dejarlo: la rama es de pruebas y Francisco es un deportista de prueba. Si se quiere limpia, se puede resetear la rama desde Neon al cerrar la serie gago.
- **(3)** Dejarlo así: «sin contestar» no cuenta como día con dolor en el análisis (paso 5).
- **(4)** No requiere acción.
- **Commit:** lo hace el master, y debe incluir `app/api/runs/`, `lib/runs.ts` y `app/a/[id]/run-log.tsx`, que están sin seguimiento.

## Bloquea a Adrian

No.
