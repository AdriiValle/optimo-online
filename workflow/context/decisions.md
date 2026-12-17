# Decisiones

Tras cada slice, 3 líneas. El worker no hereda el chat.

```
- YYYY-MM-DD: qué
  por qué / qué no
```

- 2026-10-18: nacer con `main` + `dev`
  Vercel estable = `main`. Trabajo y preview local = `dev`. No merge a `main` hasta OK.
- 2026-10-18: OK → `main`
  Plan compartible al jugador; Vercel production sirve `main`. Trabajo sigue en `dev`.
- 2026-10-20: fuerza posterior (MD-2) = sesión hip thrust glúteo 1 (1.5)
  Se rellenaron `fuerza-isquios-bilateral/unilateral` + 2 ids nuevos (isométrico cuña, discos+miniband). Afecta a todos los días "posterior" futuros, igual que cuádriceps en "anterior"; no solo al 21 oct.
- 2026-10-20: MD-2 genérico = sled + activación isquios (básica + complementaria 1)
  El 29 oct es MD-2 sin rol de fuerza. Complementaria 1 porque el 28 (posterior) ya usa la 2. Hip thrust 10 kg = mancuernas, no discos.
- 2026-10-20: OK → `main`
  Plan del 21 y del 29 al jugador. Vercel production sirve `main`.
- 2026-10-28: la app de varios deportistas vive en este repo, en `dev`. Visus es el piloto.
  Cuentas que da el admin. Neon propio `entrenamiento-online` (us-west-2; el alta no dejó Frankfurt). Whoop solo como hueco, a mano.
  `main` sigue sirviendo el HTML hasta que Adrián diga OK.
- 2026-10-29: pestaña Análisis solo para admin en `/a/[id]`
  Historial 60 días en servidor (`diaryHistory`); gráficas SVG inline sin deps. El jugador sigue en Registro; admin no ve el form.
  Sin API nueva, sin tocar schema; RPE diario sin acumulados (carga queda fuera).
- 2026-10-29: Nutrición = Suplementación + Dieta en `<details>`; dieta en `athletes.diet_notes`, suplementos en `supplements` jsonb.
  PATCH `/api/athletes/[id]/nutrition` solo admin (404 athlete). Molestias siguen en `diaries.diet_note`; no mezclar con plan.
- 2026-10-29: Sesión JWT **90 días rolling** (`maxAge` + `updateAge` 1 día) en Auth.js; sin revocación al cambiar contraseña (JWT sin estado).
  Uso diario PWA: no login cada mañana; iOS standalone y previews Vercel con dominio nuevo son excepciones conocidas.
- 2026-10-29: Contraseña propia vía `set_own_password_hash` (SECURITY DEFINER, solo `app_account_id()`).
  Nombre en `PATCH /api/athletes/[id]`; reset admin en `/api/admin/accounts/[id]/password`; UI `/ajustes` y `/panel/ajustes`.

- 2026-10-29: Adri�n OK ? merge dev a main (c45b041) y push. Producci�n = app Next.

- 2026-10-29: Producto y URL = **�ptimo Online** (optimo-online). Repo GH + proyecto Vercel renombrados; Visus es piloto, no el nombre del producto.

- 2026-11-03: Cadena anterior Visus 3 y 16 nov: bloque Fuerza v2 (española uni 45 → zancadas caballero+mancuernas → salto cajón con carga → CEA/TRX); sin española 2 piernas.
  Gate por fecha (ANTERIOR_FUERZA_V2); resto de anteriores intactos. Knowledge: ficha zancada + apunte excéntrica a velocidades.

- 2026-11-05: Amanda workspace — 5 slots (`morning_snack` / `afternoon_snack`), modal centrado, suplementos en columna derecha, Ajustes solo login/contraseña.
  Enum ampliado en Neon; jugador reutiliza `MEAL_SLOTS` sin cambios de UI. Middleware: prefijo `/api/me` no debe bloquear `/api/meals`.
  Gate `POSTERIOR_FUERZA_V2`; 26-nov+ intactos. Knowledge: ficha HT mancuernas bi + apunte recorte.
