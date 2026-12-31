# Tareas — 002 Cuentas, árbol propio y aislamiento entre familias
- **Plan:** [plan.md](plan.md)
- **Issue:** #18
- **Estado:** Aprobada. Son 17 tareas, más del máximo de 10: autorizado por el usuario el 2026-12-29. [Cambio 2026-12-30] Repaso de Value Objects (plan, 1.6): cambian T9 a T16 y se añade T18, que va entre T11 y T12. Con ella son 18, autorizadas por el usuario el 2026-12-30.

Reglas comunes:
- Cada tarea sigue el ciclo Rojo-Verde-Refactor, un test cada vez. Los valores están en «Ejemplos por requisito» de la spec.
- **Al acabar cada tarea se para** y se espera el visto bueno del usuario.
- «En verde» incluye siempre `npm test`, `npm run lint` y `npm run typecheck`. Las tareas con migración o tests de base de datos añaden `npm run test:integration`, que necesita Docker.
- `npm run quality` completo se exige en V1: antes, knip avisaría de código que aún no se usa.
- Migraciones con `npm run db:new`, probadas con `npm run db:reset`, y tipos con `npm run db:types`. Nunca contra la base de datos remota.
- Rutas: `auth/` y `arbol/` están en `src/features/`; los tests, en `test/unit/` con la misma ruta.

## Base de datos

- [x] T1 — Supabase local como producción, y comprobar lo que el plan supone de Auth · Plan: 1.2, 2 (`config.toml`), R1 · RF: base de RF-1 a RF-5, RF-46, RF-49
  - Ficheros: `supabase/config.toml`, `supabase/templates/enlace.html`, `test/integration/soporte/{sql,correo,cuentas}.ts`, `test/integration/auth/supuestos.test.ts`
  - Tests (en orden): el correo llega en español, con `#codigo=` y sin el número a la vista → mirar `auth.users` no gasta el código → `verifyOtp` funciona desde otro cliente → un segundo envío anula el primero → a los 61 minutos no sirve → una cuenta confirmada recibe otro enlace → 72 bytes se aceptan y 73 no → borrar la cuenta con SQL funciona
  - Nota: tras cambiar `config.toml` hay que ejecutar `npm run db:stop` y `npm run db:start`.
  - Hecho cuando: esos tests están en verde. **Si alguno falla, se para y se revisa el plan.**
  - Hecha (2026-12-29): `test:integration` 14/14 (todos los supuestos se cumplen), `npm test` 374/374, `quality` y `typecheck` en verde.

