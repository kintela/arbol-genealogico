# Plan 002 — Cuentas, árbol propio y aislamiento entre familias
- **Spec:** [spec.md](spec.md) (Aprobada)
- **Issue:** #18
- **Estado:** Aprobada. [Cambio 2026-12-30] Repaso pedido por el usuario según la constitución 5.6 (Value Objects): apartado 1.6 y tareas T9 a T16 y T18.

## 1. Enfoque
- **Postgres decide lo que no puede fallar**: quién accede (RLS), qué datos son válidos y qué pasa con dos peticiones a la vez (triggers con bloqueo por árbol). La aplicación aplica antes las mismas reglas, para dar todos los mensajes juntos.
- **Supabase Auth guarda las cuentas y las contraseñas.** Nosotros solo guardamos una cosa: qué cuentas están completas.
- **El navegador nunca habla con Supabase.** Todo pasa por Server Components y Server Actions.
- `arbol` conserva sus capas. `auth` va sin capas, como prevé el ADR 0001, con sus reglas puras en `domain/`.

Sin dependencias nuevas. Una variable de entorno que la app no usaba: `SUPABASE_SECRET_KEY`, solo de servidor (A1).

### 1.1 Lo que hay que saber antes de aprobar
| # | Qué | Consecuencia |
|---|---|---|
| A1 | **Hace falta la clave secreta de Supabase en el servidor.** Saber si un email está pendiente es justo lo que no se puede revelar. Si lo respondiera una función accesible con la clave pública, cualquiera podría preguntárselo | Es un acceso privilegiado (constitución, 10): necesita tu aprobación. Se usa en un solo fichero, solo para Auth y para dos funciones |
| A2 | **La API de Auth de Supabase es pública y no cumple RF-3 por sí sola.** Quien tenga la URL y la clave pública puede llamar a `/otp` directamente, saber si un email existe y hacer que le llegue un enlace a una cuenta completa. No se puede cerrar desde nuestro código | RF-1, RF-3, RF-7, RF-8 y RF-35 se garantizan a través de la aplicación. Se reduce el riesgo no enviando la clave pública al navegador (V1 lo comprueba). Los datos de los árboles no dependen de esto: los protege RLS |
| A3 | **Cerrar sesión no anula el token ya emitido.** Supabase lo da por válido hasta 1 hora en peticiones directas a la base de datos | La aplicación sí lo rechaza al momento, porque pregunta a Auth en cada petición. Solo afecta a quien ya hubiera copiado el token |
| A4 | **El correo se envía después de responder**, para que el tiempo no revele nada. `after()` no reintenta si el servidor se corta | Quien no lo recibe pide otro, como ya dice la pantalla (RF-1). Una cola sería otra infraestructura |
| A5 | **El minuto entre envíos no es exacto con dos peticiones simultáneas** para el mismo email: podrían salir dos correos | Solo sirve el último. Cerrarlo exigiría guardar una reserva por email, también de quien no tiene cuenta |
| A6 | **«No hemos podido conectar» al registrarse solo cubre los fallos anteriores a la respuesta.** Si Auth cae después, se aplica RF-47 | Es la única forma de cumplir a la vez RF-47 y la tabla de errores |
| A7 | **Dos funciones leen tablas internas de Auth** (`auth.users`), porque Supabase no ofrece forma de comprobar un enlace sin gastarlo | Una actualización de Supabase podría romperlas. Los tests de T1 y T2 lo detectan en local |

