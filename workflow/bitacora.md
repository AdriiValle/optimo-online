# Bitácora

Guardados de este repo. No se abre en el triage.
Una línea: `YYYY-MM-DD HH:MM | ruta | una frase`.
La oficina tiene la suya, aparte.

2026-11-05 22:56 | workflow/session.md | look en main 5402204
2026-11-05 22:56 | workflow/context/decisions.md | OK merge look Óptimo+Apple
2026-11-05 22:52 | workflow/metricas.md | look coherencia Óptimo+Apple
2026-11-05 22:52 | workflow/session.md | look: 8 oleadas en dev; recorrido Visus local
2026-11-05 22:50 | workflow/session.md | look: oleada 7 en git; Opus a cierre
2026-11-05 22:45 | workflow/session.md | look: oleada 6 en git; Opus a nutrición
2026-11-05 22:42 | workflow/session.md | look: oleada 5 en git; Opus a análisis
2026-11-05 22:39 | workflow/session.md | look: oleada 4 en git; Opus a casa deportista
2026-11-05 22:36 | workflow/session.md | look: oleadas 1–3 en git; Opus a panel/ajustes
2026-11-05 22:34 | workflow/session.md | look: relance Opus oleada 1 (design-system)
2026-11-05 18:36 | workflow/session.md | look: PRO-CORTE session limit 22:20; oleada 1 aparcada
2026-11-05 18:21 | workflow/session.md | look renovar: Opus ejecuta las 8 oleadas
2026-11-05 18:16 | workflow/session.md | look coherencia: plan a Opus (Óptimo + Apple)
2026-11-05 14:10 | workflow/session.md | prod Amanda: alias al deploy 8a23f63
2026-11-05 11:42 | workflow/session.md | amistoso 14 gris+escudo blanco; 15 MD+1
2026-11-05 11:36 | workflow/session.md | semana parón Visus; cadena anterior el 12
2026-11-05 11:36 | workflow/context/decisions.md | parón 7–15; gym solo 12; amistoso fuera de MATCHES
2026-11-04 11:53 | workflow/context/decisions.md | OK merge dev→main 314ac1b

2026-11-04 11:45 | workflow/session.md | datos TS + lista sesión + look glass; HTML backup
2026-11-04 11:45 | workflow/context/decisions.md | plan-data fuente; Neon no escrito; main espera OK
2026-10-29 11:23 | workflow/session.md | se archiva el chat; Next + Neon EU + panel del jugador
2026-10-29 11:23 | workflow/handshake.md | Next en dev, Neon EU, HTML en main
2026-10-28 15:28 | workflow/session.md | velocidad: Neon en Frankfurt, una consulta por pantalla
2026-10-28 15:02 | workflow/session.md | app en local :3055; main espera OK
2026-10-28 15:02 | workflow/context/decisions.md | app multi-atleta en dev; HTML de main hasta OK
2026-10-28 15:02 | workflow/metricas.md | ciclo base multi-atleta
2026-10-28 14:45 | workflow/session.md | datos cerrados (120b6fa); opus al glass
2026-10-28 14:24 | workflow/session.md | plan cerrado; sonnet construye datos y pantallas
2026-10-28 14:20 | workflow/session.md | plan plataforma; Opus revisa antes de construir
2026-10-28 14:20 | workflow/handshake.md | la app pasa a varios deportistas, Neon propio, Visus piloto
2026-10-28 14:00 | workflow/session.md | se abre el plan; Adrián dicta mejoras
2026-10-22 10:16 | workflow/session.md | se retoma el plan Visus
2026-10-20 13:58 | workflow/session.md | OK → main: 21 oct + 29 oct
2026-10-20 13:58 | workflow/context/decisions.md | MD-2 isquios/sled; OK main
2026-10-20 13:58 | workflow/metricas.md | ciclo Visus 21+29
2026-10-20 13:42 | workflow/session.md | Knowledge: los 4 glúteo 1.5 ya estaban; from revisado
2026-10-20 13:39 | workflow/session.md | glúteo 21 oct en `dev` (`95f8e50`); from revisado
2026-10-20 13:39 | workflow/context/decisions.md | glúteo 1.5 = fuerza posterior MD-2
2026-10-20 13:31 | workflow/session.md | slice glúteo 21 oct: to-sonnet-gluteo-21
- 2026-11-03 10:40: session cadena-anterior cerrada (app+Knowledge).
- 2026-11-03 11:10: session cadena-posterior cerrada (app+Knowledge).
- 2026-11-15: plan de Visus semana 16-19 nov: lunes libre (blanco); anterior->martes, MD-4->miercoles, posterior+trineo->jueves. Codigo en lib/plan-data/calendar.ts + lib/plan.ts (kind md-movido); grabado en BD con db/upsert-semana-16-nov.ts --apply. Sin commit (esperando visto bueno de Adrian en localhost).
- 2026-11-15: quitadas las notas de copy de los dias movidos; sauna (10 min, 1 vez) lun 16 y mie 18 como seccion "Sauna" + marca en calendario. Subido a main y dev (6062b78), Vercel produccion Ready. En la rama feat/rediseno-apple los mismos cambios siguen SIN commit (mezclados con nutricion en lib/queries.ts): al mergear main a la rama, resolver iguales.

