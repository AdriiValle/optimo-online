# From: paso 2 del plan Gago (cálculo puro de carga y recuperación)

- **Hecho:** sí
- **Qué cambió (rutas):** `lib/run-analysis.ts` (nuevo) y `scripts/verify-run-analysis.ts` (nuevo). No he tocado nada más: `lib/types.ts` y `lib/dates.ts` siguen igual (solo importo `startOfWeekMonday`). Sin commit, como dice el brief («en `dev`, sin commit»; el commit lo hace el master al cerrar).

## Criterio de hecho (ejecutado)

- `npx tsx scripts/verify-run-analysis.ts` → **47 asserts OK, 0 fallidos, exit 0**. El árbitro lo repitió con `TZ=Pacific/Auckland` y `TZ=America/Los_Angeles` y dio lo mismo.
- El fixture está escrito a mano, con las cifras calculadas en comentarios. Cubre todo lo que pide el plan:
  - semana sin carreras;
  - carrera sin zonas con FC media (sale «estimado», en Z3);
  - carrera sin FC (sin zona, TRIMP null, sRPE 120);
  - deportista sin `hr_max` (la FC media no da zona, pero las zonas metidas sí valen);
  - crónica 0 → ACWR null;
  - historial de 10 días con ACWR 1,36: la ACWR se calcula pero no entra en el estado, que sale «En equilibrio» con el motivo «Crónica incompleta»;
  - HRV con 6 valores → sin línea base;
  - estados «Cargado» (por ACWR, molestias, HRV y sueño, cada uno por separado), «Fresco», «En equilibrio» y «Sin datos»;
  - molestias en el diario y en una carrera el mismo día cuentan 1 día;
  - ACWR a mano: aguda 240 / crónica 172,5 = **1,39**. Es igual a la salida de una copia literal de `acwrForDate` de la referencia que está dentro del script.
  - Extras: límites de zona exactos (114 lpm = Z2, 171 lpm = Z5); un `hrv_score` null que no baja la media a 3,3; `numeric` como texto («6.5»); febrero bisiesto; fecha inexistente → error con mensaje.
- **Prueba de mutación:** la hice en una copia en el scratchpad, cambiando `ACWR_HIGH = 1.3` por `1.5`. El script sale con **exit 1 y 3 asserts fallidos**:
  - «estado Cargado por ACWR 1,39 > 1,3»;
  - «Cargado: el motivo cita la ACWR»;
  - «umbral ACWR en 1,3».

  En el repo el umbral se queda en **1,3**.
- `npx tsc --noEmit` → exit 0.

## API exportada (`lib/run-analysis.ts`)

**Tipos de entrada** (columnas de la migración del paso 1). Los `numeric` aceptan número o texto (`NumLike = number | string`) porque Postgres los devuelve como texto.

- `RunInput { date; distance_km; duration_s; avg_hr?; max_hr?; rpe; z1_s?…z5_s?; pain? }`
- `DiaryInput { date; hrv?; hrv_score?; ans_balance?; sleep_rating?; pain? }`
- `AthleteHrInput { hr_max; hr_zones? }`. Si `hr_zones` es null se usan 60/70/80/90.
- `AnalysisInput { athlete; runs; diaries }`

**Constantes:** `DEFAULT_HR_ZONES`, `TRIMP_WEIGHTS`, `ACUTE_DAYS` (7), `CHRONIC_DAYS` (28), `ACWR_LOW` (0,8), `ACWR_HIGH` (1,3), `ACWR_RISK` (1,5), `HRV_BASELINE_MIN_VALUES` (7), `HRV_SD_FACTOR` (0,5), `SLEEP_LOW` (6), `PAIN_DAYS_LOADED` (2), `STATUS_LABEL`.

**Para la UI del paso 5:**
- `athleteStatus(input, today): AthleteStatus`
  - Devuelve `{ key: "cargado"|"en_equilibrio"|"fresco"|"sin_datos", label, reasons: string[], caveats: string[], load, hrv7, hrv_baseline, sleep7, pain_days7 }`.
  - `reasons` dice por qué sale ese estado.
  - `caveats` dice qué criterio aún no cuenta y por qué. Ejemplos: «Crónica incompleta: 10 de 28 días…», «Línea base HRV con 3 de 7 valores…».
