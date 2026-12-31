# Tareas — 003 Recuperar la contraseña
- **Plan:** [plan.md](plan.md)
- **Issue:** #21
- **Estado:** Aprobada

Reglas comunes:
- Cada tarea sigue el ciclo Rojo-Verde-Refactor, un test cada vez. Los valores están en «Ejemplos por requisito» de la spec.
- **Al acabar cada tarea se para** y se espera el visto bueno del usuario.
- «En verde» incluye siempre `npm test`, `npm run lint` y `npm run typecheck`. T1 y T2 añaden `npm run test:integration`, que necesita Docker.
- `npm run quality` completo se exige en V1: antes, knip avisaría de código que aún no se usa.
- Nunca contra la base de datos remota. Para probar a mano, `npm run dev:local`.
- Antes de usar una API de Next.js que el proyecto no use ya, se lee su guía en `node_modules/next/dist/docs/`.
- Rutas: `auth/` está en `src/features/`; los tests unitarios, en `test/unit/` con la misma ruta.

## Base

- [x] T1 — Correo de recuperación en local, y comprobar lo que el plan supone de Auth · Plan: 1.3, R1 · RF: RF-19; base de RF-7, RF-9, RF-11, RF-15 y RF-20
  - Ficheros: `supabase/config.toml`, `supabase/templates/recuperacion.html`, `test/integration/soporte/{cuentas,correo}.ts`, `test/integration/auth/supuestos-recuperacion.test.ts`
  - Tests (en orden):
    1. El correo llega en español, con las cuatro indicaciones de RF-19 y con `#codigo=`.
    2. Pedirlo no cambia la contraseña ni cierra sesiones, y mirar el código no lo gasta.
    3. `verifyOtp` con `type: "email"` lo acepta desde otro cliente, una sola vez, y `updateUser` cambia la contraseña.
    4. Un segundo envío anula el primero.
    5. Con el correo parado, el envío falla y siguen igual el código y la hora del envío anterior; al arrancarlo, se puede pedir otro sin esperar.
    6. Si `updateUser` cierra las otras sesiones y conserva la actual.
    7. La misma contraseña da `same_password` y no cierra nada; después, `signOut` con `others` cierra las demás, conserva la actual y no toca las de otra cuenta.
    8. Si se borra la hora del envío al cambiar la contraseña.
  - Nota: tras cambiar `config.toml`, `npm run db:stop` y `npm run db:start`. Se anota la versión local de Auth.
  - Hecho cuando: esos tests están en verde y fijan lo que hace Auth. **Si algo sale al revés, se aplica la última columna de la tabla 1.3 del plan**: en el envío fallido y en el cierre de sesiones, se para y se avisa al usuario.
  - Validado (2026-12-31): `npm run test:integration` (251), `npm test` (911), `npm run test:coverage`, `npm run lint` y `npm run typecheck` en verde. Auth local v2.200.0, la misma que anota `supabase/.temp` para el remoto.
  - Resultado: los 8 supuestos salen como esperaba el plan, así que no se aplica nada de la última columna de 1.3 (se mantienen `type: "email"`, P6 y `ultimo_envio_en`). Dato para T3: el envío fallido llega como estado 500 sin `code`.

- [x] T2 — Estado del email y tipo de enlace en Postgres · Plan: P2, P3, 2 (Base de datos) · RF: RF-2, RF-3, RF-4, RF-12
  - Ficheros: migración `recuperar_contrasena`, `src/lib/supabase/database.types.ts`, `test/integration/soporte/cuentas.ts`, `test/integration/auth/cuentas.test.ts`
  - Tests (en orden): cuenta completa con el último envío hace 30 y 61 segundos → lo mismo si entre medias cambió la contraseña → tipo `registro` y `recuperacion` → 59 y 61 minutos → vacío, alterado, anterior y gastado dan `null` → con y sin enlace vigente → la clave pública no puede llamar a las funciones nuevas → `enlace_vigente` responde lo mismo que antes
  - Nota: `envejecerEnvio` tiene que envejecer también `ultimo_envio_en`; si no, fallan tests que ya existen.
  - Hecho cuando: esos tests y los anteriores están en verde, la cabecera explica cómo revertir y la migración es compatible con la versión publicada (plan, «Datos y seguridad»).
  - Validado (2026-12-31): `npm run test:integration` (267), `npm test` (911), `npm run test:coverage`, `npm run lint`, `npm run typecheck` y `snyk code test` (0 hallazgos) en verde. Migración `20261231110940_recuperar_contrasena.sql`, aplicada solo en local.
  - Dato para T3 y T5: en `database.types.ts`, `tipo_de_enlace` figura como `string`, pero devuelve `null` si el enlace no sirve.

