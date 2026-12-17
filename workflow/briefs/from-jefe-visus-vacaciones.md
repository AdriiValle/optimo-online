# PRO-8 · Plan del club de Visus en las vacaciones

Estado: **publicado el 14-dic-2026 a las 21:33** con el OK de Adrián (`main` `e5e5ed4` y 23 días grabados).

## Qué cambia
- Del 21-dic al 3-ene su calendario sigue el PDF de Widzew: 9 sesiones (3+3+3) y 5 descansos. Los 14 días, comprobados uno a uno en pantalla.
- Calendario: «Resist.» verde, «Fuerza» rojo, «Interv.» naranja, «Desc.» sin color. Son tintes que la app ya usaba. Verde y rojo coinciden con el PDF; los intervalos allí son azules y la app no tiene azul para esto.
- Al abrir el día: «Resistencia y core (1 de 3)», «Fuerza de tren inferior (1 de 3)», «Intervalos y fuerza de tren superior (1 de 3)», y que es del plan de su club. Sin ejercicios: el PDF no los trae.
- Del 13 al 20-dic sigue en vacaciones; la nota dice que el 22 empieza el plan del club. El 4-ene sigue en vacaciones y solo pierde la frase de las sesiones de Óptimo y Sevilla.
- Nutrición: esos 9 días cuentan como entreno. Si no, la app diría «Día de descanso» en un día de fuerza. También cambia las raciones orientativas que ve Amanda esos días.

## Archivos
`lib/plan-data/calendar.ts` (el plan), `lib/plan.ts` (título y color), `lib/nutrition/day-type.ts` (entreno o descanso).

## Dónde mirarlo
http://localhost:3010, encendido. Cuenta `futbol@prueba.optimo.test` (clave en `.env.prueba.local`): es «Marco Prueba», con el calendario de Visus de diciembre y enero cargado. No es la ficha real de Ricardo.
1. Abre el mes de diciembre y el de enero.
2. Toca el 22, el 23, el 24 y el 25.
3. Con `admin@prueba.optimo.test`, la ficha de Marco.

Capturas en `workflow/briefs/visus-vacaciones/`: 01 diciembre · 02 enero · 03 descanso · 04 resistencia · 05 fuerza · 06 intervalos · 08 nutrición · 09 admin a 1440.

## Comprobado
- Frente al último commit cambian 23 días de 282, todos entre el 13-dic y el 4-ene. Partidos, etiquetas MD y días de fuerza, igual.
- Los días salen iguales en pantalla con el móvil en hora de Madrid y de Los Ángeles; los datos, también con la de Auckland.
- A otra deportista de prueba no le sale nada del plan. `tsc` sin errores, consola limpia, sin desbordes a 375 px.

## Sin comprobar
- La tarjeta «Día de entreno» de Nutrición: la cuenta de prueba no tiene menú y no se pinta. Comprobada solo la regla que la decide.
- La ficha real de Ricardo en producción.

## Para publicar, con el OK de Adrián
La app lee el calendario de la base: **subir el código no basta**.
1. Commit en `dev` y merge a `main`. Esperar a que el despliegue esté listo.
2. Simular: `npx tsx db/sync-md-calendario.ts 2026-12-13 2027-01-04`. Deben salir 23 días.
3. Grabar en producción: el mismo comando con `--apply`. Solo toca a Ricardo Visus, pero pisa lo que tengan esos 23 días.
4. Abrir su ficha y mirar el 22, 23, 24 y 25.

Volver atrás: revertir el commit y repetir los pasos 2 y 3.

## Avisos
- **El 29-dic es descanso en el plan del club**, y es uno de los tres días (28, 29 y 30) en que Adrián cree que viene a Sevilla. El 28 tocan intervalos y tren superior; el 30, resistencia y core. No está en la app: falta confirmarlo.
- Fallo de antes, sin tocar: el color puesto a mano a días de Visus (`DAY_TINT_OVERRIDES`, p. ej. 4 y 9-dic) le sale también a los demás deportistas, sin texto.
- `.claude/launch.json` (fuera de git) tiene una entrada nueva, `prueba`, para encender este localhost. `npm run db:seed:prueba` rehace los datos de Marco.

## Decidí
Tintes de la app en vez de colores nuevos, y la ración de entreno en los 9 días, porque es lo simple y evita que Nutrición contradiga al calendario.
