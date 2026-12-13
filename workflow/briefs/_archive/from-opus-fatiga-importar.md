# from-opus-fatiga-importar (paso 5: importar e historial)

**Hecho: parcial.** El backend y la pantalla funcionan, y lo comprobé contra la rama Neon de prueba: 28 de 29 comprobaciones pasan en la build de producción. Fallan dos puntos del Criterio y los dos vienen de `middleware.ts`, que queda fuera del brief:
- «Otro deportista → 404 al importar»: los POST con archivo dan **500**. Leer, borrar y abrir la página sí dan 404.
- «Sin sesión → 401»: el middleware redirige con 307 a `/login` antes de llegar a la ruta.

Además, la consola registra 2 líneas de red del 422 esperado (CSV ajeno). No hay ningún error de JS.

## Qué cambió (sin commit, rama `dev`)
- `lib/training/workouts.ts` (nuevo). Capa de datos:
  - `previewImport`: dice cuántos ya estaban, recuerda los emparejados anteriores y deja primero los ejercicios sin reconocer.
  - `importWorkouts`: una transacción con `INSERT … unnest … ON CONFLICT (athlete_id, started_at) DO NOTHING RETURNING`. Las series se insertan solo para los entrenos devueltos, en orden fijo por inicio.
  - `deleteImport`.
  - `workoutHistory`: de 20 en 20, con la lista de importaciones.
  - `catalogOptions`.
- `app/api/athletes/[id]/workouts/upload.ts` (nuevo). Hace dos cosas:
  - `guard`: patrón de `app/api/runs`, `canSeeAthlete` y 404.
  - `readUpload`: Content-Length > 4 MB + 256 KB da 413 antes de leer. La lectura real del cuerpo se corta al pasar el límite, así que un cuerpo troceado sin cabecera también da 413. `file.size > 4 MB` da 413 y un CSV ajeno o vacío da 422.
- `app/api/athletes/[id]/workouts/route.ts` (nuevo):
  - GET `?page=`.
  - POST: importa. Sin unidad da 422. El `mapping` se valida contra el catálogo y un id inexistente da 422.
- `app/api/athletes/[id]/workouts/preview/route.ts` (nuevo): POST con la vista previa. No escribe nada.
- `app/api/athletes/[id]/workouts/imports/[importId]/route.ts` (nuevo): DELETE de una importación entera. Si no es de ese deportista, da 404.
- `app/a/[id]/historial/page.tsx` (nuevo): mismo guard que `app/a/[id]/page.tsx`. Si salta 42P01, la página se abre con un aviso.
- `app/a/[id]/historial/historial-client.tsx` (nuevo). El flujo es: elegir CSV, vista previa (app, entrenos, fechas, series, «Ya estaban: no se cambian», nuevos, filas que no entran), kg/lb si el archivo no lo dice, emparejar con sugerencias + «Guardar sin músculos», guardar, lista de importaciones con «Quitar» y confirmación («Si alguno también estaba en otro archivo, vuelve a subirlo») y lista de entrenos desplegables con «Ver 20 más».
- `app/styles/historial.css`: solo tokens, con reglas de reduced-motion y contrast al final.

## Comprobaciones (salida real)
Script en el scratchpad, fuera del repo. Crea sus propios deportistas `p5-*` y una nutricionista desde la API de admin, y los borra al acabar. No toca a Lucía, Marco ni Nora.

Primero lo pasé en dev (`NEXT_DIST_DIR=.next-3011 npm run dev:prueba -- --port 3011`). Después lo repetí con la build `.next-b5` servida en 3011, poniendo `AUTH_URL=http://localhost:3011` solo en el entorno de ese proceso; `.env.prueba.local` no se tocó. Salida de la build:

```
PASA sin sesión → no entra (middleware redirige a /login) · 307→login ×4
PASA vista previa Strong: app y unidad por preguntar · 4 entrenos, 11 series, 0 ya estaban
PASA importar sin unidad → 422 con mensaje
PASA importar Strong → aparecen · insertados 4, series 11
PASA la hora se guarda tal cual (hora local del archivo, sin zona) · 2026-03-02 18:51
PASA importar Hevy → aparecen · insertados 2, series 5
PASA GET lista los de Strong y Hevy · 6 entrenos, 2 importaciones
PASA mismo archivo: la vista previa dice cuántos ya estaban · ya estaban 4 de 4
PASA mismo archivo otra vez → 0 nuevos
PASA archivo ampliado → solo el nuevo · ya estaban 4, insertados 1, series 2
PASA mismo entreno por las dos apps → una vez · ya estaban 1, insertados 0, filas en BD 1
PASA dos envíos a la vez → sin duplicados ni series huérfanas · 201/201, insertados 0+2, en BD 2 entrenos y 4 series, huérfanas 0
FALLA otro deportista → 404 en leer, vista previa, importar, borrar y página · 404,500,500,404,404
PASA nutricionista → 404 en leer, vista previa, importar, borrar y página · 404 ×5
PASA los 404 no tocaron lo de B
PASA archivo > 4 MB → 413 «El archivo pasa de 4 MB. Exporta un periodo más corto.»
PASA cuerpo > 4,25 MB por Content-Length → 413
PASA cuerpo troceado sin Content-Length > límite → 413
PASA CSV ajeno → 422 «No parece un archivo de Strong ni de Hevy. Expórtalo desde la app (CSV) y vuelve a probar.»
PASA archivo vacío → 422 «El archivo está vacío.»
PASA nombre con <script> sale como texto · escapado en HTML
PASA el emparejado se recuerda en la segunda importación · 1.ª: sin emparejar · 2.ª: antes → press-banca · guardado press-banca
PASA emparejado con un id que no existe → 422
PASA quitar una importación no toca las otras · quitados 2; otras 1→1, 1→1, 4→4
PASA quitar dos veces → 404
PASA 4 000 series en < 5 s · 4000 series en 609 ms
PASA historial de 20 en 20, del más reciente al más antiguo · 20+20, hay más: true
PASA página no válida → 422
PASA página: propio 200, admin 200, sin sesión a /login
28 pasan · 1 fallan
```

