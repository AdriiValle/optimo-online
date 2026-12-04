# From: visto bueno del plan de Francisco Gago

- Hecho: sí
- Qué cambió: `workflow/briefs/plan-gago-carreras-hrv.md` (reescrito). Nada de código ni de BD; en prod solo hice lecturas (`default_transaction_read_only=on`). Sin commit, como pedía el brief.

## CLI de Neon

Sí se puede usar: `neonctl` 4.14.1 (en `%APPDATA%\npm`), con la sesión iniciada en la cuenta de Adrián. El proyecto de prod es `noisy-meadow-03777185` (entrenamiento-online-eu, plan free_v3, historia de 6 h). Su rama `main` es `br-rough-scene-b9tiyymc` y el endpoint `ep-fancy-dust-b9isyd8c` coincide con `.env.local`. Hay que pasar siempre `--project-id`: sin él, `projects list` pide la organización de forma interactiva. También están `pg_dump` y `psql` 17. No creé nada.

## Qué cambié del intent y por qué

1. No existe `db/migrations/`: `db/migrate.ts` aplica todo `schema.sql` en una sola transacción. Por eso la migración es un bloque nuevo en `schema.sql` más una línea dentro del trigger, en su sitio. El rollback va en `db/rollback/`.
2. La conexión de la app (`neondb_owner`) tiene `rolbypassrls = t`, comprobado en prod. Así que RLS no aísla nada en la app. La prueba de RLS se hace con un rol `rls_probe` sin bypass, y cada ruta de `runs` comprueba `canSeeAthlete` sobre la fila guardada (prueba de 404).
3. Ya no se prueba en prod con «filas marcadas y borradas». Los pasos 3–5 van contra la rama `test-gago-ui`, con una guardia de host, porque si la URL de la rama queda vacía el código vuelve a `.env.local` (prod) sin avisar.
4. Prohibido `db:reset-passwords`, que reescribe la contraseña real de Visus. Las sesiones de prueba se crean con JWT siguiendo `workflow/load/k6/mint-tokens.mjs`.
5. El servidor de 3010 compartiría `.next` con el dev de Adrián. Se añade `distDir` por variable de entorno (`next.config.ts` + `.gitignore`).
6. Fijo ya el método ACWR con la referencia de Pádel (`index.html:2635-2673`): medias diarias 7/28 en ventana móvil, ratio null si la crónica es 0. Además, la ACWR no entra en el estado hasta tener 28 días de historial, y la línea base de HRV pide al menos 7 valores. El RPE pasa a ser obligatorio.
7. La tarjeta de perfil del deportista sale solo en running, para que Visus no cambie. La pestaña «Registro» de running sustituye el bloque «Sesión» del diario, para no meter los km dos veces. Saqué `session-list.tsx` (su «Sin bloque asignado» no llega a mostrarse) y añadí `next.config.ts`, `.gitignore` y `db/rollback/`.

## Oleadas finales

**A: 1 ∥ 2** → **B: 3** → **C: 4** → **D: 5**. Del 3 al 5 comparten `home-client.tsx`, `page.tsx` y `lib/queries.ts`. El paso 0 (cuenta `franciscogago`) sigue pendiente del master: `secrets.local.md` todavía no tiene nada de Gago.

## Rondas

- Intensidad: G1
- Árbitros: 0 · bloqueantes: 0 cerrados / 0 abiertos
- Listón: el brief no trae Listón; mido contra el Criterio de hecho. ✔ `## Visto bueno` con las 3 lentes votadas (OK SI ×3 y el top 3 de riesgos) · ✔ cada paso tiene Criterio de hecho, Listón, Gauntlet, Presupuesto y lista de archivos · ✔ el `from` dice lo de Neon, los cambios (7 puntos, ≤ 10 líneas de contenido) y las oleadas
- Criterio de hecho: ✔ todo

- Duda:
- Recomendación:
- Bloquea a Adrián: no
