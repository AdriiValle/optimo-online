# Brief: cálculo de fatiga y músculos de los protocolos

- Destino: fuerte
- Slug: fatiga-calculo
- Trabajo: app
- Objetivo (1 frase): hacer el **paso 1** de `workflow/briefs/plan-fatiga-import.md` (lee el plan entero antes: «Lo que hay en disco», «Decidido», «Formatos», «Reglas de prueba» y tu paso).
- Archivos que SÍ tocar: `lib/training/fatigue.ts`, `lib/plan-data/protocols.json` (solo añadir `muscles`), `lib/types.ts`, `scripts/verify-fatigue.ts`
- Archivos / zonas que NO tocar: `lib/training/muscles.ts` (contrato, ya escrito), `lib/training/import/**`, `lib/training/exercises.json`, `package.json`, `db/**`, `app/**`; nutrición, auth, integraciones, calendario, `lib/plan.ts`, `.tmp-verify/`, `workflow/rd/`, `workflow/inbox/`, `.claude/`, `page-1440.png`.
- Otros workers trabajan a la vez en el mismo directorio: si `tsc` falla por un archivo que no es tuyo, anótalo y sigue; no lo arregles.
- Criterio de hecho: el del paso 1 del plan, punto por punto, con la salida real de cada comprobación en el `from`. Lo que no pase se dice; no se redondea.
- Listón: banco:analisis
- Gauntlet: G2
- Presupuesto: 1 trabajador, 2 rebriefs
- Si una nota, plan o memoria choca con lo que hay en disco o en el código, manda el disco: avisa en *Duda* y no sigas la nota.
- Notas permitidas (máx 3): `scripts/verify-run-analysis.ts` (estilo de las pruebas), `lib/run-analysis.ts` (estilo de cálculo puro)
- Trabaja en este directorio, en `dev`, **sin commit**. No arranques otro servidor en el puerto de Adrián (3000/3001). Este paso no necesita servidor ni base de datos. No escribas en la BD de prod (`ep-fancy-dust-b9isyd8c`, la de `.env.local`). No despliegues nada. No uses datos reales de clientes.
- Código sin jerga en pantalla: los textos los lee un deportista, en español y cortos.