- Limpieza: «borradas 4 cuentas p5 · quedan p5: 0 · cuentas semilla intactas: 4/4». El script se niega a correr si alguna URL es `ep-fancy-dust-b9isyd8c` o si el endpoint no es `ep-nameless-cloud-b9j9qwrj`.
- Capturas a 375 y 1440, ocho estados en cada ancho: vacío, error con CSV ajeno, vista previa (unidad + 2 sin reconocer + 1 fila que no entra), guardado, entreno abierto, «ya estaban», confirmar quitar y quitado. Desborde horizontal: 0 px en todas. Consola: 2 entradas, ambas «Failed to load resource: 422» del CSV ajeno, que es la línea de red que escribe el navegador. No hay errores de JS. Están en `C:\Users\SISTELIN\AppData\Local\Temp\claude\a5873ea27c78cc3d\331b2e50-340b-428b-86f2-c79348362114\scratchpad\p5\shots\` (fuera del repo, temporal).
- `npx tsc --noEmit`: exit 0. `NEXT_DIST_DIR=.next-b5 npm run build`: exit 0, repetido después del último cambio. `git diff --quiet -- tsconfig.json next-env.d.ts`: exit 0, después del `git checkout` que pide el brief.
- Servidores de 3011 parados. Puerto libre. `.next-3011` y `.next-b5` borrados (eran míos e ignorados).

## Rondas
- Intensidad: G2
- Árbitros: 2 · bloqueantes: 1 cerrado (tsconfig/next-env) / 1 abierto fuera de alcance (sin sesión da 307, no 401; el cliente ya lo trata como sesión caducada)
- Listón: ✔ tokens, toques ≥44, color no es la única señal, reduced-motion/contrast, textos cortos en español · ✘ ninguno
- Criterio de hecho: ✘ «otro deportista → 404 al importar» (500, middleware) · ✘ «sin sesión → 401» (307, middleware) · ✘ «0 errores de consola» solo por las 2 líneas de red del 422 esperado

## Duda
1. **POST con archivo a la ruta de otro deportista da 500, no 404.** `middleware.ts:90-92` reescribe a `/__not_found`, y ese POST multipart llega a la página `_not-found`. Next lo toma por una Server Action: «Error: Failed to find Server Action». No se filtra nada y los datos de B quedan intactos (comprobado), pero no es un 404. Pasa igual en la ruta que ya existía `POST /api/athletes/[id]/photo`, así que el fallo es anterior a este paso. En dev era peor: la reescritura sale hacia `AUTH_URL` (3010), así que cuando el servidor de 3010 estaba caído todo lo cruzado daba 500 (ECONNREFUSED). Eso es cosa del montaje de prueba y no pasa en la build con `AUTH_URL` propia.
2. **Sin sesión no hay 401.** `middleware.ts:42-46` redirige con 307 a `/login` también las `/api/*`. La ruta devuelve 401 si llegara, pero por HTTP nunca llega. En el cliente, `res.redirected` se trata como sesión caducada.
3. **El paso 4 volvió a ensuciar `tsconfig.json`/`next-env.d.ts`.** Su servidor (`.next-3010`) los reescribió mientras trabajaba el árbitro 1; el árbitro no tiene herramientas de escritura. Los dejé limpios con `git checkout`, pero pueden volver a ensuciarse mientras siga ese servidor.
4. **Bug encontrado y corregido en mi código.** postgres.js pasa un parámetro `::timestamp` por `new Date()` (hora local del servidor) y lo convierte a UTC, así que se guardaban las 17:51 en vez de las 18:51 y las series no casaban. Ahora mando `text[]` y hago el cast en SQL. Quien escriba `timestamp` sin zona desde postgres.js con strings tiene el mismo riesgo; no lo busqué fuera de mi alcance.
5. **Rendimiento.** La consulta de «emparejado antes» no tiene índice en `workout_sets(athlete_id, exercise_name)`, y `db/schema.sql` no se podía tocar. Con 4 000 series va en 0,6 s; con historiales muy grandes habría que añadirlo.
6. **42P01.** Solo lo captura la página, que abre con un aviso. Las rutas API darían 500 si faltara la tabla. La regla 12 lo pide «solo en esa consulta», así que no lo amplié.

Decidí:
- Lo emparejado antes manda sobre el alias, porque es lo que eligió esa persona. «Sin músculos» se guarda como null y no cuenta como recordado.
- Al guardar se reenvía el archivo y se vuelve a leer en el servidor, porque no me fío de lo que mande el cliente.
- Los límites del lector (`filas`/`entrenos`) dan 413, porque el problema es el tamaño.
- La duración del entreno se muestra en «50 min» y no «50:00», porque se lee mejor.

## Recomendación
Un brief corto sobre `middleware.ts`: para `pathname.startsWith("/api/")`, devolver JSON en vez de redirigir o reescribir. Sin sesión, `401 UNAUTHENTICATED`. Donde hoy hace `rewrite("/__not_found")`, `404 NOT_FOUND`. Así se cierran los dos ✘ de este paso y el mismo 500 en `/photo`. Después hay que repetir las dos comprobaciones del script.

## Bloquea a Adrián
No. Es una corrección técnica en `middleware.ts`: no toca producto, dinero, legal, borrado de datos ni main.