- 2026-11-25: session reescrita por W2 (2 Siguiente); session anterior entera:
    # Session
    
    Escrito: 2026-11-22 (calendario MD y semana 23-28 nov, subido a main)
    
    Objetivo: etiquetas MD según el día del partido y rutinas de la semana corta 23-28 nov.
    Hecho: day_plans regrabado 23-27 nov (23 MD+1, 24 MD+2, 25-27 MD-3/-2/-1; las 241 fechas coinciden con `MATCHES`); script `db/sync-md-calendario.ts <desde> <hasta> [--apply]`. MD+1 que no cae en domingo = rutina básica (base + 3 activaciones). MD+2 = base + activación aductores (básica + complementaria 2) + bloque «Cadera y glúteo» (6 ejercicios `md2-*`, sin vídeo aún) = 27 min. Sauna 23-25. Mié 25 MD-3 = cadena anterior v2; jue 26 MD-2 = base + tobillo + isquios básica y complementaria 1 + sled push.
    Vídeos MD+2 (23-nov): 7 vídeos sin sonido subidos a YouTube (no listados) y unidos a fichas de Knowledge (6 nuevas + bicho muerto) y a `protocols.json`/Neon (`db:set-videos` + `db:sync-videos`; ruta del CSV corregida en `db/set-protocol-videos.ts`). Los bloques «Cadera y glúteo» ahora son 7 ejercicios (zancada atrás con fitball añadida); día 24 libre.
    Siguiente: rutina habitual de MD-3 (palancas largas en plano frontal, Copenhague y glúteo excéntrico con giros): falta la lista de ejercicios de Adrián. Pendiente menor: reps/series de la zancada atrás con fitball (puestas por nosotros).
    
    ---- (anterior) ----
    
    Escrito: 2026-11-19 18:30 (velocidad k6, cerrado)
    
    Objetivo: velocidad con k6 en 2 rondas (local + Vercel) y arreglar dominio/móvil. Plan: `briefs/plan-velocidad-k6.md`.
    Hecho: región fra1 (antes iad1 con Neon en Frankfurt), `set_config` encadenado en `lib/rls.ts`, lecturas en tx paralelas, compra sin consulta extra, `loading.tsx`. En main (b765854) y desplegado. Vercel p95 de documento 1748 → 216 ms (checks 100 %). Informes: `briefs/k6-ronda1.md`, `k6-ronda2.md`.
    Dominio: `AUTH_URL` = app.optimosport.com (lo cambió Adrián); el host viejo optimo-online.vercel.app servía el deploy del 5-nov; Adrián dice que quitó sus referencias. El móvil: borrar icono y datos del sitio y volver a entrar por app.optimosport.com.
    Carpeta: desde el 19-nov el repo está en `Optimo\Entrenamientos online` (antes `…\Ricardo Visus`).
    Siguiente: arranques en frío en Vercel (primera petición 600-780 ms); `prepare: true` descartado (riesgo con migraciones dentro de tx). Lo anterior: perfil de Amanda (`npm run db:migrate`), peso del deportista.
    
    ---- (anterior) ----
    
    Escrito: 2026-11-17 13:00
    
    Objetivo: semana 16-22 nov de Ricardo Visus (partido pasa al domingo 22), sauna como tarjeta, jueves de isquios con más carga, paleta sin azul.
    
    Rama: `dev` → `main` (subido tras OK de Adrián el 17-nov)
    
    Local: http://localhost:3001 · Prod: https://optimo-online.vercel.app y https://app.optimosport.com
    
    ## Hecho (17-nov)
    
    - Partido Raków → domingo 22 (`MATCHES`); etiquetas: mar MD-5 anterior, mié MD-4 campo, jue MD-3 posterior, vie MD-2 con sled push, sáb MD-1, dom MD. Grabado con `db/upsert-semana-16-nov.ts --apply` (ahora cubre 16-22).
    - Sauna: tarjeta propia bajo la cabecera del día (fuera de la lista de sesión); los minutos solo cuentan entreno. Días con sauna: 16, 17, 18 (`SAUNA_DAYS`).
    - Jueves 19: hip thrust barra 60 kg, unilateral con mancuernas de 12,5 kg, salidas a cajón 2 series; sin trineo (pasa al viernes).
    - Paleta: `--accent*` en `tokens.css` pasa de azul a negro/gris.
    
    ## Siguiente
    
    - Perfil deportista de Amanda: falta `npm run db:migrate` (`nutritionist_set_athlete_profile`) y mostrarlo en admin.
    - Falta el peso del deportista (g/kg), desayuno/media mañana/merienda sin platos, 23 ingredientes sin alimento del catálogo.
    - Acceso Amanda: ver `secrets.local.md`.
