# Brief: visto bueno del plan de Francisco Gago (solo lectura de código)

Rol: fuerte, con thinking. **No toques código ni la BD.** Solo puedes reescribir `workflow/briefs/plan-gago-carreras-hrv.md`.

Trabaja en este directorio, en `dev`, sin commit. No arranques otro servidor en el puerto de Adrián (3000/3001). No escribas en la BD de prod (el Neon de `.env.local` es producción).

## Tarea

1. Lee `workflow/briefs/plan-gago-carreras-hrv.md` (intent del master) y ánclalo contra el disco: `db/schema.sql`, `db/migrate.ts`, `lib/queries.ts` (perfil del atleta, `athleteHome`, `updateAthleteProfile`, diario), `lib/types.ts`, `lib/dates.ts`, `app/api/diaries/route.ts`, `app/api/athletes/[id]/profile/route.ts`, `lib/access.ts`, `app/a/[id]/page.tsx`, `app/a/[id]/home-client.tsx`, `app/a/[id]/analisis.tsx`, `app/a/[id]/nutrition-pane.tsx`, `app/a/[id]/session-list.tsx`, `app/nutricion/[athleteId]/athlete-profile-form.tsx`, `workflow/context/design-system.md`. Referencia de cálculo de carga (solo lectura): `C:\Users\SISTELIN\Desktop\Adrián\Padel\Control de Carga` (`api/wellness*.js`, `lib/`, `workflow/briefs/from-composer-molestias-acwr.md`).
2. Comprueba si existe CLI de Neon (`neonctl` / `npx neonctl`) y si está logueado, sin crear nada: el paso 1 depende de poder crear ramas. Si no hay forma, propón en el plan la alternativa de backup/prueba más segura (p. ej. `pg_dump` de las tablas tocadas + prueba dentro de una transacción con `ROLLBACK`).
3. Reescribe el plan: añade anclas `archivo:línea` donde ayuden, corrige lo que choque con el disco, ajusta pasos (partir o juntar) y oleadas (paralelo **solo** si no se pisan archivos), y endurece los Criterios de hecho. Mantén las decisiones del master salvo que el disco las haga imposibles o peligrosas; si cambias una, dilo y por qué.
4. Pon el visto bueno en el plan, sección `## Visto bueno`, con el formato de 3 lentes (alcance, riesgo técnico/datos, usuario final: Adrián y Francisco): voto OK / OK SI / NO y lo que lo mata (top 3). Las condiciones de un OK SI pasan al Criterio de hecho del paso.

## Criterio de hecho

- El plan reescrito tiene la sección `## Visto bueno` con las 3 lentes votadas.
- Cada paso tiene Criterio de hecho verificable, Listón, Gauntlet y Presupuesto, y la lista de archivos de cada paso.
- El `from` dice: si hay CLI de Neon usable (sí/no + cómo), qué cambiaste del intent y por qué (≤ 10 líneas), y las oleadas finales.

- Gauntlet: G1