- 2026-11-04: fuente del plan = `lib/plan-data/` (JSON protocolos + TS calendario); HTML seed backup, no runtime.
  Ficha sin tabla (`SessionList`). Look glass encima de tokens Óptimo. Neon no se escribió.
- 2026-11-04: OK → merge `dev` a `main` (`314ac1b`) y push. Producción = Next con plan-data.
- 2026-11-05: semana parón Visus 7–15 nov; trabajo Óptimo solo el 12 (anterior V2 = 3 nov).
  Amistoso 14 como nota, no en `MATCHES`. Ficha via Neon `day_plans` (`DAY_OVERRIDES`).
- 2026-11-05: rol `nutritionist` + menú en `meal_slots` (desayuno/comida/cena, prep, foto bytea).
  Amanda solo ve atletas en `nutritionist_athletes`; rutas `/nutricion/**`, no ficha entrenamiento. Chequeo app por BYPASSRLS.
- 2026-11-05: seed `amanda`/`123456789` asignada a Ricardo Visus; admin gestiona más nutricionistas en ajustes.
  Suplementos y `diet_notes` siguen; PATCH nutrition también nutricionista asignada vía `nutritionist_set_athlete_nutrition`.
- 2026-11-05: workspace desktop nutricionista solo en `/nutricion/**` desde 1280px (sidebar, calendario MD, grid semanal, panel plato).
  Look clínico con tokens Óptimo y surface sólida; ficha jugador `/a/**` Nutrición no rediseñada. APIs meal_slots sin cambios.
- 2026-11-05: layout2 nutricionista — grid 2 columnas, drawer al clicar celda; suplementos/dieta en Ajustes (rail), no columna fija.
  Header `wide` alineado al workspace; Salir en rail desktop. Sin tocar `/a/**` ni admin `/panel`.
- 2026-11-05: import menú Word Amanda — mammoth+cheerio en servidor; solo lunch/dinner upsert; plantillas y semanas duplicadas ignoradas.
  PDF rechazado v1; lunes ISO manual si el doc no trae fechas. Jugador `/a/**` solo lee slots ya guardados.
- 2026-11-05: look = **Óptimo + Apple** (tokens Óptimo, acabado glass/clarity Apple); no se adopta ningún Design.md ajeno.
  `workflow/context/design-system.md` es el patrón de familia para otras apps Óptimo.
- 2026-11-05: OK → merge `dev` a `main` (`5402204`) y push. Producción = look Óptimo + Apple.
  Trabajo sigue en `dev`.
- 2026-12-03: Ricardo no entrena el jueves 3 (cansado): día en blanco con su etiqueta MD-2 (como el 24-nov) y la sesión entera pasa al viernes 4.
  El 4 es MD-1 con posterior-v2 (mismos 19 bloques) y color de carga, porque el sábado 5 no juega.
- 2026-12-03: cadena posterior = la del 19-nov para siempre desde el 4-dic (`POSTERIOR_FUERZA_V2_DESDE`); la antigua (cuña, barra 40 kg) se retira.
  El trineo se queda en el MD-2 como siempre (el 19-nov no lo llevaba porque era MD-3).
- 2026-12-03: vacaciones (13-dic → 4-ene) y pretemporada (5-25 ene) como overrides con etiqueta propia (Vac./Pret.); amistosos de invierno como override `amistoso` con `rival` (escudo real), fuera de MATCHES para no mover MD ni fuerza.
  Cadena anterior también avanzada desde el 4-dic (`ANTERIOR_FUERZA_V2_DESDE`). J19 al domingo 31-ene 14:45 (oficial).