## Pedir el enlace

- [x] T3 — Enviar a cada cuenta el enlace que le corresponde · Plan: P1, 3a, 3c · RF: RF-2 a RF-6, RF-20, RF-21, RF-22
  - Ficheros: `auth/enlace.ts`, `auth/actions.ts` y sus tests `enlace.node.test.ts` y `actions.node.test.ts`
  - Tests (en orden): `completa` llama a `/recover` y `pendiente` a `/otp`, con vuelta a `/elegir-contrasena` → `nueva` y `reciente` no envían → la misma respuesta en los cuatro casos, con la comprobación y el envío retenidos → fallo y cupo reportados sin el email → «hace menos de 1 minuto» no se reporta → Auth caído no deja nada para después → métrica con `reenvio`, y si su consulta falla se envía igual → email vacío y no válido no llaman a nada
  - Hecho cuando: esos tests están en verde y los de registro y reenvío no han cambiado.
  - Validado (2026-12-31): `npm run test:integration` (267), `npm test` (929), `npm run test:coverage`, `npm run quality`, `npm run typecheck`, `npm run build` y `snyk code test` (0 hallazgos) en verde.
  - Dato para T4: `recuperarAction` ya existe. `FormularioEmail` tipa `peticion` con las claves de `PANTALLAS`; falta la tercera pantalla. `reenvio` solo va en la métrica de las cuentas completas, y se omite si su consulta falla.

- [x] T4 — Pantalla para pedir la recuperación, y sus accesos · Plan: 2 (Cuentas, Rutas) · RF: RF-1, RF-2, RF-5, RF-13, RF-16, RF-17, RF-18, RF-21
  - Ficheros: `auth/{FormularioEmail,RevisaTuCorreo,EnlaceNoValido,FormularioEntrar}.tsx`, `src/app/(cuenta)/recuperar-contrasena/page.tsx` y sus tests; `test/unit/app/cuenta.test.tsx`, `test/unit/shared/utils/rutas.node.test.ts`
  - Tests (en orden): el inicio de sesión ofrece las dos opciones → pedir lleva a «Revisa tu correo» con su texto → pedir otro desde ahí vuelve a este formulario → email no válido, conservado → sin conexión, conservado y reintentar → doble pulsación → el aviso de un enlace que no sirve lleva a esta pantalla → no se redirige con sesión → aviso de pruebas
  - Hecho cuando: esos tests están en verde y, en local, a una cuenta completa y a una pendiente les llega el correo que toca.
  - Validado (2026-12-31): `npm test` (940), `npm run test:coverage`, `npm run quality`, `npm run typecheck`, `npm run build`, `npm run test:e2e` (19) y `snyk code test` (0 hallazgos) en verde. En local, con un test E2E temporal ya borrado: la cuenta completa recibe «Recupera tu contraseña» y la pendiente, otra vez «Elige tu contraseña».
  - Dato para T5 a T8: hasta entonces, abrir un enlace de recuperación dice que no sirve (`enlace_vigente` rechaza las cuentas completas).

## Elegir la contraseña nueva

