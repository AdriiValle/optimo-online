# Brief: paso 2 del plan de Francisco Gago — cálculo puro de carga y recuperación

Rol: fuerte, con thinking. Trabaja en este directorio, en `dev`, sin commit. No arranques otro servidor en el puerto de Adrián (3000/3001); este paso no necesita servidor. No escribas en la BD de prod (no la necesitas: es código puro).

## Tarea

Haz el **paso 2** de `workflow/briefs/plan-gago-carreras-hrv.md` (sección «Pasos», punto 2). Lee el plan entero antes: la sección «Decidido» fija zonas (5 por % de FC máx, límites por defecto 60/70/80/90), sRPE, TRIMP Edwards, el método ACWR copiado de `C:\Users\SISTELIN\Desktop\Adrián\Padel\Control de Carga\index.html` (líneas ~2635-2673, solo lectura), la regla de 28 días, la línea base HRV (≥ 7 valores) y la regla del estado (Cargado / En equilibrio / Fresco / Sin datos, con motivos).

- Solo dos archivos: `lib/run-analysis.ts` y `scripts/verify-run-analysis.ts`. Tipos de entrada propios en `lib/run-analysis.ts` (no toques `lib/types.ts`). Puedes importar de `lib/dates.ts` sin modificarlo.
- Los campos de entrada siguen la migración del paso 1 (que corre a la vez): carrera = fecha, `distance_km`, `duration_s`, `avg_hr`, `max_hr`, `rpe` (obligatorio), `z1_s…z5_s` (las 5 o ninguna), `pain`; diario = fecha, `hrv` (ms), `hrv_score`, `ans_balance`, `sleep_rating`, `pain`; deportista = `hr_max`, `hr_zones` (4 límites).
- Fechas `YYYY-MM-DD` sin `Date` con hora. Un `null` nunca se vuelve 0.
- Exporta una API pensada para la UI del paso 5: resumen por semana y por mes (km, nº carreras, tiempo, km y tiempo por zona con marca «estimado», sRPE, TRIMP, aguda/crónica/ACWR del último día del periodo, HRV media, línea base, nota HRV, balance, sueño, días con molestias) y el estado actual con motivos en texto en español.

## Criterio de hecho

El del paso 2 del plan, entero: `npx tsx scripts/verify-run-analysis.ts` exit 0 con ≥ 15 asserts sobre el fixture descrito; la prueba de mutación (umbral 1,3 → 1,5 hace fallar ≥ 1 assert; el `from` lo dice y deja el umbral en 1,3); `npx tsc --noEmit` exit 0. El `from` resume la API exportada (nombres y firmas) y qué método de la referencia se copió.

- Listón: banco:analisis
- Gauntlet: G2