- [x] T2 — Cuentas pendientes y completas · Plan: P1, P2, P4, A1 · RF: RF-3, RF-4, RF-5, RF-8, RF-35
  - Ficheros: migración `crear_cuentas`, `src/lib/supabase/database.types.ts`, `test/integration/auth/cuentas.test.ts`
  - Tests (en orden): registrada es pendiente → elegir contraseña la completa → contraseña puesta al crearla sigue pendiente → los cuatro estados, con 30 y 61 segundos → vigencia a 59 y 61 minutos → código vacío, alterado o de cuenta completa → la clave pública no puede llamar a las dos funciones
  - Hecho cuando: esos tests están en verde y la cabecera explica cómo revertir.
  - Hecha (2026-12-29): `test:integration` 31/31, `npm test` 374/374, `test:coverage`, `lint`, `typecheck` y `snyk code test` (0 hallazgos) en verde. `db:types` necesitó `SUPABASE_DB_PASSWORD=postgres` delante.
  - Corregida (2026-12-31, #21): el trigger daba por completa una cuenta pendiente que pedía otro enlace. Se arregla en la migración `recuperar_contrasena`, con su test en `cuentas.test.ts` (spec 003, RF-27).

- [x] T3 — Árboles, miembros, personas y filiaciones, con sus permisos · Plan: 2 (Tablas), P15 a P17 · RF: RF-21, RF-22, RF-24, RF-28, RF-29, RF-43, RF-44, RF-45
  - Ficheros: migración `crear_arboles`, tipos, `test/integration/bd/aislamiento.test.ts`
  - Tests (en orden): el Propietario lee su árbol → quien no es miembro obtiene 0 filas → sin sesión, nada → qué puede escribir cada rol → no se puede ser miembro ni cambiar de rol → no se puede borrar ni mover → cada uno ve solo su pertenencia y nunca `propietario_id` → borrar una cuenta borra su árbol y respeta los ajenos
  - Hecho cuando: esos tests están en verde con dos familias, los tres roles, sin ser miembro y sin sesión.
  - Hecha (2026-12-29): `test:integration` 64/64, `npm test` 374/374, `test:coverage`, `lint`, `typecheck` y `snyk code test` (0 hallazgos) en verde. `db:types` ya no necesita la contraseña delante (arreglado en `scripts/db.sh`).

- [x] T4 — Crear árbol con límite y nombre válido en Postgres · Plan: P14, P18 · RF: RF-12 a RF-16, RF-31, RF-41, RF-52
  - Ficheros: migración `limitar_arboles`, tipos, `test/integration/bd/arboles.test.ts`
  - Tests (en orden): crea árbol y Propietario → nombre de 0, 1, 100 y 101 caracteres → recorte de tabulador y espacio de no separación → el segundo se rechaza → ser Lector no cuenta → límite 2 y vuelta a 1 → dos peticiones a la vez → cuenta pendiente rechazada
  - Hecho cuando: esos tests están en verde y nunca queda un árbol sin Propietario.
  - Hecha (2026-12-30): `test:integration` 82/82, `npm test` 374/374, `test:coverage`, `lint`, `typecheck` y `snyk code test` (0 hallazgos) en verde. De paso, en T3: el `insert` de `personas` y `filiaciones` se limita por columnas y `creada_en` la pone siempre la base de datos.

- [x] T5 — Reglas de las fichas en Postgres, con los mismos casos que la aplicación · Plan: 2 («Hoy», Espacios, Fechas), 3b · RF: RF-20, RF-31, RF-40, RF-52
  - Ficheros: migración `validar_fichas`, `test/casos/fichas.ts`, `src/shared/utils/texto.ts`, `arbol/domain/persona.ts`, sus tests y `test/integration/bd/{fichas,concurrencia}.test.ts`
  - Tests (en orden): 100 y 101 emojis en TypeScript → casos de la spec 001 contra el dominio → los mismos contra Postgres → funciones de fecha en rejilla contra las de TypeScript → «hoy» en invierno y en verano → 500 fichas por árbol → dos altas a la vez con 499 → el rechazo no revela nada a quien no es miembro
  - Hecho cuando: los mismos casos pasan en las dos capas y los tests de `persona` que ya existían siguen en verde.
  - Hecha (2026-12-30): `test:integration` 153/153, `npm test` 437/437, `test:coverage`, `quality`, `typecheck` y `snyk code test` (0 hallazgos) en verde; `test:mutation` 98,64 %. Los casos compartidos están en `test/casos/fichas.ts`.

- [x] T6 — Reglas de progenitores en Postgres, también con operaciones simultáneas · Plan: P15, 3b · RF: RF-21, RF-30, RF-31
  - Ficheros: migración `validar_progenitores`, `test/casos/progenitores.ts`, sus tests unitarios y `test/integration/bd/{progenitores,concurrencia}.test.ts`
  - Tests (en orden): casos contra el dominio → los mismos contra Postgres, con el mismo motivo → 12 años al editar, con progenitor y con hijo → personas de árboles distintos → varias filas en una petición → dos progenitores a la vez → ciclo cruzado a la vez, 20 veces
  - Hecho cuando: las dos capas coinciden en todos los casos.
  - Hecha (2026-12-30): `test:integration` 201/201, `npm test` 475/475, `test:coverage`, `quality` y `typecheck` en verde. Los casos compartidos están en `test/casos/progenitores.ts`. Sin cambios en `src/`. El test de T3 de personas de árboles distintos espera ahora `ficha_no_disponible` en vez del error de clave ajena.

## Cuentas

- [x] T7 — Reglas de email, contraseña y vuelta, y piezas compartidas · Plan: P9, 2 (Compartido) · RF: RF-2, RF-11, RF-33, RF-46, RF-50
  - Ficheros: `auth/domain/{email,contrasena}.ts`, `src/shared/utils/{formulario,rutas}.ts`, `src/shared/hooks/useEnvio.ts`, `src/shared/components/{Campo,AvisoDePruebas}.tsx`, los importadores de `arbol/` y sus tests
  - Se eliminan: `arbol/presentation/{AvisoTemporal,CampoFicha}.tsx` y `arbol/presentation/hooks/useEnvio.ts`
  - Tests (en orden): email normalizado y no válido → contraseña vacía, corta, larga en letras y en bytes, y distinta → un solo motivo → `volver` a otro dominio → el texto exacto del aviso → los formularios de fichas siguen igual
  - Hecho cuando: esos tests están en verde y `domain/` y `utils/` tienen el 100 % de cobertura.
  - Hecha (2026-12-30): `npm test`, `test:coverage`, `quality`, `typecheck`, `build`, `test:integration` 201/201 y `snyk code test` (0 hallazgos) en verde; `test:mutation` en verde. `leerTexto` trata como vacío un texto con el carácter nulo. `useEnvio` recibe la funcionalidad que envía. `e2e/home.spec.ts` y la imagen visual aún esperan la advertencia de la spec 001: se actualizan en T17.

- [x] T8 — Sesión en el servidor y proxy · Plan: 1.3, 1.4, P13 · RF: RF-11, RF-25, RF-36, RF-37
  - Ficheros: `src/lib/supabase/{server,admin,sesion}.ts`, `src/proxy.ts` y sus tests
  - Tests (en orden): tabla de método, ruta y sesión → un `POST` nunca se redirige → Auth caído no es «sin sesión» → cuenta borrada es «sin sesión» → cookie `httpOnly` con la duración máxima → la IP del visitante solo va con la clave secreta
  - Nota: `/personas` se protege en T15; hasta entonces sigue siendo la aplicación actual.
  - Hecho cuando: esos tests están en verde y solo `admin.ts` lee `SUPABASE_SECRET_KEY`.
  - Hecha (2026-12-30): `npm test` 572/572, `test:coverage`, `quality`, `typecheck`, `build`, `test:integration` 201/201 y `snyk code test` (0 hallazgos) en verde; `test:mutation` 98,71 %. La decisión del proxy es `destinoDelProxy`, en `shared/utils/rutas.ts`. Con Auth sin responder o sin cupo, el proxy no borra las cookies. Los 3 E2E que aún esperan la advertencia de la spec 001 fallan igual con y sin proxy (T17).

- [x] T9 — Registrarse y pedir otro enlace · Plan: P2, P3, A4 a A6 · RF: RF-1, RF-2, RF-3, RF-33, RF-34, RF-35, RF-47
  - Ficheros: `auth/{enlace,actions,textos}.ts`, `auth/{FormularioEmail,RevisaTuCorreo}.tsx`, `src/app/(cuenta)/{layout,registro/page,pedir-enlace/page}.tsx`, `next.config.ts` (`logging`), `docs/adr/0002-…md` (propuesto) y sus tests
  - Tests (en orden): email no válido no llama a nada → la respuesta llega antes de que termine el envío → la misma respuesta en los cuatro estados → al pedir enlace no se crea la cuenta → fallo y cupo reportados sin el email → «hace menos de 1 minuto» no se reporta → Auth caído, reintentar → doble pulsación
  - Value Objects [Cambio 2026-12-30]: `pedirEnlace` recibe `Email`; la acción convierte el texto con `validarEmail`.
  - Hecho cuando: esos tests están en verde y, con `npm run dev:local`, el correo llega a http://127.0.0.1:54324.
  - Hecha (2026-12-30): `npm test` 607/607, `test:coverage`, `quality`, `typecheck`, `build`, `test:integration` 201/201 y `snyk code test` (0 hallazgos) en verde; `test:mutation` 98,71 %. Probado con `dev:local`: llega el correo y su código sirve desde otro cliente. El enlace «Iniciar sesión» apunta a `/entrar`, que llega en T11. ADR 0002 redactado, «propuesto».

- [x] T10 — Elegir contraseña con el enlace · Plan: P4, P5, P7, P8 · RF: RF-4, RF-5, RF-34, RF-46, RF-49
  - Ficheros: `auth/enlace.ts`, `auth/actions.ts`, `auth/{FormularioContrasena,EnlaceNoValido}.tsx`, `src/app/(cuenta)/elegir-contrasena/page.tsx`, `src/instrumentation-client.ts` y sus tests
  - Tests (en orden): el código sale de la dirección antes de iniciar Sentry → abrir no gasta → enlace no válido, con y sin sesión → contraseña no válida no gasta y vacía los campos → correcta completa e inicia sesión → caducado entre abrir y guardar → fallo tras gastar el enlace, sin tocar las cookies
  - Value Objects [Cambio 2026-12-30]: primero, retocar `auth/domain/contrasena.ts` y su test (T7): `validarContrasena` devuelve `{ ok: true, contrasena: Contrasena }` o el error. `completarCuenta({ codigo, contrasena })` exige `Contrasena`.
  - Hecho cuando: esos tests están en verde y, en local, el enlace funciona desde otro navegador.
  - Hecha (2026-12-30): `npm test` 652/652, `test:coverage`, `quality`, `typecheck`, `build`, `test:integration` 201/201 y `snyk code test` (0 hallazgos) en verde; `test:mutation` 98,77 %. Flujo probado contra Supabase local en el puerto 3100 con dos navegadores. El código se aparta en `shared/utils/codigo-del-enlace.ts` y la página se carga de nuevo: la entrada de rendimiento del documento conservaba la dirección original. Además, `lib/sentry/options.ts` deja de recoger cuerpos, cookies, IP y variables locales (`sendDefaultPii` no existe en Sentry 11). `/arboles` da 404 hasta T14.

- [x] T11 — Iniciar y cerrar sesión · Plan: P10 a P12 · RF: RF-6 a RF-10, RF-34, RF-50, RF-51
  - Ficheros: `auth/{sesion,actions}.ts`, `auth/{FormularioEntrar,CerrarSesion}.tsx`, `src/app/(cuenta)/entrar/page.tsx`, `src/shared/components/RecargarAlVolver.tsx` y sus tests
  - Tests (en orden): campos vacíos → entrar y volver a la pantalla pedida → el mismo mensaje sin cuenta, con contraseña errónea y pendiente → conserva el email y no la contraseña → demasiados intentos → cerrar solo esta sesión → si Auth no responde, las cookies siguen y se ofrece reintentar
  - Value Objects [Cambio 2026-12-30]: `iniciarSesion` recibe `Email` y la contraseña como texto, sin las reglas de `Contrasena` (plan, 1.6).
  - Hecho cuando: esos tests están en verde.
  - Hecha (2026-12-30): `npm test` 705/705, `test:coverage`, `test:integration` 201/201, `test:mutation`, `quality`, `typecheck`, `build` y `snyk code test` (0 hallazgos) en verde. Flujo probado contra Supabase local en el puerto 3100 con dos navegadores. `lib/supabase/server.ts` ya no deja que un 429 o un 5xx borren las cookies de sesión (pendiente de T8). «Cerrar sesión» se monta en las pantallas de la cuenta y en las actuales del árbol (`app/_components/Marco.tsx`); T14 y T15 deben usar ese marco. `/arboles` da 404 hasta T14. E2E: 5 fallos por el texto nuevo del aviso (RF-33), para T17.

## Árbol

- [x] T18 — Identificador de persona como Value Object [Cambio 2026-12-30] · Plan: 1.6 · RF: base de RF-21, RF-26, RF-42
  - Va antes de T12: así los casos de uso nuevos nacen con el tipo.
  - Ficheros: `arbol/domain/persona-id.ts` (nuevo); `arbol/domain/{persona,arbol,filiacion,ficha,edicion}.ts`, `arbol/application/*.ts`, `arbol/composition.ts`, `arbol/presentation/{actions,abrirFicha}.ts` y los componentes que reciben un id; un ayudante de tests que da un UUID fijo por nombre, y los tests que usan ids como `"ana"`
  - Tests (en orden): UUID válido → en mayúsculas se normaliza → vacío y mal formado dan `null` → una acción con un id mal formado responde «ficha no disponible» y no cambia nada
  - Hecho cuando: esos tests y los anteriores están en verde, el único `as PersonaId` está en `persona-id.ts` y la aplicación se comporta igual.
  - Validado (2026-12-30): 717 tests y 201 de integración en verde; cobertura, `typecheck`, `quality`, `build` y `snyk code test` sin incidencias. E2E en una copia temporal (el puerto 3000 estaba ocupado): fallan los mismos 5 por el texto del aviso (T17); cambiando solo ese texto, los 12 funcionales pasan.

- [x] T12 — Roles, nombre, límite y casos de uso por árbol · Plan: P19, 2 (Árbol) · RF: RF-13 a RF-18, RF-24 a RF-27, RF-32, RF-38, RF-39, RF-42
  - Value Objects [Cambio 2026-12-30]: `ArbolId`, `NombreArbol` y `Rol` (plan, 1.6). Los puertos los piden: `abrir(ArbolId)`, `crear(NombreArbol)`. Un id mal formado no adelanta su rechazo: se añade ese caso al orden de RF-42.
  - Ficheros: `arbol/domain/{acceso,arboles,arbol-id,nombre-arbol}.ts`, `arbol/application/*.ts` y sus puertos, `arbol/infrastructure/in-memory-arbol-repository.ts`, `arbol/composition.ts` (un único árbol fijo hasta T15) y sus tests
  - Tests (en orden): qué permite cada rol → nombre y límite → orden de «Mis árboles» → orden de los motivos de RF-42 → un rechazo no guarda → Postgres rechaza y la segunda comprobación también → Postgres rechaza y la aplicación sigue aceptando: desacuerdo, sin repetir el guardado
  - Hecho cuando: esos tests están en verde, el núcleo tiene el 100 % de cobertura y la aplicación actual funciona igual.
  - Hecha (2026-12-30): `npm test` 790/790, `test:coverage` (núcleo al 100 %), `quality`, `typecheck`, `build` y `snyk code test` (0 hallazgos) en verde; `test:mutation` 98,44 %. Los rechazos del almacén llegan al caso de uso ya en el vocabulario de la aplicación (`Rechazos`, en el puerto): la traducción de los códigos de Postgres es de T13. El repositorio en memoria vuelve a comprobar las reglas al guardar, como los triggers. `almacenCompartido` sigue hasta T15.

- [x] T13 — Guardar los árboles en Supabase · Plan: P20, 3c · RF: RF-17, RF-19, RF-20, RF-21, RF-32
  - Ficheros: `arbol/infrastructure/{supabase-arbol-repository,supabase-mis-arboles-repository,errores}.ts`, `test/integration/arbol/*.test.ts`
  - Tests (en orden): crear árbol, ficha y vínculo, y leerlos → el orden de creación se conserva → árbol ajeno, inexistente o `id` mal formado dan lo mismo → cada código de Postgres se traduce → 500 fichas con 999 vínculos se leen enteras → un fallo de red no es «no disponible»
  - Value Objects [Cambio 2026-12-30]: las filas se convierten con `leerPersonaId`, `leerArbolId`, `leerRol` y `esFechaParcial`, sin `as`. Un id o una fecha que no pasen son datos corruptos; un rol desconocido se deniega.
  - Hecho cuando: esos tests están en verde.
  - Hecha (2026-12-30): `npm test` 790/790, `test:coverage`, `test:integration` 239/239, `quality`, `typecheck`, `build` y `snyk code test` (0 hallazgos) en verde. El máximo real son 997 vínculos, no 999: sin ciclos y con dos progenitores, 500 fichas no admiten más. En un cambio o un borrado, RLS no da 42501 sino 0 filas: el adaptador responde `ficha_no_disponible` (o `sin_permiso` al renombrar) y `aplicar` vuelve a mirar el rol. Además de los ficheros previstos, `infrastructure/{filas,sesion}.ts`. La interfaz sigue en memoria hasta T14 y T15.

- [x] T14 — «Mis árboles» y crear árbol · Plan: 2 (Árbol, Rutas) · RF: RF-9, RF-12 a RF-18, RF-33, RF-34, RF-53
  - Ficheros: `arbol/presentation/{MisArboles,SeccionMisArboles,FormularioArbol}.tsx`, `arbol/presentation/{actions,textos}.ts`, `arbol/composition.ts`, `src/app/(privado)/{layout,arboles/page,arboles/nuevo/page}.tsx` y sus tests
  - Tests (en orden): sin árboles → propios y compartidos con su rol → al límite no se ofrece crear → error con reintento, sin decir que no hay → nombre no válido → rechazo por límite, con enlace → doble pulsación
  - Value Objects [Cambio 2026-12-30]: la acción de crear pasa el texto y el caso de uso lo convierte con `validarNombreArbol`, después de comprobar la sesión (RF-42).
  - Hecho cuando: esos tests están en verde y, en local, un árbol creado aparece en la lista.
  - Hecha (2026-12-30): `npm test` 816/816, `test:coverage`, `test:integration` 239/239, `quality`, `typecheck`, `build` y `snyk code test` (0 hallazgos) en verde; sin `test:mutation`, porque no cambian `domain/` ni `application/`. Flujo probado contra Supabase local en el puerto 3100. El enlace de cada árbol (`/arboles/<id>`) da 404 hasta T15. La sesión cerrada al crear se avisa dentro de `FormularioArbol`: T15 puede pasarlo a `SesionCerrada`.

- [x] T15 — Pasar las fichas a su árbol · Plan: 2 (Árbol, Rutas), 1.4 · RF: RF-11, RF-19, RF-20, RF-22, RF-26, RF-27, RF-37, RF-48
  - Ficheros: `arbol/composition.ts`, `arbol/presentation/` (acciones, secciones, enlaces, `ArbolNoDisponible.tsx`, `SesionCerrada.tsx`), las rutas de `src/app/(privado)/`, `next.config.ts` (`/`), `src/proxy.ts` y sus tests
  - Se eliminan: `src/app/(arbol)/` y `almacenCompartido`
  - Tests (en orden): cada acción exige sesión → árbol ajeno e inexistente, la misma respuesta → sesión cerrada conserva lo escrito → ficha de otro árbol → enlaces de la spec 001 → `/` con y sin sesión
  - Value Objects [Cambio 2026-12-30]: páginas y acciones convierten los ids de la URL al entrar. Los enlaces se forman con `{ arbolId, personaId }`, ya tipados.
  - Nota: es la tarea más grande. Partirla dejaría la aplicación a medias. Los E2E quedan en rojo hasta T17.
  - Hecho cuando: esos tests están en verde y, en local, las fichas siguen tras reiniciar.
  - Hecha (2026-12-30): `npm test` 855/855, `test:coverage`, `test:integration` 239/239, `test:mutation` 98,56 %, `quality`, `typecheck`, `build` y `snyk code test` (0 hallazgos) en verde. Flujo probado contra Supabase local en el puerto 3100 con varios navegadores: las fichas siguen tras reiniciar. Tras crear un árbol se sigue yendo a «Mis árboles». Con la sesión anulada en el servidor, el envío borraba las cookies y Next repintaba la pantalla: ahora ni el proxy (en un envío) ni las acciones del árbol las borran, y `FeatureBoundary` deja pasar las redirecciones de Next. `arbol.ficha_guardada` lleva `primera` al crear. Los E2E quedan en rojo hasta T17.

- [x] T16 — Permisos en pantalla y cambiar el nombre · Plan: 2 (Árbol) · RF: RF-23, RF-24, RF-25, RF-34, RF-38, RF-39
  - Ficheros: `arbol/presentation/{ListaPersonas,Ficha,SeccionEdicion,SoloConsulta,FormularioArbol}.tsx`, `arbol/presentation/actions.ts`, `src/app/(privado)/arboles/[arbolId]/nombre/page.tsx`, `supabase/seed.sql` y sus tests
  - Tests (en orden): el Lector no ve opciones → abre la edición por URL → solo el Propietario ve cambiar el nombre → nombre válido y no válido → un Editor que pasa a Lector no puede guardar
  - Value Objects [Cambio 2026-12-30]: cambiar el nombre usa `NombreArbol`, igual que crear; la pantalla pregunta a las funciones de `acceso.ts`, no compara roles.
  - Hecho cuando: esos tests están en verde y las cuentas de `seed.sql` permiten probar los tres roles en local.
  - Añadido [Cambio 2026-12-30], pedido por el usuario: la pantalla de un árbol (la de su lista) muestra el nombre del árbol como título, y se actualiza al cambiarlo.
  - Hecha (2026-12-30): `npm test` 892/892, `test:coverage`, `test:integration` 242/242, `test:mutation`, `quality`, `typecheck`, `build` y `snyk code test` (0 hallazgos) en verde. Además de los ficheros previstos, `SeccionNombre.tsx`; las lecturas de lista y ficha devuelven también el rol (y la lista, el nombre). `seed.sql` crea `ana` (Propietaria), `eva` (Editora) y `luis` (Lector) `.prueba@example.com`, contraseña `robles-1867`, con «Familia Robles», y lo comprueba `test/integration/bd/seed.test.ts`. Flujo probado contra Supabase local en el puerto 3100 con los tres roles. Los E2E quedan en rojo hasta T17.

- [x] T17 — E2E de las dos familias · Plan: 3b (E2E) · RF: RF-1, RF-4 a RF-6, RF-10 a RF-12, RF-19, RF-26, RF-33, RF-48, RF-49
  - Ficheros: `e2e/{cuentas,aislamiento,arbol,home}.spec.ts`, `e2e/fixtures.ts`, `e2e/pages/*.ts`, `e2e/visual/formulario.spec.ts` y sus imágenes
  - Tests: los cinco grupos del plan
  - Hecho cuando: `npm run test:e2e` está en verde dos veces seguidas.
  - Hecha (2026-12-30): `npm run test:e2e` 19/19 (Chromium y visual, los de la fase MVP) dos veces seguidas; `npm test` 892/892, `test:coverage`, `typecheck`, `quality`, `build` y `snyk code test` (0 hallazgos) en verde. Sin cambios en el código de producción. Las dos imágenes visuales se han regenerado: aviso de RF-33 y botón «Cerrar sesión». Además de los ficheros previstos, `e2e/correo.ts`, que reutiliza el lector de Mailpit de `test/integration/soporte/`.

## Validación
- [x] V1 — Comprobaciones automáticas: `npm run quality`, `npm run typecheck`, `npm run test:coverage`, `npm run test:mutation`, `npm run test:integration`, `npm run build`, `npm run test:e2e` y `snyk code test`; diff revisado, sin secretos.
  - Hecho cuando: todo está en verde y en `.next/static` no aparece ninguna clave de Supabase.
- [x] V2 — **Usuario.** Con `npm run dev:local`, la demostración de la spec («Criterios de finalización»), con teclado. En Safari y Firefox: cerrar sesión y volver atrás, y cerrar el navegador y seguir dentro. Validada por el usuario el 2026-12-30.
  - Hecho cuando: el usuario da la implementación por validada.
- [x] V3 — **Usuario.** Tras publicar, registro completo con un email propio. Hecha por el usuario en producción el 2026-12-31: llega el correo, elige contraseña y crea su árbol.
  - Hecho cuando: el correo llega desde info@kintela.es, en español, y su enlace funciona en otro dispositivo.
- [x] V4 — Documentación del apartado final del plan.
  - Hecho cuando: describe lo que hay publicado.

## Tareas del usuario, fuera del repositorio
Van después de V2 y **antes del merge a `main`**. Los agentes no las hacen. Los nombres del panel de Supabase pueden variar algo.

- [x] U1 — Clave secreta. En Supabase, Project Settings → API Keys, copia una clave `sb_secret_…`. En Vercel, Settings → Environment Variables, créala como `SUPABASE_SECRET_KEY`, de tipo «Sensitive», para Production y Preview, sin prefijo `NEXT_PUBLIC_`. Añádela también a `.env.local` si vas a usar `npm run dev`. La variable ya existía en Vercel (2026-12-30). [2026-12-31] El valor era erróneo (401 `bad_checksum`, ningún correo salía); el usuario lo cambió y redesplegó.
- [x] U2 — Direcciones. En Authentication → URL Configuration: Con las direcciones del dominio y de `arbol-genealogico-inky.vercel.app`. El CNAME del dominio está creado en Hostalia, pendiente de publicarse. [2026-12-31] El dominio ya responde.
  - Site URL: `https://arbolgenealogico.kintela.es`
  - Redirect URLs: `https://arbolgenealogico.kintela.es/elegir-contrasena` y, solo si quieres completar registros en una preview, la dirección de esa preview terminada en `/elegir-contrasena`.
- [x] U3 — Correo. En Authentication, configuración de SMTP: actívalo con el servidor, el puerto, el usuario y la contraseña que te da Hostalia para info@kintela.es, y ese mismo remitente. En las plantillas «Confirm signup» y «Magic Link», pega en las dos el asunto y el contenido de `supabase/templates/enlace.html`. Hecho por el usuario (2026-12-30). [2026-12-31] El servidor es `smtp.servidor-correo.net`, puerto 587: el certificado de `smtp.kintela.es` no lleva ese nombre y Auth respondía 500.
- [x] U4 — Seguridad y límites. En Authentication: «Enable IP address forwarding» activado (2026-12-30). Las opciones del proveedor Email no se han confirmado una a una. [2026-12-31] Proveedor Email y Rate Limits revisados con capturas; «sign-ins and token refreshes» subido a 1000.
  - Proveedor Email: confirmación de correo activada, contraseña mínima 8, sin requisitos de caracteres, caducidad 3600 segundos, longitud del código **10**.
  - Protección de contraseñas filtradas: desactivada. Rechazaría contraseñas válidas con el enlace ya gastado.
  - Intervalo mínimo entre correos: 60 segundos.
  - Sesiones: sin duración máxima ni caducidad por inactividad.
  - Rate Limits: busca la opción de reenvío de IP (`Sb-Forwarded-For`) y actívala. **Si no existe**, sube a 300 los límites de inicio de sesión y de verificación. En los dos casos, sube a 1000 el de renovación de tokens.
- [x] U5 — Cupos. Comprueba el máximo de correos por hora en Supabase (Rate Limits) y en Hostalia, y ajústalo a los registros previstos. Supabase permite 30 correos por hora. El cupo de Hostalia queda sin comprobar. [2026-12-31] Hostalia admite 1000 envíos por hora (soporte). DKIM activado.
- [x] U6 — Base de datos. Con las migraciones en un commit, ejecuta `npm run db:push` en tu terminal, revisa que lista las cinco y confirma con `si`. Antes, mira en Authentication → Users si ya hay cuentas: quedarían pendientes y tendrían que pedir un enlace. Migraciones aplicadas por el usuario el 2026-12-30.
- [x] U7 — ADR 0002: acéptalo o pide cambios. Aceptado el 2026-12-30.