- [x] T5 — Abrir el enlace sabiendo de qué tipo es · Plan: P3, P4, P10, 3c · RF: RF-7, RF-8, RF-12, RF-21, RF-24
  - Ficheros: `auth/enlace.ts`, `auth/motivo.ts` y sus tests `completar.node.test.ts` y `motivo.node.test.ts`
  - Tests (en orden): clase de fallo con estados 0, 400, 429, 500, 502 y sin estado → tipo `registro` y `recuperacion`, sin gastar nada ni tocar cookies → no sirve, con y sin sesión → Auth caído con la base de datos en pie → 429: espera, sin decir que no sirva → métrica con el tipo → el registro se completa como antes
  - Hecho cuando: esos tests están en verde y `src/` ya no llama a `enlace_vigente`.
  - Validado (2026-12-31): `npm run test:integration` (267), `npm test` (953), `npm run test:coverage`, `npm run quality`, `npm run typecheck`, `npm run build`, `npm run test:e2e` (19, desde una copia del árbol por haber otro `next dev` abierto) y `snyk code test` (0 hallazgos) en verde.
  - Dato para T6: `completarCuenta` solo acepta el tipo `registro`, así que hasta T6 un enlace de recuperación abre el formulario y al guardar dice que no sirve, sin gastarlo. `mirarTipo` y `claseDeFallo` ya existen.
  - Dato para T8: al abrir, `comprobarEnlace` puede responder `limite`; hasta entonces la pantalla lo muestra como «No hemos podido conectar», con reintento. El tipo aún no cambia el título.

- [x] T6 — Guardar la contraseña nueva · Plan: P5, P6, P11, «Guardar la contraseña nueva» (pasos 1 a 3) · RF: RF-9, RF-10, RF-11, RF-12, RF-14, RF-23, RF-24
  - Ficheros: `auth/recuperacion.ts` (nuevo), `auth/enlace.ts`, `auth/actions.ts` y sus tests `recuperacion.node.test.ts` y `actions.node.test.ts`
  - Tests (en orden): contraseña no válida no llama a nada → el tipo decide entre completar la cuenta y recuperarla → orden de las peticiones y sesión iniciada al final → caducado entre abrir y guardar → `same_password` sigue adelante, solo en la recuperación → cada celda de los pasos 1 a 3, incluido el 429 con el enlace ya gastado: no guardada, pedir otro (RF-24) → ningún fallo toca las cookies ni reporta datos personales
  - Hecho cuando: esos tests están en verde y los de completar el registro no cambian de resultado.
  - Validado (2026-12-31): `npm test` (979), `npm run test:coverage`, `npm run quality`, `npm run typecheck`, `npm run build` y `snyk code test` (0 hallazgos) en verde. Sin ejecutar: `test:integration` (no cambia la base de datos) y `test:e2e` (resetea la BD local; el alta pasa ahora por `elegirContrasenaAction`).
  - Dato para T7: `cambiarContrasena` termina con `iniciarSesionCon` (el del registro: si falla, `/entrar`). Los pasos 4 y 5 y la métrica `auth.contrasena_recuperada` la sustituyen.
  - Dato para T8: `limite`, `fallo` y `sin_confirmar` se ven de momento como «No hemos podido conectar», con el formulario. En un registro también pueden llegar, si no se pudo saber el tipo del enlace: ahí se mantienen los mensajes de antes.

- [x] T7 — Cerrar las otras sesiones, y qué pasa si algo falla después de guardar · Plan: P7 a P9, pasos 4 y 5 · RF: RF-9, RF-15, RF-25, RF-26
  - Ficheros: `auth/recuperacion.ts`, `auth/AvisoDeSesiones.tsx` (nuevo), `auth/textos.ts`, `src/app/(privado)/arboles/page.tsx` y sus tests
  - Leer antes: `node_modules/next/dist/docs/app/api-reference/file-conventions/page.md` (`searchParams`)
  - Tests (en orden): se cierran las otras antes de escribir las cookies, también con la misma contraseña → si no se pueden cerrar, entra con `?aviso=sesiones` y se reporta → la sesión no se inicia: lo dice, con y sin otra sesión abierta → ante `session_not_found`, las cookies de la otra cuenta siguen → fallan las dos cosas → métrica `auth.contrasena_recuperada` → «Mis árboles» muestra el aviso y el acceso solo con ese parámetro
  - Hecho cuando: esos tests están en verde.
  - Validado (2026-12-31): `npm test` (996), `npm run test:coverage`, `npm run quality`, `npm run typecheck`, `npm run build` y `snyk code test` (0 hallazgos) en verde. Sin ejecutar: `test:integration` (no cambia la base de datos) y `test:e2e` (borran la BD local, en uso).
  - Dato para T8: `cambiarContrasena` puede devolver `{ ok: false, motivo: "sin_sesion", conSesion, sinCerrar }`. Hasta T8 se ve como «No hemos podido conectar», con el formulario. `conSesion` es verdadero si la sesión guardada es de otra cuenta o no se puede comprobar. Con `sinCerrar`, la pantalla incluye también el aviso de RF-26 (`SESIONES_SIN_CERRAR` o `AvisoDeSesiones`).