- 2026-12-04 · Gago: migración en prod (aditiva, con backup), perfil del deportista, vacíos, Registro de carreras y recuperación, Análisis semanal/mensual. Todo en dev sin commit, pendiente del visto bueno de Adrián.
- 2026-12-08 · Visus: lunes 7 solo sauna, rutina MD+2 al miércoles 9; en main (52c98ae). Sale de session el Hecho del 2026-12-03 (calendario hasta mayo, en main).
- 2026-12-12 · Mapa de músculos cargados e importar de Strong y Hevy: terminados y probados en localhost contra la rama Neon `prueba-entrenos`. Sin commit del código, pendiente del visto bueno de Adrián. 7 encargos al fuerte, 2 rebriefs (mapa y pantalla de importar), 1 corte por límite de uso.
- 2026-12-12 · Visto bueno de Adrián al mapa de músculos y a la importación: código en `dev` (eab8319), sin subir. Hip thrust igualado en los dos catálogos. Falta publicar.
- 2026-12-13 · Publicado el mapa de músculos y la importación de Strong y Hevy (main 23d9f4d). Copia en Neon, migración y despliegue sin fallos. Falta que Adrián lo mire con su cuenta.
- 2026-12-13 · Adrián descarta la importación de Strong y Hevy: quitada en `dev` sin commit, falta su OK para publicar.
- 2026-12-13 · Adrián descarta la carga calculada: fuera del código; el monigote queda opcional en «Molestias» del diario. Probado en localhost, sin commit ni publicar. Se cierra el chat; se retoma desde `session.md`.
- 2026-12-13 · Publicado con el OK de Adrián: monigote opcional en «Molestias», fuera la carga calculada y la importación de Strong/Hevy (main eea9197). Falta su sí para borrar `workouts` y `workout_sets`.
- 2026-12-13 · Borradas de producción las tablas `workouts` y `workout_sets` (0 filas), con el sí de Adrián. Cerrado lo de Strong y Hevy.
- 2026-12-13 · Arreglado en localhost el diario que pisaba datos al cambiar de día; sin commit, falta el OK para publicar.
- 2026-12-13 · Publicado el arreglo del diario que pisaba datos al cambiar de día (main 540d708).
