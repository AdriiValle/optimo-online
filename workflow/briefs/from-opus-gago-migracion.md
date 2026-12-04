# From: paso 1 del plan de Francisco Gago (migración)

- **Hecho:** sí. Pasan todas las comprobaciones del Criterio de hecho. Hay una desviación de forma en el backup (ver **Backup**).
- **Qué cambió (rutas):**
  - `db/schema.sql`:
    - 1 línea `NEW.hr_zones := OLD.hr_zones;` en `athletes_keep_nutrition_fields`, en su sitio (`:771`), y el comentario de `:759-760`.
    - Bloque nuevo al final (`:814-876`): `athletes.hr_max` y `hr_zones`, 5 columnas en `diaries`, tabla `runs` con índice `(athlete_id, date)`, RLS ENABLE + FORCE y policy `runs_all`.
  - `db/rollback/2026-12-03-gago.sql` (nuevo): restaura el cuerpo anterior del trigger, hace `DROP TABLE runs` y quita las 7 columnas, todo en una transacción.
  - Ningún otro archivo del repo. Fuera de git queda `.tmp-verify/backup-pre-gago-2026-12-03-athletes-diaries.sql`.
- **Sin commit:** el brief y el plan dicen «sin commit, lo hace el master». Ojo: **prod ya tiene este esquema** y `db/schema.sql` solo está en el árbol de trabajo de `dev`. Hay que commitearlo para que no diverja.

## Detalles del SQL

Todo lo que pide el plan, y además:

- El CHECK de `hr_zones` va envuelto en `COALESCE(…, false)` y con `array_ndims = 1`. Sin eso, `'{}'` o `'{60,NULL,80,90}'` pasaban, porque un CHECK que da NULL cuenta como válido.
- `pain_note` también tiene límite de 2000 caracteres (el plan lo agrupa con `note`).
- Constraints con nombre en `runs`: `runs_hr_order`, `runs_zones_all_or_none` (`num_nulls(z1_s, …, z5_s) IN (0, 5)`) y `runs_zones_within_duration`.

## Evidencia

### (a) y (j) Conteos en prod, solo lectura (`default_transaction_read_only=on`, endpoint `ep-fancy-dust-b9isyd8c`)

| Deportista | Antes: day_plans / diaries / meal_slots | Después |
|---|---|---|
| Ricardo Visus | 282 / 1 / 116 | 282 / 1 / 116 |
| Francisco Gago | 0 / 0 / 0 | 0 / 0 / 0 |
| Adrián Valle | 0 / 1 / 0 | 0 / 1 / 0 |
| `accounts` (total) | 6 | 6 |
| `to_regclass('runs')` | null | `runs` |

### (b) a (g) Rama `test-gago-mig`

- **Rama:** `br-calm-sound-b97d54bd`, endpoint `ep-nameless-queen-b9ve1o0g`, creada desde `main` y con caducidad 2026-12-05T21:45:40Z.
- **Guardia:** la URL no contiene el host de prod, y `current_setting('neon.endpoint_id')` = `ep-nameless-queen-b9ve1o0g`. Se comprobó antes de cada escritura.
- **(c)** `npm run db:migrate` ×2: exit 0 y exit 0.
- **(d) RLS con `rls_probe`** (NOLOGIN NOBYPASSRLS, con `SET LOCAL ROLE` y `set_config('app.*')` en una transacción):
  - Visus como athlete lee 0 carreras de Gago y 1 en total (la suya).
  - Un INSERT con el `athlete_id` de Gago falla con «new row violates row-level security policy for table "runs"».
  - UPDATE y DELETE sobre carreras de Gago afectan 0 filas.
  - Mover su propia carrera a Gago se rechaza por RLS.
  - Gago como athlete lee e inserta lo suyo.
  - Admin lee 3/3. Sin rol, lee 0.
  - Además del GRANT del plan, se dio `GRANT SELECT ON nutritionist_athletes`, porque la policy `athletes_select` la consulta vía `app_nutritionist_assigned`.
- **(e) Trigger:**
  - Gago como athlete ejecuta `UPDATE athletes SET hr_zones='{50,60,70,80}', hr_max=190` sobre su propia fila. Resultado: `hr_zones` sigue en `{60,70,80,90}` y `hr_max` = 190. **PASA**.
  - Como athlete no puede actualizar la fila de otro deportista (0 filas).
  - El admin sí cambia `hr_zones` (`{55,65,75,85}`).
- **CHECKs:** 25 casos inválidos rechazados y 4 válidos de borde aceptados. Los inválidos:
  - RPE: null y 11.
  - km: 0 y 301. Duración: 0 y 86401.
  - FC: `max_hr < avg_hr` y `avg_hr` 29.
  - Zonas: parciales, suma > duración + 60, y una negativa.
  - Textos: `note` de 2001 y `pain_zone` de 81.
  - `hr_max` 119.
  - `hr_zones`: desordenado, de 3 elementos, vacío, con NULL, 39, 101 y NULL.
  - `diaries`: hrv 10.1, ans −5.1, `sleep_rating` 11 y `pain_zone` de 81.
