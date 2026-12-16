# from-jefe-pro21-api · 2026-12-16

PRO-21: el middleware respondía mal en las API. Hecho en `dev`, sin push.

## Qué cambió
- `middleware.ts`: en `/api/*`, sin sesión responde **401 JSON** (`UNAUTHENTICATED`) en vez de 307 al login; y lo que no es tuyo da **404 JSON** (`NOT_FOUND`) en vez de reescribir a la página `/__not_found`. Esa reescritura era la causa de los 500: un POST con archivo contra una página revienta. Las páginas siguen igual: 307 al login sin sesión y la página de 404 si no es tuya. Lo público no cambia (`/login`, `/api/auth/*`, logos). No hay webhooks ni crons en la app.
- `app/api/athletes/[id]/photo/route.ts`: id que no es uuid → 404 (antes 500 en la base, también para el admin), en GET y POST.
- `scripts/verify-api-auth.ts`: prueba nueva, 25 casos. Solo lee: toda subida acaba en 401/404 antes de escribir.

## Pruebas
- Servidor propio en 3011 contra la rama Neon de prueba (`ep-nameless-cloud-b9j9qwrj`), nunca producción:
  `NEXT_DIST_DIR=.next-3011 npx tsx scripts/dev-prueba.ts env AUTH_URL=http://localhost:3011 node node_modules/next/dist/bin/next dev --port 3011`
  y `npx tsx scripts/dev-prueba.ts env AUTH_URL=http://localhost:3011 node node_modules/tsx/dist/cli.mjs scripts/verify-api-auth.ts`.
- Con el cambio: **25/25** (`PRO-21 OK`). Con el código de antes: **16 fallos** (7×307, 6×500, 3×404 en HTML en vez de JSON). Así la prueba detecta el fallo.
- `npx tsc --noEmit`: 0. Lint: el repo no tiene lint configurado. No hay suite de tests; `rls-recorrido.ts` no lo pasé porque escribe en la base (el encargo pedía solo lectura).
- Ojo al probar en otro puerto: `next-auth` reescribe la URL con `AUTH_URL`. Si `AUTH_URL` apunta a 3010 y el servidor va en 3011, el rewrite a `/__not_found` cae en el otro servidor y borra la sesión. Es un artefacto de la prueba; en producción `AUTH_URL` es el mismo dominio. Por eso `env AUTH_URL=...` en los comandos.
- `tsconfig.json` y `next-env.d.ts` (los toca Next al arrancar) devueltos con `git checkout --`; `.next-3011` borrado.

## Lo que no comprobé
- `next build` ni producción/preview (sin push, a propósito).
- El cliente ante un 401: antes, con la sesión caducada, un `fetch` seguía el 307 y recibía el HTML del login; ahora recibe 401 JSON y verá su mensaje de error en vez de un fallo al leer el JSON. No lo miré pantalla a pantalla.
- Otras rutas `/api/athletes/[id]/*` (profile, nutrition, PATCH) con id que no es uuid, siendo admin: probablemente 500 igual que la foto. Fuera del encargo: queda como siguiente.

## Remate (mismo día, encargo del máster)
- `app/api/athletes/[id]/route.ts` (PATCH), `profile/route.ts` (GET y PATCH, en `authorize`) y `nutrition/route.ts` (PATCH): id que no es uuid → 404 JSON antes de tocar la base, también siendo admin. Mismo `z.string().uuid()` que la ruta de foto. No hay más rutas bajo `/api/athletes/[id]/` (foto ya estaba).
- `verify-api-auth.ts`: +8 casos de admin (4 rutas × id que no es uuid / que no existe), con cuerpos válidos para que decida el id. Ahora son 33.
- Con el cambio: **33/33**. Con a91db4d: **4 fallos**, los 4 de «no es uuid» con 500. Los de «no existe» ya daban 404, porque `athleteById` y los `update … where id` no encuentran fila. Esas pruebas no escriben: con un id que no existe no se toca ninguna fila, y el PATCH de perfil deshace la transacción.
- `tsc`: 0. Misma rama Neon de prueba (`ep-nameless-cloud-b9j9qwrj`), servidor propio en 3011 ya parado; `tsconfig.json` y `next-env.d.ts` devueltos.
