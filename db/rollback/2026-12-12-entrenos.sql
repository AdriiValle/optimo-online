-- Rollback del bloque «Entrenos importados de Strong y Hevy (12-dic-2026)» de db/schema.sql.
-- Solo para rama de prueba o emergencia. En emergencia, además revertir el commit de db/schema.sql
-- (si no, el siguiente `npm run db:migrate` vuelve a crearlo todo).
-- BORRA DATOS: las tablas workouts y workout_sets enteras. Hacer backup antes.
-- Uso en la rama de prueba: npm run db:rollback:prueba

BEGIN;

DROP TABLE IF EXISTS workout_sets;
DROP TABLE IF EXISTS workouts;

COMMIT;