- La prueba se hizo dentro de una transacción con ROLLBACK: después, `runs` = 0 y `hr_zones` intacto.
- **(f)**
  - Rollback con `psql -v ON_ERROR_STOP=1 -f db/rollback/2026-12-03-gago.sql`: **exit 0**. Después, `runs` es null, hay 0 columnas nuevas, el trigger no menciona `hr_zones` y un update como athlete funciona.
  - Re-migrate: **exit 0**. Las pruebas (d), (e) y los CHECKs vuelven a pasar (exit 0).
- **(g)** `neonctl branches delete test-gago-mig`: exit 0. El rol `rls_probe` solo existía en esa rama y se fue con ella. Salida de `neonctl branches list --project-id noisy-meadow-03777185` (final):

```
Name                        Id                       Current State  Created At
backup-pre-gago-2026-12-03  br-small-cloud-b9f80tsv  ready          2026-12-03T21:49:44Z
[default] main              br-rough-scene-b9tiyymc  ready          2026-10-28T14:22:23Z
```

### (h) Backup, antes de tocar prod

- **Rama backup:** `backup-pre-gago-2026-12-03` = **`br-small-cloud-b9f80tsv`**, con `--no-compute`, padre `main` y creada a las 21:49:44Z.
- **Volcado:** `.tmp-verify/backup-pre-gago-2026-12-03-athletes-diaries.sql` (38 KB): athletes 3 filas y diaries 2, igual que prod.
- ⚠ **No se hizo con `pg_dump`.** El servidor es PG 18.7 y el `pg_dump` local es 17.10, que aborta («no coincide la versión del servidor»), y no hay binarios 18 en la máquina.
  - Se hizo con `psql \copy` en sesión de solo lectura. El formato es el mismo que la sección de datos de `pg_dump --data-only`: `COPY public.<t> (cols) FROM stdin;` … `\.`, envuelto en BEGIN/COMMIT.
  - Se restaura con `psql "$URL" -v ON_ERROR_STOP=1 -f <archivo>`.
- Contiene datos personales: no se commitea ni se sube. `.tmp-verify/` no está en `.gitignore`, solo sin trackear.

### (i) Prod

- Endpoint comprobado: `ep-fancy-dust-b9isyd8c`, sin variables de entorno que lo pisen.
- `npm run db:migrate` ×2: **exit 0 y exit 0** («migrate ok» las dos veces; solo NOTICE de «already exists, skipping»).
- Comprobaciones:
  - `select count(*) from runs` = **0**.
  - `information_schema.columns`: `athletes.hr_max` (smallint) y `hr_zones` (ARRAY); `diaries.hrv_score`, `ans_balance`, `sleep_rating`, `pain` y `pain_zone`. Son las 7.
  - `hr_zones` de los 3 deportistas = `{60,70,80,90}` y `hr_max` null.
  - `runs`: RLS ENABLE + FORCE = t/t. Policy `runs_all` con USING y WITH CHECK = `app_is_admin() OR athlete_id = app_athlete_id()`.
  - El trigger contiene `NEW.hr_zones := OLD.hr_zones` y sigue siendo el único trigger de `athletes`.
- No se tocaron credenciales ni filas de `accounts`. No se ejecutó `db:reset-passwords` ni ningún `db/*.ts` salvo `migrate`.

### tsc

`npx tsc --noEmit`: **exit 0**, al final, con los archivos del paso 2 ya en disco.

## Rondas
- Intensidad: G2
- Árbitros: 1 · bloqueantes: 0 cerrados / 0 abiertos (árbitro 1: PASA, antes de aplicar en prod)
- Listón: ✔ idempotente (migrate ×2 en rama y prod) · ✔ reversible (rollback + re-migrate exit 0) · ✔ CHECKs sin huecos por NULL · ✔ RLS probada sin bypass · ✔ datos intactos (conteos iguales)
- Criterio de hecho: ✔ todo (el backup se hizo con `psql \copy` en vez de `pg_dump`, por la versión)

## Duda

- `git status --porcelain` cambió entre antes y después del árbitro: apareció `?? scripts/verify-run-analysis.ts`. No lo tocó el árbitro (agente Plan, sin herramientas de escritura): es el entregable del paso 2, que corre en paralelo. No lo he deshecho.
- El volcado no es `pg_dump` (ver **Backup**). La copia principal es la rama `br-small-cloud-b9f80tsv`, que guarda prod entera tal como estaba.

## Recomendación

- Commitear ya `db/schema.sql` y `db/rollback/2026-12-03-gago.sql`, porque prod ya está migrada.
- Mantener la rama backup hasta que el paso 4 esté en prod y probado; luego, borrarla.
- Si hiciera falta un `pg_dump` real: `winget install PostgreSQL.PostgreSQL.18` o los binarios zip de PG 18.

## Bloquea a Adrián

No.
