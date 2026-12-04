# Brief: paso 3 del plan de Francisco Gago — perfil del deportista y vacíos

Rol: fuerte, con thinking. Trabaja en este directorio, en `dev`, sin commit. No arranques otro servidor en el puerto de Adrián (3000/3001); el tuyo va en 3010 con `NEXT_DIST_DIR=.next-3010` (ver «Reglas de prueba» del plan). No escribas en la BD de prod: todas las pruebas van contra la rama Neon `test-gago-ui`, con la guardia de host.

## Tarea

Haz el **paso 3** de `workflow/briefs/plan-gago-carreras-hrv.md`. Lee el plan entero antes (Decidido, Reglas de prueba, Archivos, paso 3) y el `from` del paso 1 (`workflow/briefs/from-opus-gago-migracion.md`), que dice qué columnas ya existen en prod (`athletes.hr_max`, `athletes.hr_zones`).

Lo esencial:
- `distDir` por entorno en `next.config.ts` y `/.next-*` en `.gitignore`.
- Crear la rama `test-gago-ui` desde `main` (ya migrada) con `--expires-at` +7 días; la usarán también los pasos 4 y 5: no la borres.
- Ruta de perfil abierta al deportista propio solo para nacimiento, altura, peso y FC máx; dieta y `hrZones` → 403; nutricionista igual que hoy; admin además `hrMax` y `hrZones`.
- Tarjeta «Perfil físico» para el deportista **solo si es running**; edad derivada del nacimiento. `AthleteProfileForm` con `mode: "full" | "body"`, por defecto `"full"`.
- Vacíos de Entreno (sin ningún plan) y de Nutrición (sin ningún `meal_slot`) con texto real, sin segmentado inútil.
- Sesiones de prueba con cookies JWT acuñadas siguiendo `workflow/load/k6/mint-tokens.mjs`. Prohibido `db:reset-passwords` y tocar `accounts`.
- Look: `workflow/context/design-system.md` y la tarjeta «Perfil físico» del admin que ya existe.

## Criterio de hecho

El del paso 3 del plan, entero (códigos HTTP listados, capturas 375 y 1440 en `.tmp-verify/`, Visus idéntico antes/después, 0 «Sin bloque asignado»/«Widzew»/«Ricardo» en la home de Francisco, 0 errores de consola, `npx tsc --noEmit` y `npm run build` con `NEXT_DIST_DIR=.next-build` exit 0, prod sin escrituras). El `from` trae el id de `test-gago-ui` y cómo se acuñan las cookies, para los pasos 4 y 5.

- Listón: `workflow/context/design-system.md` + tarjeta «Perfil físico» del admin
- Gauntlet: G2
