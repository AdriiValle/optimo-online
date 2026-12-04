-- Rollback del bloque «Francisco Gago (3-dic-2026)» de db/schema.sql.
-- Solo para rama de prueba o emergencia. En emergencia, además revertir el commit de db/schema.sql
-- (si no, el siguiente `npm run db:migrate` vuelve a crearlo todo).
-- BORRA DATOS: la tabla runs entera y las 7 columnas nuevas. Hacer backup antes.
-- Uso: psql "$DATABASE_URL_UNPOOLED" -v ON_ERROR_STOP=1 -f db/rollback/2026-12-03-gago.sql

BEGIN;

-- Cuerpo del trigger tal como estaba antes (db/schema.sql, sin la línea de hr_zones).
CREATE OR REPLACE FUNCTION athletes_keep_nutrition_fields() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF current_setting('app.current_role', true) = 'athlete' THEN
    NEW.allergies := OLD.allergies;
    NEW.intolerances := OLD.intolerances;
    NEW.show_numbers := OLD.show_numbers;
    NEW.target_overrides := OLD.target_overrides;
    NEW.diet_goal := OLD.diet_goal;
  END IF;
  RETURN NEW;
END;
$$;

DROP TABLE IF EXISTS runs;

ALTER TABLE diaries
  DROP COLUMN IF EXISTS hrv_score,
  DROP COLUMN IF EXISTS ans_balance,
  DROP COLUMN IF EXISTS sleep_rating,
  DROP COLUMN IF EXISTS pain,
  DROP COLUMN IF EXISTS pain_zone;

ALTER TABLE athletes
  DROP COLUMN IF EXISTS hr_max,
  DROP COLUMN IF EXISTS hr_zones;

COMMIT;