- [x] T8 — Pantalla para elegir la contraseña nueva · Plan: 2 (Cuentas), «Guardar la contraseña nueva» · RF: RF-8, RF-10, RF-12, RF-14, RF-17, RF-18, RF-21, RF-23, RF-24, RF-25
  - Ficheros: `auth/FormularioContrasena.tsx`, `auth/ContrasenaCambiada.tsx` (nuevo), `auth/textos.ts` y sus tests
  - Tests (en orden): título según el tipo → un solo motivo y campos vacíos → límite al abrir y al guardar, con reintento → fallo sin gastar: reintentar → fallo con el enlace gastado: pedir otro → sin confirmar, también si la petición no llega: reintentar, iniciar sesión y pedir otro → contraseña cambiada sin sesión, con y sin otra abierta → doble pulsación → pulsar otra vez mientras carga «Mis árboles» no envía nada → en el registro, los mensajes de antes
  - Hecho cuando: esos tests están en verde y, en local, se completa la recuperación entera.
  - Validado (2026-12-31): `npm test` (1007), `npm run test:coverage`, `npm run quality`, `npm run typecheck`, `npm run build` y `snyk code test` (0 hallazgos) en verde. En local, con un recorrido temporal en Chromium ya borrado (con su cuenta): pedir el enlace, abrirlo, guardar, entrar en «Mis árboles»; la contraseña nueva sirve y la anterior no. Sin ejecutar: `test:integration` (no cambia la base de datos) y `test:e2e` (borran la BD local).
  - Dato para T9: el título de la recuperación es «Elige una contraseña nueva»; el del registro no cambia. Para que una cuenta creada por la API de administración reciba el enlace de recuperación hay que cambiarle la contraseña después de crearla.

## Flujo completo

- [x] T9 — E2E de la recuperación · Plan: 3b (E2E) · RF: RF-1, RF-2, RF-4, RF-7, RF-8, RF-9, RF-12, RF-13, RF-15, RF-16
  - Ficheros: `e2e/recuperacion.spec.ts`, `e2e/correo.ts`, `e2e/pages/CuentaPage.ts`
  - Tests: los tres del plan
  - Nota: tras crear la cuenta hay que envejecer su último envío (`envejecerEnvio`) o el segundo correo no sale. `enlacePara` tiene que poder leer el segundo correo.
  - Hecho cuando: `npm run test:e2e` está en verde dos veces seguidas.
  - Validado (2026-12-31): `npm run test:e2e` (22) dos veces seguidas, `npm run test:integration` (268), `npm test` (1007), `npm run test:coverage`, `npm run lint`, `npm run quality` y `npm run typecheck` en verde.
  - Fallo corregido: al pedir otro enlace para una cuenta pendiente, Auth le vacía `encrypted_password` (`unconfirmed_password_cleared`), el trigger de la spec 002 la marcaba como completa y el enlace salía de recuperación. La migración `recuperar_contrasena` (sin commit, solo en local) rehace el trigger para ignorar la contraseña vaciada, con su test en `test/integration/auth/cuentas.test.ts`.
  - Dato para V2: el fallo está en la versión publicada. Las cuentas que ya afectó en producción siguen marcadas como completas; con la versión nueva entran recuperando la contraseña. La migración no toca datos.
  - Complemento (2026-12-31): comprobado contra Supabase local en `test/integration/auth/cuentas.test.ts` que una cuenta afectada (sin contraseña y con el email sin confirmar) recibe el correo de recuperación, guarda una contraseña nueva y entra con ella. `npm run test:integration` (269), `npm test` (1007), `npm run quality` y `npm run typecheck` en verde. En producción hay 0 cuentas afectadas (comprobado por el usuario).