- `weeklySummaries(input, today, count = 12): PeriodSummary[]` (lunes–domingo) y `monthlySummaries(input, today, count = 6): PeriodSummary[]` (mes natural). Van de la más antigua a la actual.
- `summarizePeriod(input, kind, start, end, today): PeriodSummary`. Devuelve:
  - `{ kind, start, end, ref_date, runs, distance_km, duration_s }`
  - `zones[5]: { zone, time_s, km, estimated }` y `unzoned: { runs, km, time_s }`
  - `srpe`, `trimp`, `trimp_estimated`, `trimp_missing_runs`
  - `load: LoadPoint`
  - `hrv_avg`, `hrv_n`, `hrv_baseline`, `hrv_score_avg`, `ans_balance_avg`, `sleep_rating_avg`, `pain_days`

**Bloques sueltos:**
- `zoneForHr(hr, athlete)`, `resolveZones(hrZones)`, `runMetrics(run, athlete): RunMetrics`, `runSrpe(run)`, `trimpEdwards(zoneTimeS)`
- `dailyLoads(runs)`, `firstLoadDate(runs)`, `acwrForDate(runs, date): { acute, chronic, ratio } | null`, `acwrBand(ratio)`, `loadOn(runs, date): LoadPoint`. `LoadPoint` lleva además `band`, `first_date`, `history_days` y `chronic_complete`.
- `hrvBaseline(diaries, date)`, `diaryMean(diaries, field, from, to)`, `painDays(input, from, to)`
- `weekBounds(date)`, `monthBounds(date)`, `shiftIso(iso, days)`, `daysBetweenIso(a, b)`

## Método copiado de la referencia

De `Padel\Control de Carga\index.html:2635-2673` copié `windowMean`, `acwrForDate` y `ratioZone` (que aquí se llama `acwrBand`) tal cual:
- medias diarias de 7 y 28 días que acaban en el día de referencia, incluido ese día;
- no cuentan los días anteriores al primer registro;
- las medias se redondean con `toFixed(2)`;
- `ratio = +(aguda/crónica).toFixed(2)`, o null si la crónica es 0;
- tramos: < 0,8 baja · ≤ 1,3 óptima · ≤ 1,5 precaución · > 1,5 riesgo.

Hay una sola adaptación: la carga del día es la **suma de sRPE de todas las carreras de ese día**, porque puede haber varias. La referencia guarda una entrada por fecha.

## Supuestos que tomé (no están en el plan; cada uno está documentado en el código)

- **«Primer registro»** = primera carrera con sRPE. Los días de diario sin carrera no adelantan el inicio de la crónica.
- **Regla de 28 días:** `chronic_complete` = al menos 28 días desde la primera carrera hasta hoy, contando los dos extremos.
- **Zonas:** una FC está en la zona i si FC < FCmáx × límite_i / 100. El valor exacto del límite ya cae en la zona siguiente.
- **Km por zona** = distancia × (tiempo en zona / suma de los tiempos por zona).
- **Línea base HRV:** la DE es la muestral (n − 1).
- **«Fresco»** exige que cuenten tanto la ACWR como la HRV. Por eso en las primeras 4 semanas el estado solo puede ser «Cargado» o «En equilibrio» (es lo que pide el endurecimiento del plan).
- **ACWR de un periodo en curso:** se calcula a `today`, no al domingo o al fin de mes futuros (`ref_date`).
- **Totales con 0 carreras:** sRPE y TRIMP valen 0, porque es carga real nula. Con carreras pero ninguna con zona, TRIMP es null. HRV, sueño, nota y balance son null si no hay valores.

## Rondas

- Intensidad: G2
- Árbitros: 1 · bloqueantes: 0 cerrados / 0 abiertos (el árbitro 1 dio PASA tras recalcular a mano las cifras de los comentarios y comparar el ACWR con la referencia)
- Listón: ✔ cada cálculo cita su fuente (referencia con líneas o plan) · ✔ los supuestos están separados de lo decidido · ✔ los datos insuficientes se dicen en `caveats` · ✔ termina en un estado con motivos, que es accionable
- Criterio de hecho: ✔ todo

## Duda

`git status --porcelain` cambió durante el árbitro: aparecieron `app/api/athletes/[id]/profile/route.ts` y `lib/queries.ts` modificados, y `workflow/briefs/to-opus-gago-registro.md` nuevo. No los tocó el árbitro (es de solo lectura, sin herramientas de escritura) y mis dos archivos tienen el mismo hash antes y después. Son del worker del paso 3 o del master, que trabajan a la vez en este cwd. **No los he deshecho.**

## Recomendación

Para el paso 4 (`lib/runs.ts`): pasar las filas a `RunInput`/`DiaryInput` tal cual, sin convertir los null a 0. Los `numeric` pueden llegar como texto. Para el paso 5: pintar `reasons` y `caveats` de `athleteStatus`, y la marca «estimado» por zona (`zones[i].estimated`).

## Bloquea a Adrián

No.
