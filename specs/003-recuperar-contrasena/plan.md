# Plan 003 — Recuperar la contraseña
- **Spec:** [spec.md](spec.md) (Aprobada)
- **Issue:** #21
- **Estado:** Aprobada

En este plan, «002/P7» es la decisión P7 del plan 002.

## 1. Enfoque
Se reutiliza el camino del registro (spec 002): la misma forma de pedir el enlace sin revelar nada, la misma página para abrirlo y los mismos pasos para guardar. Lo nuevo es:
- otra petición, `recuperacion`, que envía a cada cuenta el enlace que le toca;
- una función de base de datos que dice de qué tipo es un enlace;
- un guardado propio para la recuperación, que cierra las otras sesiones y distingue más fallos.

El enlace sigue llevando a `/elegir-contrasena`, así que **no hay direcciones nuevas que permitir en Supabase**. Sin dependencias ni variables de entorno nuevas. `auth` sigue sin capas (ADR 0001).

### 1.1 Lo que hay que saber antes de aprobar
| # | Qué | Consecuencia |
|---|---|---|
| A1 | **Demasiados intentos con el enlace ya gastado (RF-24, nota del 2026-12-31).** Guardar son dos peticiones a Auth: `verifyOtp`, que gasta el enlace, y `updateUser`, que cambia la contraseña. Si el límite de intentos salta en la segunda, el enlace ya está gastado | Se trata como RF-14: «no se ha guardado» y pedir otro enlace. La contraseña no cambia y no se dice que el enlace no sirva. Decidido por el usuario el 2026-12-31. La alternativa descartada está en P5 |
| A2 | **Lo que hace el servidor de Auth no se puede leer en `node_modules`**, donde solo está el cliente | T1 lo comprueba contra Supabase local antes de construir encima (apartado 1.3) |
| A3 | Un enlace de acceso que alguien haga enviar a una cuenta completa llamando directamente a la API de Auth pasa a servir para cambiar la contraseña. Hoy la aplicación lo rechaza | Llega solo al correo de esa cuenta, como el de recuperación. Es la limitación conocida de la spec |
| A4 | El envío sigue en `after()`, que no reintenta si el servidor se corta | Quien no lo recibe pide otro, como dice la pantalla (002/A4) |
| A5 | De un enlace gastado o alterado no se sabe el tipo | La métrica de «enlaces que ya no sirven» cuenta juntos los de registro y los de recuperación |