- 2026-12-03: Francisco Gago (running): carreras en tabla nueva `runs` (varias por día, tiempo en Z1–Z5, RPE obligatorio) y recuperación en `diaries` (+ `hrv_score`, `ans_balance`, `sleep_rating`, `pain`, `pain_zone`); zonas = 5 por % de FC máx (`athletes.hr_max`, `hr_zones` solo admin).
  Carga = sRPE con ACWR 7/28 copiada de Control de Carga (pádel); la ACWR no entra en el estado hasta 28 d de historial y la línea base HRV pide ≥ 7 valores, para no dar «En equilibrio» sin datos.
  La app conecta con BYPASSRLS: la barrera real es `canSeeAthlete` sobre la fila guardada en cada ruta (probado con 404). Backup antes de migrar prod: rama Neon `backup-pre-gago-2026-12-03`.

- 2026-12-08 · Día que Visus no entrena: override `libre` (sauna aparte vía SAUNA_DAYS) y su rutina se mueve con `md-movido` + `sourceMd`.
  `sinCampo: true` cuando se traslada una rutina tal cual, para no colar el campo del día destino.
  Por qué: Adrián pidió mover «la rutina del lunes» sin más; el MD-3 del 9 traía reloj de arena.

- 2026-12-12 · Mapa de músculos: carga = series equivalentes (principal 1, ayuda 0,5) × esfuerzo, con 63 % que queda cada día y 10 días de ventana; 15 series = 100 %. Los músculos viven en los datos del ejercicio (`protocols.json`, `exercises.json`), no en la pantalla.
  El plan de días pasados cuenta como hecho (la app no guarda si se hizo) y la pantalla lo dice. Un día con entreno importado sustituye a la sesión de gimnasio del plan, no al partido.
- 2026-12-12 · Importar Strong/Hevy: un entreno es único por deportista y minuto de inicio (`workouts`, hora local sin zona), también entre las dos apps; lo que ya estaba no se toca y cada importación se puede quitar entera.
  Las fechas van a Postgres como `text[]` con cast en SQL: postgres.js pasa `::timestamp` por `new Date()` y corre la hora.
- 2026-12-12 · Pruebas con base de datos: solo con los scripts `*:prueba` (`scripts/dev-prueba.ts`), que se niegan a arrancar contra producción; `.env.local` apunta a producción y rellena lo que falte.
- 2026-12-12 · Hip thrust con barra y con mancuernas: glúteo principal, isquios de ayuda (plan y catálogo de importar iguales; lo vigila `verify-fatigue`). Los de cuña quedan con los dos principales, porque ahí se buscan más los isquios.
- 2026-12-13 · Fuera la importación de Strong y Hevy: ningún jugador de Adrián usa esas apps y no quiere mezclarlas con la suya. Queda solo el mapa de músculos, con plan, diario, carreras y partidos.
  Anula las decisiones del 12-dic sobre importar. Lección: antes de construir una función sacada de otra app, confirmar con Adrián que alguien la usaría.
- 2026-12-13 · Criterio de Adrián: en Óptimo todo es propio. No se importa ni se mezcla con otras apps de entrenamiento. Lo único que se vincula son relojes y pulseras (Polar, Garmin…) para traer entrenamientos, sueño y recuperación; cada conexión nueva, solo si la pide.
- 2026-12-13 · Fuera el mapa de carga calculada: no aporta al deportista que la app le diga dónde está cargado. El monigote queda opcional en «Molestias» del diario (fútbol y fuerza) para marcar molestia o cargado, y guarda en el mismo texto (`diet_note`), sin cambios en la base. En running no sale: su registro ya pregunta dolor, zona y nota.
  Anula la decisión del 12-dic sobre el cálculo de carga.
- 2026-12-14 · Vacaciones de Visus: del 21-dic al 3-ene manda el plan de su club (`PLAN_CLUB_INVIERNO` en `calendar.ts`), sin ejercicios porque el PDF no los trae. Etiquetas propias (Resist./Fuerza/Interv./Desc.) con tintes que ya había, y cuentan como entreno en Nutrición.
