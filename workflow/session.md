# Session
Escrito: 2026-12-13 15:17
- Objetivo: quitar la importación de Strong y Hevy (Adrián: «no me gusta nada… ninguno usa eso») y dejar solo el mapa de músculos.
- Rama: `main` 23d9f4d, publicado en app.optimosport.com el 2026-12-13 con el permiso de Adrián («publica Óptimo Online»). `dev` lleva lo mismo más estas notas y está sin subir: un push a `dev` despliega en Vercel (63 % del plan gratis); sube con el próximo trabajo.
- Hecho: 2026-12-13 · publicado el mapa de músculos y la importación de Strong y Hevy. Copia en Neon `backup-pre-entrenos` (`br-billowing-rain-b9g1e4hv`), migración ok (3 deportistas y 282 planes antes y después, tablas `workouts` y `workout_sets` creadas), un solo despliegue en verde, rutas nuevas piden sesión, 0 errores en los registros.
- Hecho: 2026-12-08 · Visus: lunes 7 solo sauna, su rutina MD+2 al miércoles 9, en main (52c98ae).
- Hecho: 2026-12-04 · Gago (running): registro de carreras, recuperación y Análisis en producción; backup en la rama Neon `br-small-cloud-b9f80tsv`.
- Abierto (Adrián): su OK para publicar la retirada. El código está quitado y probado en `dev` SIN commit (28 archivos, `from-opus-quitar-import.md`): `tsc` y build ok, fatiga 52 ok, mapa con los mismos porcentajes. En producción la importación sigue visible. Falta también que mire el mapa con su cuenta.
- Abierto: volver atrás está en «Al subir» de `workflow/briefs/_archive/plan-fatiga-import.md` (sin ensayar; versión anterior `optimo-online-5mvca93by`). El plan de días pasados cuenta como hecho, porque la app no guarda si la sesión se hizo.
- Abierto (de antes): segmentado de 4 pestañas apretado a 375 px; «Diario» viejo de Análisis cuenta molestias solo por nota; Visus: jornadas 20-34 sin hora y vacaciones (13-dic a 4-ene) por definir; con los primeros datos de Francisco, revisar Análisis en producción.
- Siguiente: con su OK, commit → `dev` a `main` → push de `main` → despliegue en verde → comprobar que `workouts` y `workout_sets` están vacías en producción y quitarlas con `db/rollback/2026-12-12-entrenos.sql` (si hay filas, parar y avisar). Después borrar ese archivo y su script, y en unos días las ramas Neon `backup-pre-entrenos` y `prueba-entrenos`.
- CURSOR: — · PRO-SEMANA: — · PRO-CERO: —