### 1.2 Decisiones
| # | Decisión | Por qué | Alternativa descartada |
|---|---|---|---|
| P1 | Petición `recuperacion`: `completa` recibe `resetPasswordForEmail`; `pendiente`, `signInWithOtp`; `nueva` y `reciente`, nada. Todo tras responder, como en 002/P3 | La respuesta no depende del email ni en contenido ni en tiempo (RF-22). Es una fila más en la tabla `SE_ENVIA_A` | Llamar siempre a `/recover`: una cuenta pendiente recibiría el correo que no es |
| P2 | `estado_para_enlace` responde `reciente` también para una cuenta completa | El minuto se comparte entre los dos enlaces (RF-3). La versión publicada no envía ni a `reciente` ni a `completa`, así que no nota el cambio | Fiarse del límite de Auth: cuenta por separado cada tipo de envío |
| P3 | Función nueva `tipo_de_enlace(codigo)`: `registro`, `recuperacion` o `null`. El tipo sale de si la cuenta está completa. `enlace_vigente` no se toca y se retira en una migración posterior | La versión publicada sigue rechazando los enlaces de cuentas completas hasta que se despliega el código nuevo | Cambiar `enlace_vigente`: afectaría a la versión publicada |
| P4 | El tipo lo decide siempre el servidor, al abrir y otra vez al guardar | El navegador no puede elegir qué reglas se aplican | Ponerlo en la dirección del correo |
| P5 | Guardar: mirar el enlace → `verifyOtp` → `updateUser` → cerrar las otras sesiones → `setSession` | Es 002/P7 más un paso. Auth comprueba el enlace, no solo nuestra función | `admin.updateUserById` con la clave secreta: evitaría A1, pero permitiría cambiar la contraseña de cualquier cuenta y cierra también la sesión propia |
| P6 | Con `same_password`, solo en la recuperación, se sigue como si se hubiera guardado | La contraseña pedida ya es la de la cuenta (RF-11). En el registro no: esa cuenta seguiría pendiente | Comparar antes: habría que iniciar sesión con ella |
| P7 | Las otras sesiones se cierran **siempre** con `auth.admin.signOut(token, "others")`, aunque Auth lo haga por su cuenta al cambiar la contraseña | Con la misma contraseña Auth no cambia nada, así que no cierra nada. Un solo camino para los dos casos, y se sabe si ha fallado (RF-26). Usa el token del usuario, no la clave secreta (002/P11) | Fiarse del cierre automático |
| P8 | El aviso de RF-26 viaja en la dirección: `/arboles?aviso=sesiones` | «Mis árboles» se abre con una carga completa. Escribir esa dirección a mano solo enseña un texto | `sessionStorage`: obliga a pintar el aviso en el navegador, después de la página |
| P9 | Si la sesión no se inicia, se dice en la misma pantalla, sin ir a `/entrar`. `setSession` usa `createClient({ conservarSesion: true })` | Con la sesión de Luis abierta, el proxy mandaría de `/entrar` a los árboles de Luis. Y ante `session_not_found`, `auth-js` borra la sesión guardada: serían las cookies de Luis (comprobado en `_getUser`) | Lo que hace hoy el registro |
| P10 | Al abrir, además del enlace, se comprueba que Auth responde (`authResponde`, a la vez) | El enlace se mira en la base de datos, que puede responder con Auth caído. RF-21 pide «No hemos podido conectar» en ese caso | Enterarse al guardar |
| P11 | El guardado del registro no cambia de comportamiento: sigue en `completarCuenta` | La spec no lo pide. Comparte con la recuperación solo gastar el enlace | Unificar los dos: cambiaría mensajes de la spec 002 |
| P12 | [Cambio 2026-12-31, #21] El trigger de `privado.cuentas` ignora los cambios que dejan vacía `encrypted_password` (RF-27) | Al pedir otro enlace una cuenta sin confirmar, Auth le vacía la contraseña. El trigger de la spec 002 lo contaba como haber elegido una, y la cuenta quedaba completa | Corregir también las cuentas ya afectadas: en producción hay 0, y si hubiera alguna entraría recuperando la contraseña |
| P13 | [Cambio 2026-12-31, #21] Al guardar, el tipo se consulta una sola vez: `elegirContrasenaAction` llama a `mirarEnlace` y pasa el resultado a `completarCuenta` o a `cambiarContrasena`. Si la consulta falla, responde `cambiarContrasena`, según el paso 1 de la tabla de guardado | Con dos consultas, si la primera fallaba y la segunda no, un enlace de registro válido se daba por malo (RF-24) | Consultar en la acción y otra vez en cada guardado |

**Patrones:** ninguno nuevo. Las reglas que decide un dato son tablas o funciones puras. **Value Objects:** `Email` y `Contrasena`, que ya existen. El tipo de enlace es una unión de dos literales y el código sigue como texto, por lo dicho en el plan 002 (1.6).

### 1.3 Respuesta a las cuestiones de la spec, y qué verifica T1
| Cuestión | Respuesta | Comprobado leyendo | Si T1 sale al revés |
|---|---|---|---|
| Distinguir completa, pendiente y sin cuenta | `estado_para_enlace`, solo con la clave secreta y después de responder | Sí: migración `crear_cuentas` y `enlace.ts` | — |
| ¿Un envío fallido deja intactos el enlace anterior y el minuto? (RF-20) | Se espera que sí: Auth guardaría el código solo si el correo sale | **No** | **Se para.** RF-20 no se podría cumplir sin escribir en tablas internas de Auth: hay que revisar la spec |
| Distinguir «demasiados intentos» de «no sirve» (RF-24) | Por el estado HTTP: 429 frente a 403 `otp_expired` | En parte: los códigos están en `error-codes.ts` y `otp_expired` ya se prueba en local. El 429 real no se provoca: en local los límites son altos. Se simula | — |
| ¿Cierra Auth las otras sesiones al cambiar la contraseña? | Se espera que sí, conservando la actual, y que no con la misma. P7 no depende de ello | **No**. Sí consta que `others` existe | Si `others` no cierra las demás, o si `updateUser` cierra también la actual, **se para** y se revisa P5 |
| ¿Rechaza Auth la misma contraseña? (RF-11) | Se espera 422 `same_password` | En parte: el código existe en `error-codes.ts` | Si la acepta, sobra P6 |
| ¿Sirve el código de recuperación con `type: "email"` y desde otro navegador? | Se espera que sí. Sin PKCE: el cliente usa el flujo `implicit`, que no lo activa | **No** | Se usa `type: "recovery"` cuando el tipo es `recuperacion` |
| ¿Borra Auth la hora del último envío al cambiar la contraseña? | Se espera que sí. Entonces el minuto se perdería y hay que guardarla nosotros (`ultimo_envio_en`) | **No** | Si la conserva, la columna sobra y se quita de T2 |

La versión de Auth del proyecto remoto anotada en `supabase/.temp` es la v2.200.0. T1 anota la local: si no coinciden, la prueba en producción (U5) pesa más.

## 2. Cambios por fichero

### Base de datos (`supabase/`)
Una migración, `recuperar_contrasena`, creada con `npm run db:new`. Solo añade o amplía:

| Qué | Contenido |
|---|---|
| `privado.cuentas.ultimo_envio_en` | Columna nueva, opcional. Hora del último envío antes de cambiar la contraseña (según T1) |
| `privado.completar_cuenta()` | `create or replace`: además de lo actual, guarda en esa columna la mayor de `old.confirmation_sent_at` y `old.recovery_sent_at`, también si la cuenta ya estaba completa |
| Trigger `al_cambiar_la_contrasena` | [Cambio 2026-12-31, #21] Se rehace con la condición de P12 |
| `privado.enlaces_vigentes` | Vista sobre `auth.users`: usuario, email, código y tipo de los enlaces sin gastar enviados hace menos de 1 hora. La regla se escribe una sola vez |
| `public.estado_para_enlace(text)` | `create or replace` con la misma firma. Orden: `nueva`, `reciente`, `completa`, `pendiente`. `reciente` mira las dos horas de Auth y `ultimo_envio_en` |
| `public.tipo_de_enlace(text)` | P3. Un código vacío da `null` |
| `public.con_enlace_vigente(text)` | Si ese email tiene ya un enlace vigente. Solo para la métrica |

Las dos funciones nuevas: `security definer`, `search_path` vacío, permisos revocados a `public`, `anon` y `authenticated`, y concedidos solo a `service_role`. La vista no se concede a nadie.

`config.toml`: plantilla `recovery`, con el asunto «Recupera tu contraseña en Árbol genealógico». `templates/recuperacion.html`: el texto de RF-19, con `{{ .RedirectTo }}#codigo={{ .TokenHash }}` como el de registro.

### Cuentas (`src/features/auth/`)
| Fichero | Cambio |
|---|---|
| `enlace.ts` | Petición `recuperacion` (P1). `comprobarEnlace` devuelve el tipo y distingue `limite` (P3, P10). `mirarEnlace` consulta el tipo al guardar y `completarCuenta` recibe el resultado (P13) |
| `recuperacion.ts` | Nuevo. `cambiarContrasena({ codigo, contrasena })` (P5 a P9) |
| `motivo.ts` | Función pura `claseDeFallo(estado)`: `limite`, `sin_respuesta` o `fallo` (3c) |
| `actions.ts` | `recuperarAction`; `elegirContrasenaAction` sustituye a `completarCuentaAction`: valida, mira el tipo y llama a `completarCuenta` o a `cambiarContrasena` |
| `FormularioEmail.tsx`, `RevisaTuCorreo.tsx` | Tercera variante, «Recuperar la contraseña», con su texto (RF-2). «Pedir otro» vuelve a ese formulario (RF-13) |
| `EnlaceNoValido.tsx` | «Pedir otro enlace» lleva a `/recuperar-contrasena` (RF-13) |
| `FormularioEntrar.tsx` | Acceso a recuperar la contraseña, además del que hay (RF-1) |
| `FormularioContrasena.tsx` | Título según el tipo; mensajes de espera, fallo y sin confirmar; tras guardar, no admite otro envío mientras carga la página siguiente (RF-17) |
| `ContrasenaCambiada.tsx` | Nuevo. RF-25, con y sin otra sesión |
| `AvisoDeSesiones.tsx` | Nuevo. RF-26 |
| `textos.ts` | Mensajes nuevos |

### Rutas (`src/app/`)
| Ruta | Cambio |
|---|---|
| `(cuenta)/recuperar-contrasena` | Nueva. El proxy no la redirige con sesión, porque no está en `DE_VISITANTE` (RF-16), y `Marco` ya pone el aviso (RF-18). Se fijan con tests |
| `(privado)/arboles` | Monta `AvisoDeSesiones` en su propio `Suspense`, según `searchParams` |

`src/proxy.ts`, `src/shared/` y `src/lib/` no cambian.

## Datos y seguridad
- **Compatibilidad:** la versión publicada sigue funcionando con la migración aplicada: `estado_para_enlace` conserva firma y valores, `enlace_vigente` no cambia y el trigger solo deja de contar las contraseñas vaciadas (P12), lo que también corrige la versión publicada. Se aplica **antes** del merge a `main`.
- **Datos existentes:** ninguno se modifica. `ultimo_envio_en` queda vacía.
- **Reversión:** la cabecera lleva el SQL: restaurar las dos funciones, borrar las dos nuevas, la vista y la columna. El trigger corregido puede quedarse. No se pierden cuentas ni árboles. Antes hay que revertir el código.
- **Retirada pendiente:** `enlace_vigente` se borra en otra migración, cuando ya no la use ninguna versión desplegada.
- **Trigger:** si fallara, nadie podría cambiar ni elegir contraseña. Es el riesgo R3 del plan 002, con el mismo remedio.
- Ni el email, ni la contraseña, ni el código llegan a registros o métricas. El ADR 0002 se amplía con una nota sobre las dos funciones nuevas: la decisión no cambia.

## Guardar la contraseña nueva
| Paso | 429 | Sin respuesta | Otro fallo |
|---|---|---|---|
| 1. `tipo_de_enlace` | `limite` | `sin_confirmar` | `fallo` |
| 2. `verifyOtp` | `limite` | `sin_confirmar` | rechazo de Auth: `no_valido`; si no, `fallo` |
| 3. `updateUser` | `no_guardada` (A1) | `sin_confirmar` | `same_password`: sigue; si no, `no_guardada` |
| 4. `signOut` de las otras | Sigue, y lo recuerda para avisar (RF-26) | igual | igual |
| 5. `setSession` | `sin_sesion` (RF-25) | igual | igual |

- «Sin respuesta» es un estado 0 o mayor que 500: contesta la red o un intermediario, no Auth. Un 500 sí es de Auth.
- `fallo` y `limite` dejan el formulario para reintentar: el enlace no se ha gastado. `no_guardada` ofrece pedir otro.
- Si fallan los pasos 4 y 5, la pantalla de RF-25 incluye también el aviso de RF-26.

## 3. Orden de implementación
Comprobar Auth (T1) → base de datos (T2) → pedir el enlace (T3 y T4) → abrirlo (T5) → guardar (T6 y T7) → pantalla (T8) → E2E (T9). Todo se prueba con `npm run dev:local`: `npm run dev` usa la base de datos real, que no tendrá la migración hasta U4.

## 3a. Testear u observar
Fase actual: `mvp`.

| Pregunta | Respuesta |
|---|---|
| ¿Comportamiento conocido? | SÍ: 27 RF con ejemplos |
| ¿Coste de fallar alto? | SÍ: perder la cuenta, o que la cambie otra persona |
| ¿Requisito estable? | SÍ |
| ¿Simulable? | SÍ: Supabase local y Auth simulado. NO: la entrega real del correo (U5) |

**TESTEAR**, para todos los RF. `app-phase.json` no cambia.

| Métrica | Atributos | Pregunta de la spec |
|---|---|---|
| `auth.enlace_enviado` (existe) | se añade `cuenta: "completa"`, con `reenvio`: `si` o `no` | Recuperaciones empezadas: las de `reenvio: "no"` |
| `auth.contrasena_recuperada` | `sesiones`: `cerradas` o `sin_cerrar` | ¿Cuántas acaban en una contraseña nueva? |
| `auth.enlace_abierto` (existe) | se añade `tipo`: `registro`, `recuperacion` o `desconocido` | ¿Cuántas aperturas son de un enlace que no sirve? (A5) |
| `auth.sesion` (existe) | — | Recuperaciones por cada 100 inicios de sesión |

## 3b. Lista de tests
Los valores son los de «Ejemplos por requisito». `npm test` no necesita Docker; `npm run test:integration` sí.

**Unit (`test/unit/`, proyecto `node`)**
1. `auth/enlace`: los cuatro estados con `recuperacion`, y a qué servicio se llama; la misma respuesta, sin esperar a nada; fallo y cupo reportados sin el email; `reenvio`; si falla la consulta de la métrica, se envía igual.
2. `auth/completar`: tipo del enlace; Auth caído y 429 al abrir; el registro guarda igual que antes.
3. `auth/motivo`: estados 0, 400, 429, 500, 502 y sin estado.
4. `auth/recuperacion`: cada celda de la tabla de guardado, el orden de las peticiones y que las cookies no se tocan si algo falla.
5. `auth/actions`: contraseña no válida no llama a nada; el tipo decide qué se ejecuta.
6. `shared/utils/rutas`: `/recuperar-contrasena` y `/elegir-contrasena` no se redirigen, con y sin sesión.

**Integración de interfaz (`*.test.tsx`):** cada formulario en éxito, error, en curso, doble pulsación y fallo de red; los accesos de cada pantalla; RF-25 con y sin sesión; el aviso de RF-26; el aviso de pruebas en las dos pantallas.

**Integración con Supabase local (`test/integration/auth/`)**
1. `supuestos-recuperacion`: la tabla de 1.3 y el correo.
2. `cuentas`: estados con 30 y 61 segundos, también tras cambiar la contraseña; tipo del enlace a 59 y 61 minutos, vacío, alterado, anterior y gastado; permisos de las funciones.

Para que un envío falle se para el contenedor del correo local y se vuelve a arrancar en un `finally`. Los ficheros de integración no corren a la vez, así que no afecta a otros.

**E2E (Chromium).** Es un flujo crítico: sin él se pierde el árbol.
1. Ana, con sesión en un navegador, recupera la contraseña en otro: abre el enlace, lo cierra, entra con la de siempre, lo vuelve a abrir, elige otra y ve su árbol. La anterior ya no sirve, el primer navegador pide iniciar sesión y el enlace gastado permite pedir otro.
2. Con la sesión de Luis abierta, Ana cambia ahí su contraseña y queda como Ana; Luis sigue dentro en otro navegador.
3. Eva, pendiente, pide recuperar la contraseña y termina el registro.

## 3c. Errores
| Fallo | Tratamiento |
|---|---|
| Campos no válidos, enlace que no sirve | Resultado con código. No se reportan |
| Correo no enviado o cupo agotado | `BusinessError("auth.envio_de_enlace", código)`, como ahora |
| Demasiados intentos | `HttpError(429)`: severidad baja |
| No se guarda, no hay respuesta al guardar o no se inicia la sesión | `BusinessError("auth.elegir_contrasena", código)`: severidad alta |
| No se cierran las otras sesiones | `BusinessError("auth.cerrar_otras_sesiones", código)`: severidad alta |
| Auth no responde al pedir o al abrir | El que ya reporta `authResponde`, con `fetchJson` |

Las dos pantallas van dentro de `<FeatureBoundary feature="auth">`. `trail` usa los textos de la spec: «Recuperar contraseña», «Abrir enlace» y «Elegir contraseña nueva». `classifyError` no cambia.

## 4. Validación
- `npm run quality`, `typecheck`, `test:coverage`, `test:mutation`, `test:integration`, `build` y `test:e2e`; `snyk code test`.
- Tras el build, ninguna clave de Supabase en `.next/static`.
- Manual: la demostración de la spec en local, y el correo real en producción.

## 5. Trazabilidad
[Cambio 2026-12-31, #21] Con los ficheros de test reales. Los nombres sin ruta están en `test/unit/features/auth/`; «BD» es `test/integration/auth/cuentas.test.ts`; «Auth», `test/integration/auth/supuestos-recuperacion.test.ts`; «E2E 1 a 3», los tres tests de `e2e/recuperacion.spec.ts`, en su orden.

| RF | Cambio | Tests |
|---|---|---|
| RF-1 | `FormularioEntrar` | `FormularioEntrar.test.tsx`, E2E 1 |
| RF-2, RF-3 | P1, P2, migración, `FormularioEmail` | `enlace.node.test.ts`, `FormularioEmail.test.tsx`, BD, E2E 1 |
| RF-4 | P1 | `enlace.node.test.ts`, BD, E2E 3 |
| RF-5 | `recuperarAction`, `FormularioEmail` | `actions.node.test.ts`, `FormularioEmail.test.tsx` |
| RF-6 | P1, 3c | `enlace.node.test.ts` |
| RF-7 | P5 | Auth, E2E 1 |
| RF-8 | P3, P4 | `completar.node.test.ts`, `FormularioContrasena.test.tsx`, Auth, E2E 1 |
| RF-9 | P5, P9 | `recuperacion.node.test.ts`, Auth, E2E 1 y 2 |
| RF-10 | `validarContrasena`, que ya existe | `actions.node.test.ts`, `domain/contrasena.node.test.ts`, `FormularioContrasena.test.tsx` |
| RF-11 | P6 | `recuperacion.node.test.ts`, Auth |
| RF-12 | `tipo_de_enlace`, `EnlaceNoValido` | `completar.node.test.ts`, `recuperacion.node.test.ts`, `FormularioContrasena.test.tsx`, BD, E2E 1 |
| RF-13 | `EnlaceNoValido`, `RevisaTuCorreo` | `FormularioEmail.test.tsx`, `FormularioContrasena.test.tsx`, E2E 1 |
| RF-14, RF-23 | Tabla de guardado, `motivo.ts` | `motivo.node.test.ts`, `recuperacion.node.test.ts`, `FormularioContrasena.test.tsx` |
| RF-15 | P7 | `recuperacion.node.test.ts`, Auth, E2E 1 y 2 |
| RF-16 | Ruta nueva | `test/unit/shared/utils/rutas.node.test.ts`, E2E 2 |
| RF-17 | `useEnvio`, `FormularioContrasena` | `FormularioEmail.test.tsx`, `FormularioContrasena.test.tsx` |
| RF-18 | `Marco` | `test/unit/app/cuenta.test.tsx` |
| RF-19 | `recuperacion.html` | Auth; en producción, U5 |
| RF-20 | Lo cumple Auth (1.3) | Auth |
| RF-21 | `falloDeAuth` (el `authResponde` de P10) | `enlace.node.test.ts`, `completar.node.test.ts`, `FormularioEmail.test.tsx`, `FormularioContrasena.test.tsx` |
| RF-22 | P1 | `enlace.node.test.ts` |
| RF-24 | Tabla de guardado, `motivo.ts`, P13 | `motivo.node.test.ts`, `completar.node.test.ts`, `recuperacion.node.test.ts`, `actions.node.test.ts`, `FormularioContrasena.test.tsx` |
| RF-25 | P9, `ContrasenaCambiada` | `recuperacion.node.test.ts`, `FormularioContrasena.test.tsx` |
| RF-26 | P7, P8, `AvisoDeSesiones` | `recuperacion.node.test.ts`, `FormularioContrasena.test.tsx`, `test/unit/app/privado.test.tsx` |
| RF-27 | P12, trigger de la migración | BD («quien no terminó el registro y pide otro enlace»), E2E 3 |
| Caso límite: cuenta ya afectada por el fallo de RF-27 | P1, P12 | BD («una cuenta que el fallo dejó como completa…») |

## 6. Riesgos y marcha atrás
- **R1. Supuestos sobre Auth** (1.3). T1 va primero y dice cuándo parar.
- **R2. Producción distinta de local.** Si allí están activas la verificación reciente para cambiar la contraseña, la contraseña actual obligatoria o las filtradas, se rechazaría el guardado con el enlace ya gastado. U2 lo revisa y U5 lo prueba.
- **R3. Plantilla sin configurar.** El correo por defecto de Supabase gasta el enlace al abrirlo y no pasa por nuestra página. U1 va antes del merge.
- **R4. Cupo de correos**, compartido con el registro (U3).
- **R5. Safari y Firefox.** Los E2E solo usan Chromium en esta fase: U0 lo prueba a mano.
- **Marcha atrás:** revertir el merge. La migración puede quedarse: es compatible con la versión anterior.

## Documentación a actualizar al cerrar
- `spec.md`, `plan.md` y `tasks.md`; en la spec 002, las notas de «Cambios sobre la spec 002».
- `docs/requisitos.md` (trazabilidad de HU-21), `docs/modelo-dominio.md` (`ultimo_envio_en`) y nota en el ADR 0002.
- `MEMORY.md`: recuperación disponible, cierre de sesiones y `enlace_vigente` pendiente de retirar.