## Validación
- [x] V1 — Comprobaciones automáticas: `npm run quality`, `npm run typecheck`, `npm run test:coverage`, `npm run test:mutation`, `npm run test:integration`, `npm run build`, `npm run test:e2e` y `snyk code test`; diff revisado, sin secretos.
  - Hecho cuando: todo está en verde y en `.next/static` no aparece ninguna clave de Supabase.
  - Validado (2026-12-31): `reviewer` da APROBADO tras dos correcciones. `quality`, `typecheck`, `test:coverage` (1011), `build`, `test:e2e` (22), `test:integration` (269), `test:mutation` (98,57 %) y `snyk code test` (0); sin claves ni JWT en `.next/static`.
- [x] V2 — Documentación del apartado final del plan, e issue para retirar `enlace_vigente` cuando la versión nueva esté publicada.
  - El issue para retirar `enlace_vigente` ya está abierto (#22); se aborda después de publicar.
  - Hecho cuando: describe lo implementado y cada RF tiene su test señalado.
  - Hecha (2026-12-31): spec (RF-27 y caso límite), plan (P12, P13 y trazabilidad con los ficheros de test) y notas en la spec 002. El issue para retirar `enlace_vigente` se abre después de publicar; hasta entonces consta en `MEMORY.md`.

## Tareas del usuario
Los agentes no las hacen. Los nombres del panel de Supabase pueden variar algo.

**Antes del merge a `main`:**
- [x] U0 — Con `npm run dev:local`, la demostración de la spec («Criterios de finalización»), con teclado; en Safari y Firefox, recuperar la contraseña y entrar con ella. Las cuentas de `seed.sql` sirven; si se crea una nueva, hay que esperar 1 minuto desde su último correo.
  - Hecho cuando: el usuario da la implementación por validada.
  - Hecha (2026-12-31): el usuario probó en local y dio la implementación por validada.
- [x] U1 — Correo. En Authentication → Emails, plantilla «Reset password»: pega el asunto de `supabase/config.toml` y el contenido de `supabase/templates/recuperacion.html`. Sin esto, el enlace no funciona.
- [x] U2 — Seguridad. En Authentication, comprueba:
  - Caducidad del acceso (JWT): 3600 segundos.
  - Desactivadas: verificación reciente para cambiar la contraseña («Secure password change»), contraseña actual obligatoria, protección de contraseñas filtradas y aviso por correo de contraseña cambiada.
  - Caducidad del correo, 3600 segundos; intervalo mínimo entre correos, 60 segundos.
  - En las direcciones de redirección permitidas no hay comodines amplios (p. ej. `*.vercel.app`): el enlace del correo, que cambia contraseñas, vuelve solo a ellas.
- [x] U3 — Cupo. Comprueba que el máximo de correos por hora de Supabase (30 el 2026-12-30) alcanza para registros y recuperaciones.
- [x] U4 — Base de datos. Con la migración en un commit, ejecuta `npm run db:push`, revisa que lista solo `recuperar_contrasena` y confirma. La versión publicada sigue funcionando con ella.

No hay que añadir direcciones de redirección ni variables en Vercel.

**Después de publicar:**
- [x] U5 — En producción, con una cuenta propia y sesión en dos dispositivos: pide el enlace, ábrelo en uno, elige otra contraseña y comprueba que el otro pide iniciar sesión, como máximo en 1 hora.
  - Validado por el responsable (2026-12-31) en producción: correo en español, contraseña nueva válida, la anterior no entra y el otro dispositivo pide iniciar sesión.
  - Hecho cuando: el correo llega desde info@kintela.es, en español, y todo lo anterior se cumple.