### 1.2 Cuentas: decisiones
| # | Decisión | Por qué | Alternativa descartada |
|---|---|---|---|
| P1 | «Completa» es una fila en `privado.cuentas`. La crea un trigger de `auth.users` cuando **cambia** `encrypted_password` | Se guarda en la misma transacción que la contraseña: no hay estado a medias (RF-4). Una contraseña puesta al **crear** la cuenta, por ejemplo con una petición directa, no cuenta. [Cambio 2026-12-31, #21] Tampoco cuenta que Auth la vacíe, como hace cuando una cuenta sin confirmar pide otro enlace: antes la dejaba como completa. Lo corrige la migración `recuperar_contrasena` (plan 003, P12) | `email_confirmed_at`: se rellena al gastar el enlace, aunque la contraseña no llegue a guardarse. Un dato en `user_metadata`: lo puede cambiar el usuario |
| P2 | Para registrar y reenviar se usa `signInWithOtp`. Antes, `estado_para_enlace(email)` responde `nueva`, `pendiente`, `reciente` o `completa`, y solo se envía en las dos primeras. Al pedir otro enlace, `nueva` tampoco envía | `signInWithOtp` crea la cuenta sin contraseña nuestra y también envía enlace a una cuenta ya confirmada pero pendiente | `signUp` con contraseña aleatoria: no necesita la clave secreta, pero no reenvía a quien confirmó y no terminó, y esa cuenta quedaría perdida |
| P3 | La acción valida el formato, comprueba que Auth responde (`/auth/v1/health`, igual para cualquier email), contesta «Revisa tu correo» y deja todo lo demás en `after()` | La respuesta no espera a nada que dependa del email: ni el contenido ni el tiempo lo revelan | Esperar un tiempo fijo: el envío por SMTP puede tardar más que cualquier margen |
| P4 | El correo enlaza a **nuestra** página: `{{ .RedirectTo }}#codigo={{ .TokenHash }}`. Abrirla solo llama a `enlace_vigente(codigo)`, que mira sin gastar. `verifyOtp` se llama al guardar. [Cambio 2026-12-31, #21] `tipo_de_enlace` sustituye a `enlace_vigente`, aquí y en P7 (plan 003, P3 y P13) | Un antivirus puede abrir el enlace, incluso ejecutar la página, y no lo gasta (RF-49). `token_hash` no depende del navegador que hizo el registro (RF-4) | `{{ .ConfirmationURL }}`: Supabase lo gasta al abrirlo. El flujo PKCE con `code`: solo funciona en el mismo navegador |
| P5 | El código va detrás de `#`. `instrumentation-client.ts` lo pasa a `sessionStorage` y lo quita de la dirección **antes** de iniciar Sentry | Lo que va tras `#` no llega al servidor ni a los registros de Vercel, y Sentry no llega a verlo. `sessionStorage` permite recargar la página | `?codigo=`: queda en registros y trazas |
| P6 | Código del correo de **10 cifras** (`otp_length`), aunque no se muestre | El código del enlace se calcula con el email y ese número. Con 6 cifras hay un millón de opciones, y quien conozca el email podría probarlas en la hora de vigencia | Dejar 6 y limitar intentos: más código y menos protección |
| P7 | Guardar la contraseña: validar → `enlace_vigente` → `verifyOtp` → `updateUser` → `setSession`. Los pasos de Auth usan un cliente sin cookies; las cookies se escriben al final | Una contraseña no válida no gasta el enlace (RF-46), y un fallo no cambia la sesión que hubiera (RF-5) | Hacerlo con el cliente de cookies: un fallo tras `verifyOtp` dejaría una sesión de una cuenta pendiente |
| P8 | Si `updateUser` falla con el enlace ya gastado, se dice que no se ha guardado y se ofrece pedir otro. La cuenta sigue pendiente (P1) y P2 le envía otro | Es el caso «fallo a medias» de la spec | Reintentar solo: `verifyOtp` ya no aceptaría el enlace |
| P9 | Contraseña: menos de 8 puntos de código, «corta»; más de 72 **bytes**, «larga» | Auth mide el máximo en bytes. 73 letras ya son más de 72 bytes, así que una comprobación cubre las dos | Contar solo caracteres: Auth rechazaría «ñ» × 40 con el enlace ya gastado |
| P10 | Al iniciar sesión se comprueba además que la cuenta esté completa. Si no, se cierra esa sesión y se da el mensaje genérico. Los fallos tardan siempre al menos 1 segundo | Cumple RF-8 aunque alguien haya puesto una contraseña con una petición directa. El mínimo evita que el tiempo distinga si la cuenta existe | Fiarse de «correo no confirmado»: no cubre las cuentas confirmadas y pendientes |
| P11 | Para cerrar sesión se llama primero a `auth.admin.signOut(token, "local")` y solo si responde se borran las cookies | `signOut()` cierra por defecto **todos** los dispositivos (RF-10), y con `local` borra las cookies aunque falle la petición (RF-51). Pese al nombre, `admin.signOut` usa el token del usuario, no la clave secreta | `signOut({ scope: "local" })` a secas |
| P12 | Entrar, completar la cuenta y salir navegan con `window.location`, no con el router. Las páginas privadas recargan si el navegador las restaura (`pageshow` con `persisted`) | Next guarda en memoria las páginas visitadas, con sus datos. Su guía (`preserving-ui-state.md`) recomienda una carga completa al salir | `router.push`: la página anterior seguiría en memoria |
| P13 | Cookies `httpOnly`, y `secure` en Vercel | Ningún código del navegador las necesita. Además, Safari limita a 7 días las que escribe JavaScript, y RF-36 pide que duren | Los valores por defecto de `@supabase/ssr`, que son `httpOnly: false` |

### 1.3 Límites por IP
Supabase cuenta los intentos por IP, y todas nuestras peticiones salen de Vercel: 30 inicios de sesión en 5 minutos bastarían para bloquear a todos.
- Las llamadas a Auth hechas con la clave secreta envían la IP real en la cabecera `Sb-Forwarded-For`. Supabase solo la acepta con clave secreta y con la opción activada en el panel (U4). La IP se toma de `x-forwarded-for`, que Vercel reescribe.
- **Sin verificar:** no he podido comprobar esa cabecera en `node_modules` ni en `config.toml`, porque la trata el servidor de Auth. Si la opción no aparece en el panel, U4 indica subir los límites. El código no cambia.
- La renovación de sesiones no puede llevar la clave secreta (sin sesión, la petición tendría permisos totales), así que sigue compartiendo IP. Su límite se sube en U4.

### 1.4 Sesión y rutas
- `src/proxy.ts` (en Next 16, `middleware` pasó a llamarse `proxy`) renueva el token, porque los Server Components no pueden escribir cookies. En un `GET` sin sesión a una pantalla privada redirige a `/entrar?volver=…`. Con sesión, `/entrar` y `/registro` van a `/arboles`.
- Un `POST` sin sesión **no** se redirige: la acción responde `sin_sesion` y el formulario conserva lo escrito (RF-48).
- El proxy no es la barrera de seguridad: cada lectura y cada acción vuelve a comprobarlo con `getUser()`. Se usa `getUser()` y no `getClaims()` porque solo el primero detecta una cuenta borrada o una sesión cerrada.
- Si Auth no responde, no se trata como «sin sesión»: el proxy deja pasar y la sección muestra el error con «Reintentar».
- `volver` solo se acepta si empieza por `/arboles` o `/personas` y no sale del dominio.

### 1.5 Árbol: decisiones
| # | Decisión | Por qué | Alternativa descartada |
|---|---|---|---|
| P14 | La aplicación escribe directamente en las tablas; las reglas están en triggers `BEFORE`. Solo `crear_arbol` es una función | La aplicación y una petición directa pasan por el mismo sitio (RF-28, RF-30) | Una función por operación: habría que proteger además las tablas |
| P15 | Cada trigger empieza por comprobar el rol y después toma un bloqueo por árbol (`pg_advisory_xact_lock`) | En una inserción, los triggers se ejecutan **antes** que RLS: sin esa comprobación, el motivo del rechazo revelaría datos de un árbol ajeno. Tras el bloqueo, cada consulta ve lo que guardaron los demás (RF-31) | Aislamiento `SERIALIZABLE`: PostgREST no lo ofrece por petición y obliga a reintentar |
| P16 | Lo que nadie puede hacer se impide con permisos (`GRANT`), por columnas | Sin permiso de borrar ni de cambiar `arbol_id`, RF-29 y RF-43 se cumplen sin código | Triggers que lo rechacen |
| P17 | `propietario_id` existe, pero no se puede leer | Hace falta para borrar en cascada (RF-45), y leerlo revelaría quién accede (RF-44) | Guardarlo solo en `miembros`: borrar la cuenta dejaría árboles sin dueño |
| P18 | El límite de árboles está en una tabla de una fila, `privado.ajustes`, y la aplicación lo lee con `limite_arboles_propios()` | Un solo valor para las dos capas (RF-16) | Una variable de entorno y otra en Postgres: podrían no coincidir |
| P19 | El puerto pasa a `abrir(arbolId)` y `guardar(arbolId, escritura)`. `aplicar()` une las dos: abre, comprueba el rol, decide y guarda. Si Postgres rechaza, vuelve a abrir y a decidir una vez | Es lo que pide la spec para saber si fue una operación simultánea o un desacuerdo entre capas (RF-32). Las reglas de la spec 001 no cambian | Mantener `actualizar(cambio)`: el adaptador no puede fabricar el motivo del rechazo |
| P20 | El árbol se lee en **una** consulta: nombre, rol, personas y filiaciones | Todo es del mismo instante, y si no hay fila, el árbol no está disponible | Cuatro consultas: un vínculo podría apuntar a una persona aún no leída |

**Patrones:** puerto y adaptador, que ya existe, y los Value Objects de 1.6. `aplicar()` es una función, no hace falta más.

**ADR:** propongo el **0002, «Clave secreta en el servidor y estado propio de las cuentas»** (A1, P1 y P2): es un límite de confianza y es caro de deshacer. Se redacta en T9 como «propuesto»; aceptarlo es cosa tuya.

### 1.6 Value Objects [Cambio 2026-12-30]
Señales de la constitución 5.6: 1, regla repetida; 2, riesgo de confusión; 3, operaciones propias.

| Concepto | Señal | Dónde vive y quién lo crea | Tarea |
|---|---|---|---|
| `Email` | 1 y 2 | `auth/domain/email.ts`, `validarEmail` | Hecho (T7). Lo piden `pedirEnlace` (T9) e `iniciarSesion` (T11) |
| `FechaParcial` | 1, 2 y 3 | `arbol/domain/fecha-parcial.ts`, `esFechaParcial` | Hecho (spec 001). El adaptador convierte con esa función, no con `as` (T13) |
| `PersonaId` | 1 y 2: se cruza con el del árbol, y su formato se comprueba en cada acción y ruta | `arbol/domain/persona-id.ts`, `leerPersonaId(texto)`: el id en minúsculas, o `null` si no es un UUID | T18, porque afecta al código de la spec 001 |
| `ArbolId` | 1 y 2, igual que el anterior | `arbol/domain/arbol-id.ts`, `leerArbolId(texto)` | T12 |
| `NombreArbol` | 1: se valida al crear y al cambiar el nombre | `arbol/domain/nombre-arbol.ts`, `validarNombreArbol(texto)`: recortado, o el motivo | T12 |
| `Contrasena` | 2: se puede confundir con el código del enlace o con una sin validar, y esta última gastaría el enlace (P7) | `auth/domain/contrasena.ts`, `validarContrasena` | T10: hoy devuelve solo el error y pasa a devolver la contraseña o el error |
| `Rol` | 3: qué permite cada uno | `arbol/domain/acceso.ts`, `leerRol(texto)`. Es una unión de tres literales, así que no necesita marca. Un rol desconocido se deniega | T12 |

Reglas de uso:
- Las acciones y las páginas reciben texto y convierten al entrar los ids, el email y la contraseña. Los puertos y las rutas piden ya el tipo.
- Los datos con mensajes de error por campo (nombre del árbol y ficha) los valida el caso de uso, porque la sesión, el árbol y el rol se comprueban antes (RF-42).
- **Un id mal formado no adelanta su rechazo.** El caso de uso admite `null` y lo trata como «no disponible» cuando le toca, después de la sesión, el árbol y el rol (RF-42).
- Un id que sale de la base de datos o de `crypto.randomUUID()` pasa por la misma función. Si diera `null`, es un fallo nuestro: `BusinessError("arbol.datos_corruptos", …)`.
- Dos valores del mismo tipo van en un objeto con nombres: `{ hijoId, progenitorId }`.

Se quedan como primitivo:

| Concepto | Por qué |
|---|---|
| Contraseña escrita al iniciar sesión | No se valida, solo se comprueba que no falte (RF-50). Exigirle las reglas de `Contrasena` revelaría cuáles son válidas y cambiaría el mensaje de RF-7 |
| Código del enlace | Su formato es de Supabase; una regla nuestra podría rechazar enlaces buenos si lo cambia. La confusión se evita pasando `{ codigo, contrasena }`, con `Contrasena` ya marcada |
| Ruta de vuelta | `rutaDeVuelta` la valida y la acción de entrar la devuelve en el mismo paso: hay un solo sitio que la crea y uno que la usa |
| Id de usuario | Ninguna función lo recibe: la aplicación solo mira si hay sesión, y Postgres usa `auth.uid()`. Se revisa con las invitaciones (HU-11) |
| Nombre y apellidos de una persona | Se validan en un solo sitio, `validarPersona`, y viajan siempre dentro de un objeto con nombres |
| Nombre del árbol al leerlo | Solo se muestra. Lo que se guarda sí exige `NombreArbol` |
| Límite y número de árboles propios | Solo se comparan, en una función, que los recibe en un objeto con nombres |

## 2. Cambios por fichero

### Base de datos (`supabase/`)
Cinco migraciones, creadas con `npm run db:new`. Todas las funciones llevan `search_path` vacío. Todas las tablas llevan RLS. Como Supabase da permisos por defecto en `public`, primero se revocan todos y después se conceden los justos.

| Migración | Contenido |
|---|---|
| `crear_cuentas` | Esquema `privado`, fuera de la API. `privado.cuentas (usuario_id → auth.users en cascada, completada_en)`. Trigger de P1. `public.estado_para_enlace(text)` y `public.enlace_vigente(text)`, solo para `service_role`. `public.mi_cuenta_completa()`, para `authenticated` |
| `crear_arboles` | Tablas, claves, permisos y RLS |
| `limitar_arboles` | `privado.ajustes`, `limite_arboles_propios()`, `privado.recortar`, trigger del nombre de `arboles` y `crear_arbol(nombre)`, que exige una cuenta completa, bloquea por usuario y crea árbol y Propietario juntos |
| `validar_fichas` | En `privado`: `es_fecha_parcial`, `primer_dia`, `ultimo_dia`, `mas_anios` y `hoy_madrid(timestamptz)`. Trigger de `personas` |
| `validar_progenitores` | Trigger de `filiaciones` y comprobación de los 12 años al editar un nacimiento |

Tablas:

| Tabla | Columnas | `authenticated` puede |
|---|---|---|
| `arboles` | `id`, `nombre`, `propietario_id` (→ `auth.users`, en cascada), `creado_en` | leer todo menos `propietario_id`; cambiar `nombre` (solo Propietario) |
| `miembros` | `arbol_id`, `usuario_id`, `rol`; clave (`arbol_id`, `usuario_id`); un solo Propietario por árbol | leer su propia fila |
| `personas` | `id`, `arbol_id`, `nombre`, `apellidos`, `nacimiento`, `defuncion`, `creada_en`; única (`arbol_id`, `id`) | leer; insertar; cambiar solo los cuatro datos |
| `filiaciones` | `arbol_id`, `hijo_id`, `progenitor_id`, `creada_en`; clave (`hijo_id`, `progenitor_id`); claves foráneas compuestas con `arbol_id` | leer; insertar; borrar |

`anon` no tiene ningún permiso. Detalles que importan:
- **«Hoy»:** `to_char(ahora at time zone 'Europe/Madrid', 'YYYY-MM-DD')`. El instante entra por parámetro, con `now()` por defecto, y así se prueban las noches de invierno y de verano.
- **Espacios:** se recorta con la lista exacta de caracteres que quita `trim()` de JavaScript, no con `\s`.
- **Fechas:** se comparan como texto con `COLLATE "C"`, para que no dependa del idioma de la base de datos.
- **Rechazos:** `raise exception` con un código estable en el mensaje (`ciclo`, `nombre.demasiado_largo`). Los de 12 años al editar llevan en `DETAIL` los dos `id`, para poder nombrarlos.
- **Orden al añadir un progenitor:** el de RF-31 de la spec 001.

`config.toml`: confirmación obligatoria, 8 caracteres, `max_frequency = "1m"`, `otp_length = 10`, URL permitidas de los puertos 3000 y 3100, y `templates/enlace.html` para los dos correos que usa Supabase («confirmation» y «magic_link»). Los límites por IP suben **solo en local**, porque todos los tests salen de la misma. `seed.sql`: cuentas ficticias completas con los tres roles.

### Compartido (`src/shared/`, `src/lib/`)
| Fichero | Contenido |
|---|---|
| `lib/supabase/server.ts` | Se le añaden las opciones de cookies de P13 |
| `lib/supabase/admin.ts` | Nuevo. Único fichero que lee `SUPABASE_SECRET_KEY`: cliente sin cookies ni sesión guardada, con la IP del visitante |
| `lib/supabase/sesion.ts` | Nuevo. `usuarioActual()`: el `id`, `null` sin sesión, o un error si Auth no responde |
| `src/proxy.ts` | Nuevo. Lo de 1.4; la decisión de a dónde ir es una función pura |
| `shared/utils/` | `texto.ts` (contar puntos de código), `formulario.ts` (`leerTexto` y `leerCampo`, hoy en `arbol`), `rutas.ts` (`volver` seguro) |
| `shared/hooks/useEnvio.ts`, `shared/components/Campo.tsx` | Suben de `arbol`, porque `auth` es el segundo que los usa |
| `shared/components/AvisoDePruebas.tsx` | Sustituye a `AvisoTemporal` (RF-33) |
| `shared/components/RecargarAlVolver.tsx` | P12 |
| `instrumentation-client.ts` | P5 |
| `next.config.ts` | `/` redirige a `/arboles`. `logging.serverFunctions: false`: en desarrollo, Next escribe en la terminal los argumentos de cada acción, contraseñas incluidas |

`leerTexto` trata como vacío un texto con el carácter nulo, que Postgres no admite. `lib/supabase/client.ts` no se toca ni se usa.

### Cuentas (`src/features/auth/`)
| Fichero | Contenido |
|---|---|
| `domain/email.ts`, `domain/contrasena.ts` | Normalizar y validar |
| `enlace.ts` | `pedirEnlace`, `comprobarEnlace`, `completarCuenta` (P2, P4, P7, P8) |
| `sesion.ts` | `iniciarSesion`, `cerrarSesion` (P10, P11) |
| `actions.ts`, `textos.ts` | Server Actions y mensajes |
| `FormularioEmail.tsx`, `RevisaTuCorreo.tsx`, `FormularioContrasena.tsx`, `FormularioEntrar.tsx`, `CerrarSesion.tsx`, `EnlaceNoValido.tsx` | Interfaz. Todos los formularios llevan `method="post"`: si se envían antes de que cargue JavaScript, el navegador no pone la contraseña en la dirección |

### Árbol (`src/features/arbol/`)
| Fichero | Contenido |
|---|---|
| `domain/{persona-id,arbol-id,nombre-arbol}.ts` | [Cambio 2026-12-30] Value Objects de 1.6. `Persona` y `Filiacion` pasan a usar `PersonaId` |
| `domain/acceso.ts`, `domain/arboles.ts` | Roles y qué permite cada uno; límite y orden de «Mis árboles» |
| `domain/persona.ts` | Longitud en puntos de código |
| `application/aplicar.ts` | P19 |
| `application/{listar-arboles,crear-arbol,renombrar-arbol}.ts` | Nuevos. Los casos de uso actuales reciben `arbolId` |
| `application/ports/` | `ArbolRepository` (P19) y `MisArbolesRepository` |
| `infrastructure/supabase-*.ts` | Los dos adaptadores. `errores.ts` traduce los códigos de Postgres |
| `infrastructure/in-memory-arbol-repository.ts` | Se adapta al puerto y queda para los tests. Se elimina `almacenCompartido` |
| `composition.ts` | Crea el repositorio en cada petición, con la sesión del usuario |
| `presentation/` | `MisArboles`, `FormularioArbol` (crear y cambiar nombre), `ArbolNoDisponible`, `SoloConsulta`, `SesionCerrada`. Los componentes actuales reciben `arbolId` y si se puede editar |

### Rutas (`src/app/`)
| Ruta | Pantalla |
|---|---|
| `(cuenta)/entrar`, `registro`, `pedir-enlace`, `elegir-contrasena` | Con el aviso y, si hay sesión, cerrar sesión |
| `(privado)/arboles`, `arboles/nuevo` | «Mis árboles» y crear |
| `(privado)/arboles/[arbolId]` y sus `nombre`, `personas/nueva`, `personas/[id]`, `personas/[id]/editar` | El árbol |
| `(privado)/personas/[...ruta]` | Enlaces de la spec 001: ficha no disponible y volver a «Mis árboles» |

Las rutas de `(arbol)` se eliminan.

## Datos y seguridad
- **Reversión:** cada migración lleva en la cabecera el SQL que la deshace, en orden inverso. Borra árboles y fichas, así que tras el primer uso real solo se corrige hacia delante.
- **Compatibilidad:** la versión publicada no usa la base de datos, por lo que se pueden aplicar antes del merge. Las cuentas que ya hubiera en `auth.users` quedarían pendientes y se completan pidiendo un enlace.
- **Clave secreta:** nunca en un cliente con cookies. V1 busca claves en `.next/static`.
- Las acciones no devuelven emails, y ni métricas ni errores llevan datos personales.

## 3. Orden de implementación
Base de datos (T1 a T6) → cuentas (T7 a T11) → árbol (T18 y T12 a T16) → E2E (T17). La aplicación sigue funcionando en memoria hasta T15, que hace el cambio de una vez. Desde T9 se prueba con `npm run dev:local`: `npm run dev` usa la base de datos real, que no tendrá las tablas hasta U6.

## 3a. Testear u observar
Fase actual: `mvp`.

| Pregunta | Respuesta |
|---|---|
| ¿Comportamiento conocido? | SÍ: 53 RF con ejemplos |
| ¿Coste de fallar alto? | SÍ: datos de una familia a la vista de otra |
| ¿Requisito estable? | SÍ: es la base del resto |
| ¿Simulable? | SÍ: Supabase local. NO: la entrega real del correo (V3) |

**TESTEAR.** `app-phase.json` no cambia.

| Métrica | Atributos | Pregunta |
|---|---|---|
| `auth.enlace_enviado` | `cuenta`: `nueva`, `pendiente` | Con la siguiente: ¿cuántos registros se completan? |
| `auth.cuenta_completada` | — | La anterior |
| `auth.enlace_abierto` | `resultado`: `valido`, `no_valido` | ¿Cuántos abren y no terminan? |
| `auth.sesion` | `resultado`: `iniciada`, `credenciales`, `limite` | ¿Adelantar HU-21? |
| `arbol.creado` | — | ¿Cuántas cuentas crean árbol? |
| `arbol.ficha_guardada` (existe) | se añade `primera`: sí o no | ¿Cuántos árboles pasan de vacíos? |
| `arbol.rechazo` (existe) | se añade `limite_de_arboles` | ¿Se revisa D8? |
| `arbol.desacuerdo` | `motivo` | ¿Rechaza Postgres algo que la app acepta? |

## 3b. Lista de tests
Los valores son los de «Ejemplos por requisito». `npm test` no necesita Docker; `npm run test:integration` sí.

**Mismos casos, dos capas (RNF-2).** `test/casos/fichas.ts` y `test/casos/progenitores.ts` contienen solo datos: punto de partida, operación y resultado. Los recorren un test unitario, contra el dominio, y uno de integración, contra las tablas y con la sesión de un Propietario. Los casos con fechas futuras se calculan a partir de «hoy», que cada test aporta. En las fichas, Postgres da un motivo y debe ser uno de los de la aplicación; en los progenitores, exactamente el mismo.

**Unit (`test/unit/`)**
1. `auth/domain`: emails de la spec; contraseñas de 7, 8, 72 y 73 letras, `ñ` × 36 y × 37, vacía, con espacios, distintas, corta y distinta.
2. `shared/utils`: 100 y 101 emojis; `volver` con otro dominio, `//otra`, `/\otra` y una ruta no permitida.
3. `proxy`: tabla de método, ruta y sesión.
4. `auth/enlace` y `auth/sesion`, con Auth simulado: la respuesta llega sin esperar al envío; cada estado de P2; fallo y cupo reportados sin el email; un paso que falla en P7 no escribe cookies; P10 y P11.
5. `arbol/domain`: roles, y uno desconocido; nombre con 0, 1, 100 y 101 caracteres; límite 1 y 2; orden de RF-17. [Cambio 2026-12-30] Ids: UUID válido, en mayúsculas, vacío y mal formado.
6. `arbol/application`: orden de RF-42, también con un id mal formado; `aplicar` con rechazo simultáneo y con desacuerdo.
7. `presentation/actions` de los dos módulos: resultado, métricas y ausencia de datos personales.

**Integración de interfaz (`*.test.tsx`):** cada formulario en éxito, error, en curso, doble pulsación y fallo de red; «Mis árboles» vacío, con árboles y al límite; Lector sin opciones; sesión cerrada que conserva lo escrito; el aviso con su texto exacto.

**Integración con Supabase local (`test/integration/`)**
1. `auth/supuestos`: lo que P2, P4, P6, P7 y P9 dan por hecho de Auth.
2. `auth/cuentas`: el trigger, los cuatro estados y la vigencia a 59 y 61 minutos, cambiando la hora del envío con SQL.
3. `bd/aislamiento`: cada tabla y cada operación con Propietario, Editor, Lector, sin ser miembro y sin sesión; RF-43 a RF-45.
4. `bd/arboles`: `crear_arbol`, dos a la vez, límite 2 y vuelta a 1.
5. `bd/fichas` y `bd/progenitores`: los casos compartidos; las funciones de fecha contra las de TypeScript en una rejilla de fechas; «hoy» a las 23:30 UTC en invierno y a las 22:30 UTC en verano; varias filas en una sola petición.
6. `bd/concurrencia`: RF-31, con dos conexiones a la vez, repetido 20 veces.
7. `arbol/supabase-arbol-repository`: el adaptador completo.

El SQL de administración se ejecuta con `docker exec … psql`, para no añadir una dependencia.

**E2E (Chromium).** Cada test crea su cuenta. El correo se lee de la API de Mailpit (puerto 54324).
1. Registrarse, abrir el enlace, cerrarlo, abrirlo en otro navegador, completar, crear árbol, añadir dos personas y un progenitor, y recargar.
2. Entrar volviendo a la ficha pedida; salir, volver atrás y no ver nada; el otro dispositivo sigue dentro.
3. Una cuenta no ve el árbol de otra: misma respuesta que con uno que no existe.
4. Sesión cerrada en otra pestaña mientras se edita.
5. Los de la spec 001, dentro de un árbol.

## 3c. Errores
| Fallo | Tratamiento |
|---|---|
| Rechazos esperados | Resultado con código. No se reportan |
| Correo no enviado o cupo agotado | `reportError(new BusinessError("auth.envio_de_enlace", código))`: es el mecanismo del proyecto para severidad alta. Auth usa el mismo código para «cupo agotado» y «hace menos de 1 minuto»; se distinguen repitiendo `estado_para_enlace` |
| Demasiados intentos al entrar | Aviso de espera, igual para cualquier email, y error de severidad baja |
| Auth o la base de datos no responden | `useEnvio` en los formularios; `FeatureBoundary` con «Reintentar» en las secciones (RF-53) |
| Desacuerdo entre capas | `BusinessError("arbol.desacuerdo", motivo)` y el mensaje de la regla |
| Árbol sin Propietario o vínculo entre árboles | Las claves lo impiden; si aparece, `BusinessError("arbol.datos_corruptos", …)` |
| No se puede comprobar el rol | Se deniega |

`trail` usa los textos de la spec. `classifyError` no cambia.

## 4. Validación
- `npm run quality`, `typecheck`, `test:coverage`, `test:mutation`, `test:integration`, `build` y `test:e2e`; `snyk code test`.
- Tras el build, ni la clave pública ni la secreta aparecen en `.next/static`.
- Manual: la demostración de la spec, en local, y el correo real en producción.

## 5. Trazabilidad
| RF | Cambio | Tests |
|---|---|---|
| RF-1 a RF-3, RF-35, RF-47 | `enlace.ts`, `crear_cuentas`, `FormularioEmail` | unit 1 y 4, integración 1 y 2, E2E 1 |
| RF-4, RF-5, RF-46, RF-49 | `enlace.ts`, `contrasena.ts`, `FormularioContrasena` | unit 1 y 4, integración 1 y 2, E2E 1 |
| RF-6 a RF-8, RF-50 | `sesion.ts`, `FormularioEntrar` | unit 4, interfaz, E2E 2 |
| RF-9, RF-10, RF-51 | `CerrarSesion`, P11, P12 | unit 4, interfaz, E2E 2 |
| RF-11, RF-37 | `proxy.ts`, `rutas.ts`, `next.config.ts` | unit 2 y 3, E2E 2 |
| RF-36 | P13, configuración de sesiones | unit 4 (duración de la cookie), V2 |
| RF-48 | Acciones, `SesionCerrada` | unit 6 y 7, interfaz, E2E 4 |
| RF-12, RF-14 a RF-16, RF-41 | `limitar_arboles`, `arboles.ts` | unit 5, integración 4 |
| RF-13, RF-38, RF-39 | `nombre-arbol.ts`, `acceso.ts`, trigger del nombre, `FormularioArbol` | unit 5, integración 3 y 4, interfaz |
| RF-17, RF-18, RF-53 | `listar-arboles`, `MisArboles` | unit 5, interfaz |
| RF-19, RF-20 | Adaptador de Supabase | integración 7, E2E 1 y 5 |
| RF-21, RF-22 a RF-25, RF-42 | `acceso.ts`, `aplicar.ts`, triggers | unit 5 y 6, integración 3 y 7, interfaz |
| RF-26, RF-27 | `aplicar.ts`, `ArbolNoDisponible` | unit 6, E2E 3 |
| RF-28, RF-29, RF-43 a RF-45 | `crear_arboles` | integración 3 |
| RF-30, RF-40, RF-52 | `validar_fichas`, `validar_progenitores`, `persona.ts`, `texto.ts` | casos compartidos, unit 2, integración 5 |
| RF-31 | Bloqueo por árbol y por usuario | integración 4 y 6 |
| RF-32 | `aplicar.ts`, `errores.ts` | unit 6, integración 7 |
| RF-33 | `AvisoDePruebas` | interfaz, E2E 1 |
| RF-34 | `useEnvio` | interfaz |
| RF-54 (añadido 2026-12-30, #18) | `ListaPersonas`, `SeccionNombre`, `listar-personas` | interfaz |

## 6. Riesgos y marcha atrás
- **R1. Supuestos sobre Auth.** El comportamiento del servidor no se puede leer en `node_modules`. T1 lo comprueba contra el servidor local antes de escribir nada más; si algo falla, se para y se revisa el plan.
- **R2. Versiones distintas.** Auth puede ser otra versión en producción. V3 repite el registro completo allí.
- **R3. Trigger en `auth.users`.** Si fallara, nadie podría elegir contraseña. Se quita con una línea de SQL, que va en la cabecera.
- **R4. Entrega del correo.** Depende de Hostalia y de los cupos (U3 y U5).
- **R5. Volver atrás en Safari y Firefox.** Los E2E solo usan Chromium en esta fase. Se prueba a mano en V2.
- **R6. Identificadores en direcciones.** Sentry registra las URL, con el UUID del árbol y de la ficha. Son aleatorios, igual que en la spec 001.
- **Marcha atrás:** revertir el merge deja la versión en memoria y no toca la base de datos.

## Documentación a actualizar al cerrar
- `spec.md`, `plan.md` y `tasks.md`; notas de sustitución en la spec 001.
- `MEMORY.md`: funciones, modelo de datos, excepciones retiradas y uso de las previews.
- `docs/modelo-dominio.md`: `propietario_id` y las tablas de `privado`. `docs/dependencies.md`: `@supabase/supabase-js` pasa a importarse directamente.
