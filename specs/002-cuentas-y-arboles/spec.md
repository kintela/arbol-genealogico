# Spec 002 — Cuentas, árbol propio y aislamiento entre familias
- **Estado:** Implementada (validada por el usuario el 2026-12-30, issue #18)
- **Issue:** #18
- **Origen:** HU-01, HU-17 y HU-18; HU-04 y HU-05 (lo que dejó pendiente la spec 001); RNF-1 (contraseñas), RNF-2, RNF-6, RNF-7 y RNF-8 (solo árboles privados); D3, D7, D8 y D9 (solo árboles privados)

> La spec 004 (#23) extiende a las parejas RF-19, RF-21, RF-23, RF-24, RF-28, RF-31, RF-43 y RF-45, y amplía RF-30 y RF-40. Detalle en `specs/004-registrar-parejas/spec.md`, «Cambios sobre specs anteriores».

## Contexto y objetivo
Hoy cualquiera que abra la web ve y cambia el mismo árbol, y los datos se pierden al reiniciar el servidor. Esta spec hace que cada persona tenga su cuenta, cree el árbol de su familia y lo conserve, sin que otras familias puedan verlo ni tocarlo. Es la base que necesitan las invitaciones, las fotos y cualquier uso con datos reales.

Decisiones de partida, tomadas por el usuario el 2026-12-29:
- Las fichas y las filiaciones de la spec 001 pasan a guardarse en Supabase, dentro de un árbol. Los datos que haya en memoria se descartan, porque son ficticios.
- Las reglas de la spec 001 se validan también en Postgres, con el mismo resultado que en la aplicación.
- El registro pide solo el email. La contraseña se elige al abrir el enlace que llega a ese correo, de modo que nadie puede dejar puesta una contraseña en la cuenta de otra persona. Esto cambia HU-01 (ver «Historias de usuario»).
- Cada árbol distingue tres roles, Propietario, Editor y Lector, aunque todavía no se pueda invitar a nadie.

## Usuarios / actores
- **Visitante**: persona sin sesión iniciada. Puede registrarse, abrir su enlace, elegir contraseña e iniciar sesión.
- **Usuario registrado**: persona con la sesión iniciada. Puede crear un árbol propio y ver los árboles de los que es miembro.
- **Miembro**: usuario registrado con un rol en un árbol concreto. El rol es por árbol, no por cuenta:
  - **Propietario**: creó el árbol; lo consulta, lo modifica y puede cambiarle el nombre.
  - **Editor**: lo consulta y modifica sus fichas y vínculos.
  - **Lector**: solo lo consulta.
- **Responsable**: quien administra la aplicación. En esta versión es el único que puede borrar una cuenta, desde el panel de Supabase.

En esta versión, desde la aplicación solo se llega a ser Propietario. Los roles Editor y Lector se comprueban con datos de prueba hasta que existan las invitaciones (HU-11).

Una cuenta está **pendiente** desde que se pide el registro hasta que se elige la contraseña. Desde ese momento está **completa**.

## Historias de usuario
- HU-01 (con cambios): Como visitante, quiero registrarme e iniciar sesión con email y password, para acceder a mis árboles.
- HU-17 (completa, con un criterio nuevo): Como usuario registrado, quiero crear un árbol propio vacío, para empezar el de mi familia.
- HU-18 (completa): Como usuario, quiero que mis datos estén aislados de los de otras familias.
- HU-04 (lo pendiente de la spec 001): el criterio del Lector y la exigencia de ser Propietario o Editor para crear y editar.
- HU-05 (lo pendiente de la spec 001): la validación de las reglas en Postgres.

Los cambios de HU-01 y HU-17 y las historias nuevas HU-20 (borrar la cuenta), HU-21 (recuperar la contraseña) y HU-22 (borrar fichas de personas) están aplicados en `docs/requisitos.md` (2026-12-29, issue #18). Esta spec no cubre HU-20, HU-21 ni HU-22.

## Requisitos funcionales (criterios de aceptación en EARS)
Los números no indican orden: los RF añadidos después de la primera redacción siguen la numeración y se colocan en su apartado.

### Registro y elección de contraseña
- RF-1: CUANDO un visitante envía un email sin cuenta, EL SISTEMA crea la cuenta pendiente, envía a ese email un enlace para elegir la contraseña y muestra «Revisa tu correo». No pide contraseña ni inicia la sesión. La pantalla indica también que, si el correo no llega en unos minutos, se puede pedir otro enlace, y que quien ya tiene cuenta puede iniciar sesión (HU-01).
- RF-2: SI al registrarse el email está vacío o no tiene un formato válido, ENTONCES EL SISTEMA no crea ninguna cuenta ni envía nada, indica el motivo en el campo y conserva lo escrito (HU-01).
- RF-3: SI el email ya tiene una cuenta, ENTONCES EL SISTEMA no crea otra, no cambia la existente y responde exactamente igual que en RF-1. Si está pendiente, envía otro enlace con el límite de RF-35; si está completa, no envía ningún enlace (HU-01).
- RF-4: CUANDO se abre un enlace válido y se envía una contraseña válida, EL SISTEMA da la cuenta por completa, inicia la sesión en ese navegador y lleva a «Mis árboles», aunque el registro se hiciera en otro navegador o dispositivo (HU-01).
- RF-49: CUANDO se abre un enlace válido, EL SISTEMA muestra el formulario para elegir la contraseña, sin completar la cuenta, iniciar sesión ni gastar el enlace. El enlace solo se gasta al guardar la contraseña, de modo que un antivirus o una vista previa que lo abra antes no lo inutiliza (HU-01).
- RF-46: SI al elegir la contraseña esta no tiene entre 8 y 72 caracteres, o las dos escritas no coinciden, ENTONCES EL SISTEMA no completa la cuenta, no gasta el enlace, vacía los dos campos e indica un solo motivo: en el campo de contraseña, que falta, que es corta o que es larga; y solo si es válida, que no coinciden, en el campo de repetición. No exige ningún tipo de carácter (HU-01).
- RF-5: SI el enlace se envió hace más de 1 hora, ya se ha gastado, no es correcto o hay otro más reciente, ENTONCES EL SISTEMA no completa ninguna cuenta ni cambia la sesión que haya, informa de que el enlace no sirve y ofrece pedir otro. Con una sesión iniciada, ofrece además ir a «Mis árboles». Se comprueba al abrirlo y al guardar la contraseña (HU-01).
- RF-35: CUANDO un visitante pide otro enlace, EL SISTEMA lo envía si el email tiene una cuenta pendiente y ha pasado al menos 1 minuto desde el último envío a ese email. En todos los casos responde lo mismo que en RF-1. Se puede pedir desde la pantalla «Revisa tu correo», el aviso de enlace no válido y el inicio de sesión. Un email vacío o con formato no válido se trata como en RF-2 (HU-01).
- RF-47: SI el correo no se puede enviar o se ha agotado el cupo de envíos, ENTONCES EL SISTEMA responde igual que en RF-1, sin revelar el fallo, y lo reporta sin incluir el email (HU-01).

### Inicio y cierre de sesión
- RF-6: CUANDO un visitante envía el email y la contraseña de una cuenta completa, EL SISTEMA inicia su sesión y lo lleva a «Mis árboles» o, si venía de RF-11, a la pantalla que había pedido (HU-01).
- RF-7: SI el email no tiene cuenta o la contraseña no es la suya, ENTONCES EL SISTEMA no inicia la sesión y muestra en ambos casos el mismo mensaje, sin revelar qué dato falla. Conserva el email escrito, pero no la contraseña (HU-01).
- RF-50: SI al iniciar sesión falta un dato o el email no tiene un formato válido, ENTONCES EL SISTEMA lo indica en cada campo, sin comprobar las credenciales (HU-01).
- RF-8: MIENTRAS una cuenta está pendiente, EL SISTEMA no permite iniciar sesión con ella y muestra el mismo mensaje de RF-7. El inicio de sesión ofrece siempre, a todos, pedir otro enlace a quien no terminó el registro (HU-01).
- RF-9: MIENTRAS hay una sesión iniciada, EL SISTEMA ofrece cerrarla en todas las pantallas (HU-01).
- RF-10: CUANDO el usuario cierra la sesión, EL SISTEMA lo devuelve al inicio de sesión y ese navegador deja de mostrar contenido privado, también al volver atrás sin recargar. Las sesiones abiertas en otros navegadores o dispositivos no cambian (HU-01, HU-18).
- RF-51: SI no se puede confirmar el cierre de sesión, por ejemplo por falta de conexión, ENTONCES EL SISTEMA informa de que la sesión puede seguir abierta y ofrece reintentar. No la da por cerrada (HU-01).
- RF-36: EL SISTEMA mantiene la sesión hasta que el usuario la cierra, también al cerrar y volver a abrir el navegador, dentro de los límites de vida que cada navegador impone a las cookies. La aplicación no añade una caducidad por falta de uso (HU-01).
- RF-11: SI alguien sin sesión, o con una que ya no es válida, pide una pantalla de «Mis árboles» o de un árbol, ENTONCES EL SISTEMA no devuelve ningún dato, muestra el inicio de sesión y, después de entrar, lo lleva a la pantalla pedida. Solo se vuelve a pantallas de la propia aplicación (HU-01, HU-18).
- RF-48: SI alguien sin sesión válida envía una operación, ENTONCES EL SISTEMA no cambia nada, avisa de que la sesión se ha cerrado y conserva lo escrito en pantalla. Ofrece iniciar sesión en otra pestaña, para poder volver a guardar después (HU-01, HU-18).
- RF-37: CUANDO alguien abre la página principal, EL SISTEMA muestra, sin sesión, el inicio de sesión con acceso al registro y, con sesión, «Mis árboles» (HU-01, HU-17).

### Árbol propio y «Mis árboles»
- RF-12: CUANDO un usuario registrado crea un árbol con un nombre válido, EL SISTEMA lo crea sin personas y con ese usuario como Propietario. Las dos cosas ocurren juntas: nunca queda un árbol sin Propietario (HU-17).
- RF-13: SI al crear un árbol o cambiar su nombre, este no tiene entre 1 y 100 caracteres después de recortarlo (RF-52), ENTONCES EL SISTEMA no guarda nada, indica el error en el campo y conserva lo escrito (HU-17).
- RF-38: CUANDO el Propietario cambia el nombre de su árbol por otro válido, EL SISTEMA lo guarda y lo muestra a todos los miembros, sin cambiar las personas, los vínculos ni los roles (HU-17).
- RF-39: SI un Editor o un Lector intenta cambiar el nombre del árbol, ENTONCES EL SISTEMA lo rechaza, no cambia nada e informa de que solo puede hacerlo el Propietario. La opción solo se muestra al Propietario (HU-17).
- RF-14: SI el usuario ya es Propietario de tantos árboles como permite el límite, ENTONCES EL SISTEMA rechaza crear otro, no cambia nada, explica el motivo con el límite vigente y ofrece ir a «Mis árboles». Con el límite actual: «Ya tienes 1 árbol propio, que es el máximo por cuenta.». También se cumple si llegan varias peticiones a la vez (HU-17, D8).
- RF-15: EL SISTEMA no cuenta para ese límite los árboles en los que el usuario es Editor o Lector (HU-17, D8).
- RF-16: EL SISTEMA trata el límite de árboles propios como un valor configurable, que hoy es 1, igual en la aplicación y en Postgres. Cambiarlo no modifica ni borra los árboles que ya existen (D8).
- RF-17: CUANDO un usuario registrado abre «Mis árboles», EL SISTEMA muestra todos los árboles de los que es miembro y ninguno más, cada uno con su nombre y el rol del usuario en él, y permite abrirlos. Los propios van primero y los compartidos, después; dentro de cada grupo, por orden alfabético español, sin distinguir mayúsculas ni tildes, y a igualdad de nombre, primero el creado antes (HU-17, HU-18, D3).
- RF-18: MIENTRAS el usuario tiene menos árboles propios de los que permite el límite, EL SISTEMA ofrece crear uno en «Mis árboles». MIENTRAS lo ha alcanzado, no lo ofrece (HU-17).
- RF-53: MIENTRAS se cargan los árboles, EL SISTEMA lo indica en «Mis árboles». SI no se pueden cargar, ENTONCES muestra un error con opción de reintentar, sin decir que no hay árboles ni ofrecer crear uno (HU-17).

### Fichas y progenitores dentro de un árbol
- RF-19: EL SISTEMA guarda cada persona y cada filiación dentro de un único árbol y las conserva aunque el servidor se reinicie o se publique otra versión (HU-04, HU-05, RNF-7).
- RF-20: EL SISTEMA aplica por separado a cada árbol el comportamiento de la spec 001, con los cambios del apartado «Cambios sobre la spec 001». La lista, el selector de progenitores y el tope de 500 fichas solo tienen en cuenta las personas de ese árbol (HU-04, HU-05).
- RF-21: SI se intenta unir como progenitor e hijo a personas de árboles distintos, ENTONCES EL SISTEMA lo rechaza como ficha no disponible y no cambia nada, aunque el usuario sea miembro de los dos árboles. Es un rechazo normal, que no se reporta (HU-05, HU-18).
- RF-52: EL SISTEMA cuenta los caracteres y recorta los campos igual en la aplicación y en Postgres. Un carácter es un punto de código Unicode: «ñ» cuenta 1 y un emoji simple, 1. Recortar es quitar del principio y del final cualquier espacio en blanco, incluidos tabuladores, saltos de línea y espacios de no separación; los interiores se respetan. Se recortan todos los campos menos las contraseñas (HU-01, HU-04, HU-17).

### Permisos por rol
- RF-22: CUANDO un Propietario o un Editor crea o edita una ficha, o añade o quita un progenitor, EL SISTEMA aplica la operación si se cumplen las reglas (HU-04, HU-05).
- RF-23: MIENTRAS el usuario es Lector de un árbol, EL SISTEMA le muestra la lista y las fichas con sus progenitores, sin ninguna opción de crear, editar, añadir ni quitar (HU-04).
- RF-24: SI un Lector pide una pantalla de edición o envía una operación que modifica fichas o vínculos, ENTONCES EL SISTEMA la rechaza, no cambia nada e informa de que su rol solo permite consultar (HU-04).
- RF-25: EL SISTEMA comprueba la sesión y el rol en cada operación, con el rol que el usuario tenga en ese momento y no con el que tenía al abrir la pantalla (HU-18).
- RF-42: SI una petición tiene varios motivos de rechazo, ENTONCES EL SISTEMA informa solo del primero de este orden: sin sesión, árbol no disponible, rol sin permiso, ficha no disponible y reglas de los datos (HU-04, HU-18).

### Aislamiento entre familias
- RF-26: SI un usuario pide por URL un árbol del que no es miembro, o una de sus fichas, ENTONCES EL SISTEMA lo deniega con «Este árbol no está disponible» y ofrece volver a «Mis árboles». La respuesta es idéntica si el árbol no existe, para no revelarlo (HU-18).
- RF-27: SI un usuario envía una operación sobre un árbol del que no es miembro, ENTONCES EL SISTEMA la rechaza con la misma respuesta de RF-26, exista o no el árbol, y no cambia nada (HU-18).
- RF-28: EL SISTEMA aplica las mismas reglas de acceso en la base de datos. Una petición directa a ella, sin pasar por la aplicación, no permite leer ni modificar nada de un árbol ajeno; con rol Lector, no permite modificar; el nombre del árbol solo lo puede cambiar su Propietario; y sin sesión no permite nada (HU-17, HU-18, RNF-7).
- RF-29: SI un usuario intenta, por cualquier vía, hacerse miembro de un árbol, cambiar un rol o poner a otra cuenta como Propietario, ENTONCES EL SISTEMA lo rechaza. En esta versión, la única forma de ser miembro es crear el árbol (HU-18, D1).
- RF-43: SI cualquier miembro, también el Propietario, intenta borrar un árbol, una persona o un miembro, o mover una persona o un vínculo a otro árbol, aunque sea con una petición directa a la base de datos, ENTONCES EL SISTEMA lo rechaza y no cambia nada. Quitar un progenitor sigue permitido a Propietario y Editor (HU-18).
- RF-44: EL SISTEMA muestra a cada miembro solo su propia pertenencia y su propio rol, también en la base de datos. Nadie ve qué otras cuentas acceden al árbol, tampoco el Propietario (HU-18).
- RF-45: CUANDO el responsable borra una cuenta desde el panel de Supabase, EL SISTEMA borra con ella sus árboles propios, con todas sus fichas, filiaciones y accesos, y su pertenencia a árboles ajenos. Los árboles ajenos no cambian (HU-18, RNF-8).

### Reglas en Postgres
- RF-30: EL SISTEMA valida también en Postgres que una persona no tiene más de 2 progenitores, no es su propio progenitor, no repite vínculo, no forma ciclos y no tiene un progenitor que no pueda ser al menos 12 años mayor. Con los mismos datos, Postgres acepta y rechaza lo mismo que la aplicación, y al añadir un progenitor da el mismo motivo, en el orden de RF-31 de la spec 001. Se aplica también al editar un nacimiento y con fechas parciales (HU-05, RNF-2).
- RF-40: EL SISTEMA valida también en Postgres, con el mismo resultado que la aplicación, el resto de reglas de las fichas de la spec 001: recorte de extremos y campos con solo espacios (RF-23), formato y existencia de las fechas (RF-4), nombre obligatorio y longitudes (RF-5), defunción anterior al nacimiento (RF-19), fechas futuras según la hora de Europe/Madrid (RF-20) y tope de 500 fichas por árbol (RF-21) (HU-04, RNF-2).
- RF-41: EL SISTEMA valida también en Postgres la longitud del nombre del árbol (RF-13) y el límite de árboles propios (RF-14) (HU-17).
- RF-31: SI varias operaciones simultáneas sobre el mismo árbol incumplen juntas una regla, ENTONCES EL SISTEMA rechaza las necesarias para que la regla se cumpla, aunque lleguen a copias distintas del servidor (HU-04, HU-05, RNF-2).
- RF-32: SI Postgres rechaza una operación que la aplicación había aceptado, ENTONCES EL SISTEMA no guarda ningún cambio de ella y muestra el mismo mensaje, en el mismo sitio, que cuando la rechaza la aplicación. Si fallan varios campos, basta con que Postgres dé el motivo de uno: mostrarlos todos juntos (RF-24 de la spec 001) corresponde a la aplicación (HU-04, HU-05, HU-17, RNF-2).

### Aviso de versión en pruebas
- RF-33: EL SISTEMA muestra de forma permanente, en el inicio de sesión, en todos los pasos del registro, en «Mis árboles» y en todas las pantallas de un árbol, el aviso «Versión en pruebas: en las fichas usa solo datos ficticios. Tu email se guarda para darte acceso y todavía no se pueden borrar los datos.». Sustituye a la advertencia de la spec 001 y se mantiene hasta que se puedan borrar el árbol (HU-19) y la cuenta (HU-20) (RNF-8, D9). [Excepción 2027-01-02, issue #24: el responsable carga datos reales en su propio árbol «LosMartinez»; el aviso no cambia y la excepción se revisa antes de HU-11 o HU-23. Detalle en la spec 005, RF-30]

### Formularios
- RF-34: MIENTRAS está en curso un envío de registro, petición de enlace, elección de contraseña, inicio o cierre de sesión, creación de árbol o cambio de su nombre, EL SISTEMA lo indica y no admite un segundo envío del mismo formulario (HU-01, HU-17).

### Nombre del árbol en su pantalla
- RF-54: MIENTRAS un miembro ve la lista de personas de un árbol, EL SISTEMA muestra el nombre del árbol, y el nuevo tras cambiarlo (HU-17). [Añadido el 2026-12-30, issue #18]

## Cambios posteriores
[Cambio 2026-12-31, issue #21] La [spec 003](../003-recuperar-contrasena/spec.md) (recuperar la contraseña) cambia lo siguiente. El resto sigue vigente; «003/RF-N» es su requisito RF-N.

| Esta spec | Qué cambia |
|---|---|
| RF-5 y RF-35 (último enlace y 1 minuto entre envíos) | Los dos límites se comparten con los enlaces de recuperación del mismo email. «Pedir otro» desde el aviso de un enlace que no sirve sigue las reglas de la recuperación, así que una cuenta completa también recibe enlace (003/RF-13). Desde el inicio de sesión («no terminaste el registro») y el «Revisa tu correo» del registro, RF-35 no cambia |
| RF-25 (sesión y rol en cada operación) | Una excepción: tras recuperar la contraseña, un acceso ya concedido en otro dispositivo puede seguir hasta 1 hora (003/RF-15). El rol se sigue comprobando en cada operación |
| RF-33 y RF-34 (aviso y envíos en curso) | Se aplican también a las pantallas de la recuperación (003/RF-17 y 003/RF-18) |
| RF-36 (duración de la sesión) | Dura hasta que el usuario la cierra o hasta que se guarda una contraseña con un enlace de recuperación en otro navegador o dispositivo (003/RF-15). RF-10 no cambia |
| Caso límite «Contraseña olvidada» | Queda sin efecto: ya se puede recuperar |

**Fallo corregido:** una cuenta pendiente que pedía otro enlace (RF-3 y RF-35) podía quedar como completa sin haber elegido contraseña, y ya no recibía más enlaces de registro. Ahora sigue pendiente hasta que se elige (003/RF-27). El usuario comprobó que en producción había 0 cuentas afectadas.

## Cambios sobre la spec 001
La spec 001 sigue vigente salvo en lo siguiente:

| Spec 001 | Qué cambia |
|---|---|
| Actor «Visitante anónimo» | Donde dice «visitante», pasa a ser un miembro del árbol: cualquiera para consultar; Propietario o Editor para modificar |
| RF-5 (longitudes) y RF-23 (espacios) | Se precisan con RF-52. Un emoji simple pasa a contar 1 carácter en lugar de 2 |
| RF-15 (advertencia permanente) | La sustituye RF-33 |
| RF-16 (al reiniciar, árbol vacío) | Queda sin efecto: lo sustituye RF-19 |
| RF-18 (reglas en el servidor) | Se amplía con RF-25, RF-30, RF-31 y RF-40 |
| RF-21 (tope de 500 fichas) | El tope es por árbol (RF-20) |
| RF-17 y RF-33 (ficha que ya no existe e identidad no reutilizada) | Siguen vigentes. Un reinicio ya no hace desaparecer fichas |
| Caso límite de varias copias del servidor con memoria propia | Desaparece: todas ven los mismos datos |

**Excepciones temporales que se eliminan** (spec 001, «Dependencias»):

| Excepción | Queda resuelta con |
|---|---|
| Constitución 5.5 y 7: sin autenticar ni autorizar | RF-6 a RF-11, RF-22 a RF-29, RF-42 a RF-44 y RF-48 |
| Constitución 6.1: sin Supabase ni integridad en la base de datos | RF-19, RF-28, RF-30 a RF-32, RF-40 y RF-41 |
| Aislamiento entre familias, HU-18 y RNF-7: un solo árbol visible para todos | RF-17, RF-20, RF-21, RF-26 a RF-29, RF-43 y RF-44 |
| RNF-8: el árbol no es privado y no se pueden borrar los datos | **Solo en parte**: el árbol pasa a ser privado, pero los usuarios todavía no pueden borrar su árbol (HU-19) ni su cuenta (HU-20). Mientras tanto se aplica RF-33 |

## Ejemplos por requisito (se convierten en tests, TDD)
Todos los datos son ficticios. Cuentas completas: `ana@example.com` y `luis@example.com`. Ana es Propietaria del árbol «Familia Robles», que tiene la ficha de Juan. Luis no es miembro de ese árbol, salvo que se diga otra cosa. «Directamente» significa con una petición a la base de datos, sin pasar por la aplicación.

| RF | Dado | Cuando | Entonces |
|---|---|---|---|
| RF-1 | `eva@example.com` sin cuenta | me registro con ese email | cuenta pendiente, un correo con enlace a `eva@example.com`, «Revisa tu correo» y ninguna sesión iniciada |
| RF-1 | formulario de registro | lo abro | solo pide el email |
| RF-2 | formulario de registro | envío `eva@` | no se crea la cuenta; error en email; `eva@` sigue escrito |
| RF-2 | formulario de registro | envío el email vacío o con solo espacios | no se crea la cuenta; se indica que falta el email |
| RF-3 | `ana@example.com`, con cuenta completa | me registro con ese email | la misma respuesta que en RF-1; no se envía ningún enlace; Ana entra con su contraseña de siempre |
| RF-3 | `ana@example.com`, con cuenta completa | me registro con « Ana@Example.com » | igual que en el ejemplo anterior |
| RF-3 | Eva, pendiente, con el último envío hace 5 minutos | me registro otra vez con su email | la misma respuesta; se envía otro enlace; sigue habiendo una sola cuenta |
| RF-49 | Eva, pendiente, con un enlace válido | un antivirus lo abre y después lo abre Eva | Eva ve el formulario para elegir la contraseña y puede terminar |
| RF-49 | Eva abre su enlace y cierra la página sin elegir contraseña | lo abre otra vez a los 10 minutos | ve de nuevo el formulario; la cuenta sigue pendiente |
| RF-4 | Eva, pendiente, con el formulario del enlace abierto | escribe dos veces `robles-1867` | la cuenta queda completa, hay sesión como Eva y ve «Mis árboles» |
| RF-4 | Eva se registró en el ordenador | abre el enlace en el móvil y elige contraseña | la cuenta queda completa y hay sesión en el móvil |
| RF-4 | Luis tiene la sesión iniciada en ese navegador | se completa ahí la cuenta de Eva | la sesión pasa a ser la de Eva |
| RF-46 | formulario del enlace | escribo dos veces una contraseña de 7 caracteres | cuenta pendiente; error «corta» en contraseña; los dos campos quedan vacíos; el enlace sigue sirviendo |
| RF-46 | formulario del enlace | escribo dos veces `aaaaaaaa` (8 caracteres) | la cuenta queda completa: no se exigen tipos de carácter |
| RF-46 | formulario del enlace | escribo dos veces una contraseña de 72 letras sin tilde | la cuenta queda completa |
| RF-46 | formulario del enlace | escribo dos veces una contraseña de 73 caracteres | cuenta pendiente; error «larga» en contraseña |
| RF-46 | formulario del enlace | escribo `robles-1867` y `robles-1876` | cuenta pendiente; error en la repetición: no coinciden |
| RF-46 | formulario del enlace | escribo `robles` y `roble` | un solo error, «corta», en contraseña |
| RF-46 | formulario del enlace | dejo los dos campos vacíos | un solo error, que falta, en contraseña |
| RF-5 | Eva, pendiente, con un enlace enviado hace 59 minutos | lo abre y elige contraseña | la cuenta queda completa |
| RF-5 | Eva, pendiente, con un enlace enviado hace 61 minutos | lo abre | cuenta pendiente; se informa de que el enlace no sirve y se ofrece pedir otro |
| RF-5 | Eva abrió el formulario a los 59 minutos | guarda la contraseña a los 61 | cuenta pendiente; la misma información |
| RF-5 | Eva, pendiente, con dos enlaces enviados | abre el primero | no sirve; el segundo, sí |
| RF-5 | Eva ya completó la cuenta con su enlace | lo abre otra vez, sin sesión | no se inicia sesión ni cambia la contraseña; se informa de que el enlace no sirve |
| RF-5 | Eva ya completó la cuenta y tiene la sesión iniciada | abre otra vez el enlace | se informa de que no sirve; sigue dentro y puede ir a «Mis árboles» |
| RF-5 | cualquier estado | abro un enlace con el código alterado | no se completa ninguna cuenta; se informa de que no sirve |
| RF-35 | Eva, pendiente, con el último envío hace 61 segundos | pide otro enlace | se envía; con él puede elegir la contraseña |
| RF-35 | Eva, pendiente, con el último envío hace 30 segundos | pide otro enlace | no se envía; la misma respuesta que en el ejemplo anterior |
| RF-35 | `nadie@example.com` sin cuenta, o `ana@example.com` completa | pido otro enlace para ese email | no se envía; la misma respuesta |
| RF-47 | el envío de correos falla | me registro con `eva@example.com` | la misma respuesta que en RF-1; se reporta el fallo sin el email |
| RF-47 | cupo de envíos agotado | pido otro enlace para Eva | la misma respuesta; se reporta el fallo sin el email |
| RF-6 | Ana, con cuenta completa | entra con su email y su contraseña | sesión iniciada como Ana; ve «Mis árboles» |
| RF-7 | Ana, con cuenta completa | entro con su email y una contraseña incorrecta | no hay sesión; mensaje genérico; el email sigue escrito y la contraseña no |
| RF-7 | `nadie@example.com` sin cuenta | intento entrar con ese email | exactamente el mismo mensaje que en el ejemplo anterior |
| RF-50 | formulario de inicio de sesión | envío el email y la contraseña vacíos | un error en cada campo; no se comprueban credenciales |
| RF-50 | formulario de inicio de sesión | envío `ana@` y una contraseña | error de formato en email |
| RF-8 | Eva, pendiente | intento entrar con su email y cualquier contraseña | no hay sesión; el mismo mensaje genérico de RF-7 |
| RF-8 | visitante sin sesión | abro el inicio de sesión | se ofrece pedir otro enlace a quien no terminó el registro |
| RF-9 | Ana con sesión | abre «Mis árboles» y una ficha | en las dos pantallas está la opción de cerrar sesión |
| RF-10 | Ana con sesión, en la lista de «Familia Robles» | cierra la sesión y vuelve atrás, sin recargar | no se ven el nombre del árbol ni sus personas |
| RF-10 | Ana con sesión en el ordenador y en el móvil | cierra la sesión en el ordenador | en el móvil sigue dentro |
| RF-51 | Ana con sesión y sin conexión | pulsa cerrar sesión | se avisa de que puede seguir abierta y se ofrece reintentar |
| RF-36 | Ana con sesión | cierra el navegador y lo abre al día siguiente | sigue dentro |
| RF-11 | visitante sin sesión | abro la URL de «Familia Robles» | veo el inicio de sesión; no se ve ni el nombre del árbol |
| RF-11 | Ana, sin sesión, ha abierto la URL de la ficha de Juan | entra con su email y su contraseña | ve la ficha de Juan, no «Mis árboles» |
| RF-11 | Ana, sin sesión, con un enlace de entrada que indica volver a `https://otra-web.example` | entra | ve «Mis árboles»; no sale de la aplicación |
| RF-48 | Ana edita a Juan, ha escrito «Joan» y ha cerrado la sesión en otra pestaña | guarda | no se guarda; se avisa y «Joan» sigue escrito |
| RF-48 | el caso anterior | inicia sesión en otra pestaña y vuelve a guardar | se guarda «Joan» |
| RF-37 | visitante sin sesión | abro la página principal | veo el inicio de sesión y el acceso al registro |
| RF-37 | Ana con sesión | abre la página principal | ve «Mis árboles» |
| RF-12 | Luis, sin árboles | crea «Familia Mar» | «Familia Mar» existe, con 0 personas y Luis como Propietario |
| RF-13 | Luis, sin árboles | crea un árbol con el nombre vacío o con tres espacios | no se crea; error en nombre |
| RF-13 | Luis, sin árboles | crea un árbol con un nombre de 100 caracteres | se crea |
| RF-13 | Luis, sin árboles | crea un árbol con un nombre de 101 caracteres | no se crea; error en nombre; lo escrito se conserva |
| RF-13 | Ana, Propietaria de «Familia Robles» | cambia el nombre a vacío | no se guarda; error en nombre; sigue siendo «Familia Robles» |
| RF-38 | Ana, Propietaria de «Familia Roblez», con Juan; Luis es Lector | Ana cambia el nombre a «Familia Robles» | Ana y Luis ven «Familia Robles»; Juan sigue y Luis sigue siendo Lector |
| RF-39 | Luis, Editor de «Familia Robles» | abre el árbol | no aparece la opción de cambiar el nombre |
| RF-39 | Luis, Editor de «Familia Robles» | llega al servidor su petición de cambiar el nombre | se rechaza; se informa de que solo puede el Propietario; sigue siendo «Familia Robles» |
| RF-14 | Ana, Propietaria de «Familia Robles» | llega al servidor su petición de crear «Otra» | se rechaza con «Ya tienes 1 árbol propio, que es el máximo por cuenta.»; sigue teniendo uno |
| RF-14 | Luis, sin árboles | llegan a la vez dos peticiones suyas para crear un árbol | se crea uno y se rechaza el otro |
| RF-15 | Luis, Lector de «Familia Robles» y sin árbol propio | crea «Familia Mar» | se crea; Luis es Propietario de «Familia Mar» y Lector de «Familia Robles» |
| RF-16 | límite configurado en 2; Ana con un árbol propio | crea «Otra» | se crea; «Familia Robles» no cambia |
| RF-16 | límite configurado en 2 y Ana con dos árboles propios | el límite vuelve a 1 | conserva los dos y no puede crear más |
| RF-17 | Luis, Propietario de «Familia Mar» y Editor de «Familia Robles» | abre «Mis árboles» | ve «Familia Mar» como Propietario y «Familia Robles» como Editor |
| RF-17 | Luis, Propietario de «Familia Mar» y Lector de «Familia Robles» y «Familia Álvarez» | abre «Mis árboles» | el orden es «Familia Mar», «Familia Álvarez», «Familia Robles» |
| RF-17 | Luis, Lector de dos árboles llamados «Familia Robles» | abre «Mis árboles» | ve los dos, primero el creado antes |
| RF-17 | Ana y Luis, cada uno con su árbol | Ana abre «Mis árboles» | ve solo «Familia Robles» |
| RF-18 | Luis, sin árboles | abre «Mis árboles» | ve que no tiene árboles y la opción de crear uno |
| RF-18 | Luis, solo Lector de «Familia Robles» | abre «Mis árboles» | ve «Familia Robles» y la opción de crear el suyo |
| RF-18 | límite 1; Ana, con árbol propio | abre «Mis árboles» | no aparece la opción de crear otro |
| RF-18 | límite 2; Ana, con un árbol propio | abre «Mis árboles» | aparece la opción de crear otro |
| RF-53 | la base de datos no responde | Ana abre «Mis árboles» | ve un error y la opción de reintentar; no se dice que no tenga árboles |
| RF-19 | Juan tiene nacimiento `1867-03` | se reinicia el servidor y Ana abre la lista | Juan sigue, con nacimiento `1867-03` |
| RF-20 | «Familia Robles» con 500 fichas y «Familia Mar» con 0 | Luis crea una ficha en «Familia Mar» | se guarda |
| RF-20 | Juan en «Familia Robles» y Pedro en «Familia Mar» | Luis abre la lista de «Familia Mar» | ve solo a Pedro |
| RF-21 | Luis es Editor de «Familia Robles» y Propietario de «Familia Mar» (Pedro) | llega al servidor la petición de añadir a Pedro como progenitor de Juan | se rechaza como ficha no disponible; Juan sigue sin progenitores; no se reporta |
| RF-52 | nombre de persona con 100 emojis simples | se guarda en la aplicación y directamente | se acepta en los dos |
| RF-52 | nombre de árbol «Familia Mar» con un tabulador delante y un espacio de no separación detrás | se guarda en la aplicación y directamente | en los dos queda «Familia Mar» |
| RF-22 | Luis, Editor de «Familia Robles» | crea la ficha de Marta, nacimiento `1867` | se guarda con esa precisión y Ana también la ve |
| RF-23 | Luis, Lector de «Familia Robles»; Juan con un progenitor | abre la lista y la ficha de Juan | ve los datos y el progenitor; no hay opciones de crear, editar, añadir ni quitar |
| RF-24 | Luis, Lector de «Familia Robles» | llega al servidor su petición de cambiar el nombre de Juan | se rechaza; Juan no cambia; se informa de que solo puede consultar |
| RF-24 | Luis, Lector de «Familia Robles» | abre por URL la edición de Juan | no ve el formulario; se informa de que solo puede consultar |
| RF-25 | Luis, Editor, tiene abierta la edición de Juan y su rol pasa a Lector | guarda un cambio | se rechaza; Juan no cambia |
| RF-42 | Luis, Lector de «Familia Robles» | llega al servidor su petición de editar una ficha que no existe, con el nombre vacío | el motivo es que solo puede consultar |
| RF-42 | Luis, sin ser miembro | llega al servidor su petición de crear en «Familia Robles» una ficha con el nombre vacío | «Este árbol no está disponible», sin errores de campos |
| RF-26 | Luis, con sesión y sin ser miembro | abre la URL de «Familia Robles» | «Este árbol no está disponible» y volver a «Mis árboles»; no se ve el nombre ni sus personas |
| RF-26 | Luis, con sesión | abre la URL de un árbol que no existe | exactamente la misma respuesta |
| RF-26 | Luis, con sesión y sin ser miembro | abre la URL de la ficha de Juan | la misma respuesta; no se ve ningún dato de Juan |
| RF-27 | Luis, sin ser miembro | llegan al servidor sus peticiones de crear una ficha en «Familia Robles» y en un árbol que no existe | la misma respuesta en las dos; nada cambia |
| RF-28 | Luis, sin ser miembro | consulta directamente las personas de «Familia Robles» | obtiene 0 filas |
| RF-28 | Luis, sin ser miembro | intenta cambiar a Juan directamente | Juan no cambia |
| RF-28 | Luis, Lector | intenta cambiar a Juan directamente | puede leerlo, pero Juan no cambia |
| RF-28 | Luis, Editor | intenta cambiar directamente el nombre del árbol | sigue siendo «Familia Robles» |
| RF-28 | sin sesión | consulta directamente árboles, miembros, personas y filiaciones | no obtiene ningún dato |
| RF-29 | Luis, sin ser miembro | intenta añadirse directamente como Editor de «Familia Robles» | se rechaza; sigue sin acceso |
| RF-29 | Luis, Lector | intenta cambiar directamente su rol a Propietario | se rechaza; sigue siendo Lector |
| RF-43 | Ana, Propietaria | intenta borrar directamente «Familia Robles», a Juan o a un miembro | nada cambia en ninguno de los tres casos |
| RF-43 | Luis, Editor de «Familia Robles» y Propietario de «Familia Mar» | intenta mover directamente a Juan a «Familia Mar» | se rechaza; Juan sigue en «Familia Robles» |
| RF-43 | Luis, Editor; Juan con un progenitor | lo quita | se quita el vínculo; las dos personas siguen |
| RF-44 | Ana, Propietaria, y Luis, Editor de «Familia Robles» | Ana consulta directamente los miembros del árbol | obtiene solo su propia fila, como Propietaria |
| RF-45 | Ana, Propietaria de «Familia Robles» y Lectora de «Familia Mar»; Luis, Lector de «Familia Robles» | el responsable borra la cuenta de Ana | desaparecen «Familia Robles», sus fichas, filiaciones y accesos; «Familia Mar» conserva sus fichas |
| RF-30 | los casos de la spec 001 para RF-9 a RF-12, RF-31, RF-34 y RF-35 | se ejecutan contra la aplicación y contra Postgres | se acepta y se rechaza lo mismo; al añadir, con el mismo motivo |
| RF-30 | Luis `1888-02-29` y Marta `1900-02-28` | se une directamente a Luis como progenitor de Marta | se rechaza por los 12 años |
| RF-30 | Luis `1855` y Marta `1867` | se une directamente a Luis como progenitor de Marta | se guarda |
| RF-40 | los casos de la spec 001 para RF-4, RF-5, RF-19 a RF-21 y RF-23 | se ejecutan contra la aplicación y contra Postgres | se acepta y se rechaza lo mismo |
| RF-40 | Ana, Propietaria | guarda directamente una ficha con nacimiento `1867-02-29` | se rechaza |
| RF-40 | «Familia Robles» con 500 fichas | Ana añade otra directamente | se rechaza; sigue habiendo 500 |
| RF-41 | Ana, con árbol propio | crea otro directamente | se rechaza |
| RF-41 | Ana, Propietaria | cambia directamente el nombre del árbol por uno de 101 caracteres | se rechaza |
| RF-31 | «Familia Robles» con 499 fichas | dos copias del servidor reciben a la vez una ficha nueva cada una | se guarda una y se rechaza la otra; hay 500 |
| RF-31 | Juan con 1 progenitor | dos copias del servidor reciben a la vez la petición de añadir progenitores distintos | se acepta una; Juan tiene 2 progenitores |
| RF-31 | Juan y Marta, sin vínculos ni fechas | llegan a la vez «Juan es progenitor de Marta» y «Marta es progenitora de Juan» | se acepta una y se rechaza la otra por ciclo |
| RF-32 | la aplicación da por válido un tercer progenitor porque otro Editor acaba de añadir el segundo | Postgres lo rechaza | se ve el mensaje de «ya tiene 2 progenitores»; no cambia nada |
| RF-33 | visitante sin sesión | abro el inicio de sesión y el registro | en los dos veo el aviso, con el texto exacto de RF-33 |
| RF-33 | Ana con sesión | abre «Mis árboles», la lista de su árbol y una ficha | en las tres ve ese aviso; no aparece la advertencia de la spec 001 |
| RF-34 | formulario de crear árbol con «Familia Mar» | Luis pulsa crear dos veces seguidas | se crea un solo árbol, se indica que está en curso y no aparece el error del límite |

## Qué queremos aprender en producción (observabilidad)
- ¿Cuántos registros acaban con la cuenta completa? Si son menos del 70 % en 4 semanas, se revisan la entrega de los correos, sus textos y la caducidad del enlace.
- ¿Cuántos abren el enlace y no eligen contraseña? Si son muchos, se revisa ese formulario.
- ¿Cuántas cuentas completas crean su árbol, y cuántas añaden después al menos una persona? Si se quedan en «Mis árboles», se revisa esa pantalla.
- ¿Cuántos inicios de sesión se rechazan por credenciales incorrectas? Si son muchos, se adelanta la recuperación de contraseña (HU-21).
- ¿Cuántos intentos de crear un segundo árbol se rechazan? Si son habituales, se revisa el límite (D8).
- ¿Cuántas veces rechaza Postgres algo que la aplicación había aceptado? Fuera de operaciones simultáneas, debería ser cero.

No se plantea retirar la funcionalidad por bajo uso: es la base del producto. Ningún dato medido incluye emails, nombres de personas o de árboles, fechas ni identificadores en los atributos.

## Errores esperados y degradación
Los rechazos por validación, credenciales o permisos son respuestas normales: se explican en pantalla y no se reportan como errores. Se mantienen los errores de la spec 001 para fichas y progenitores.

| Qué falla | Tipo | Severidad | Qué ve el usuario | Pasos del recorrido (`trail`) |
|---|---|---|---|---|
| Campos no válidos | validación esperada | no se reporta | cada motivo junto a su campo | `auth: Registrarse`, `auth: Elegir contraseña`, `auth: Iniciar sesión`, `arbol: Crear árbol` o `arbol: Renombrar árbol` |
| Credenciales incorrectas o cuenta pendiente | validación esperada | no se reporta | mensaje genérico (RF-7, RF-8) | `auth: Iniciar sesión` |
| Enlace que no sirve | esperado | no se reporta | aviso y opción de pedir otro (RF-5) | `auth: Abrir enlace` o `auth: Elegir contraseña` |
| Límite de árboles propios | validación esperada | no se reporta | el motivo, junto a la acción (RF-14) | `arbol: Crear árbol` |
| Sin sesión, sin permiso o árbol no disponible | esperado | no se reporta | RF-11, RF-24, RF-26, RF-39 o RF-48 | `arbol: Abrir árbol` o el de la operación |
| Intento de unir personas de árboles distintos | esperado | no se reporta | ficha no disponible (RF-21) | `arbol: Añadir progenitor` |
| No se puede enviar el correo, o cupo agotado | terceros | alta: bloquea los registros | «Revisa tu correo», como siempre (RF-47) | `auth: Registrarse` o `auth: Pedir enlace` |
| Demasiados intentos de iniciar sesión, según los límites del servicio de cuentas | terceros | baja | aviso de que espere, igual tenga o no cuenta ese email | `auth: Iniciar sesión` |
| El servicio de cuentas o la base de datos no responden | red | alta si es general | «No hemos podido conectar» y opción de reintentar, igual para cualquier email; se conserva lo escrito, menos las contraseñas | el de la operación |
| No se puede confirmar el cierre de sesión | red | baja | RF-51 | `auth: Cerrar sesión` |
| Postgres rechaza una regla que la aplicación había aceptado | lógica de negocio | ver debajo de la tabla | el mensaje de la regla (RF-32) | el de la operación |
| Datos guardados corruptos: un árbol sin Propietario o un vínculo entre árboles distintos | lógica de negocio (`BusinessError`) | alta | error en esa sección; no se guarda nada | el de la operación |

**Severidad cuando Postgres rechaza lo que la aplicación aceptó.** La aplicación vuelve a leer los datos y repite la comprobación. Si ahora también rechaza la operación, se debe a otra simultánea y no se reporta. Si la sigue aceptando, las dos capas no coinciden: se reporta con severidad alta. No se repite el guardado en ningún caso.

Lo que no puede romperse nunca: el aislamiento entre árboles. Ante la duda (por ejemplo, si no se puede comprobar el rol), se deniega.

## Requisitos no funcionales
- RNF-1 (seguridad): las contraseñas las guarda y comprueba Supabase Auth. La aplicación no las guarda ni las escribe en registros.
- RNF-2 (integridad): las reglas de progenitores y de las fichas se validan en la aplicación y en Postgres, con los mismos casos de prueba.
- RNF-6 (compatibilidad): funciona en Chrome, Safari y Firefox actuales.
- RNF-7 (multi-tenencia): todos los datos pertenecen a un árbol, con acceso por miembro en la base de datos y pruebas de que una familia no accede a otra.
- RNF-8 (privacidad): los árboles son privados. Que los usuarios borren su árbol y su cuenta queda pendiente (HU-19 y HU-20).
- Accesibilidad: los formularios se usan con teclado y con gestores de contraseñas, y los errores quedan asociados a su campo y se anuncian a lectores de pantalla.
- Idioma: español, también en el correo del enlace.
- Privacidad: emails, contraseñas, códigos de los enlaces, nombres y fechas no aparecen en registros ni en telemetría.

## Casos límite
- **Contraseña olvidada**: en esta versión no se puede recuperar. Quien la olvide pierde el acceso a su árbol hasta que exista HU-21. Es un riesgo que se acepta al aprobar esta spec. [Cambio 2026-12-31, issue #21] Sin efecto: lo resuelve la spec 003.
- **Abuso del registro abierto**: alguien puede pedir registros en masa, enviar correos no deseados a terceros o agotar el cupo de envíos, y con ello bloquear los registros de los demás. Solo lo frenan los límites de Supabase y el minuto entre envíos. Es un riesgo aceptado por el usuario; un captcha iría en otra spec.
- **Registro con el email de otra persona**: le llega un correo que no pidió, y nada más: solo quien abre ese correo puede elegir la contraseña. El texto dice que se puede ignorar si no se ha pedido la cuenta.
- **Abrir el enlace y no elegir contraseña**: la cuenta sigue pendiente. El mismo enlace sirve mientras no caduque; después, basta con registrarse otra vez o pedir otro.
- **Fallo a medias al guardar la contraseña**: si no llega a guardarse, la cuenta sigue pendiente a todos los efectos y pedir otro enlace permite elegirla.
- **Correo que no llega** (spam o dirección mal escrita): la cuenta queda pendiente y no da acceso. Una dirección mal escrita no se corrige: hay que registrarse con la buena.
- **Cuenta completa y olvidada**: quien se registra de nuevo ve «Revisa tu correo» y no recibe nada (RF-3). La pantalla recuerda que, si ya tiene cuenta, puede iniciar sesión.
- **Email con mayúsculas o espacios en los extremos**: `Ana@Example.com` y « ana@example.com » son la misma cuenta que `ana@example.com`.
- **Contraseña con espacios**: se respeta tal cual, sin recortarla.
- **Contraseña con tildes, eñes o emojis**: el servicio de cuentas puede medir el máximo en bytes y no admitir alguna de menos de 72 caracteres. En ese caso se muestra el error «larga», y nunca se recorta en silencio.
- **Cuenta borrada con la sesión abierta**: sus peticiones siguientes se tratan como sin sesión (RF-11, RF-48).
- **Dos cambios de nombre del árbol a la vez**: queda el último guardado, como en las fichas.
- **Árboles con el mismo nombre**: se permite. En esta versión, un usuario no puede tener dos en su lista sin datos de prueba. Mostrar algo más que el nombre y el rol para distinguirlos se decidirá con las invitaciones (HU-11).
- **Usuario con sesión que abre el registro o el inicio de sesión**: va a «Mis árboles».
- **Cambio de cuenta en otra pestaña**: cada operación se comprueba con la cuenta que tenga la sesión en ese momento (RF-25), no con la que abrió la pantalla.
- **Ficha pedida dentro de otro árbol**: si la URL combina un árbol propio con una ficha de otro, se responde que la ficha no está disponible, aunque el usuario sea miembro de los dos.
- **Enlaces guardados de la spec 001**: sus fichas ya no existen. Sin sesión, primero se pide iniciarla (RF-11); con sesión, se responde que la ficha no está disponible y se ofrece ir a «Mis árboles».
- **Reintento de crear un árbol tras un fallo de red**: si el primer intento sí se guardó, el reintento se rechaza por el límite y se ofrece ir a «Mis árboles», donde está el árbol (RF-14). Con un límite mayor que 1 podría quedar duplicado; habrá que resolverlo antes de ampliarlo.
- **Reintento de crear una ficha tras un fallo de red**: se mantiene la limitación de la spec 001.

## Dependencias
Nada de lo siguiente existe todavía:
- **Base de datos**: árboles, miembros con su rol, personas y filiaciones, con acceso por miembro (RLS), las reglas de RF-30, RF-40 y RF-41 y el borrado en cascada de RF-45. Los apoyos son `docs/modelo-dominio.md` y D8; el detalle va en el plan. El usuario aplica los cambios en la base de datos real antes de publicar.
- **Configuración de Supabase en producción**, a cargo del usuario en el panel: envío de correo desde info@kintela.es (Hostalia), correo confirmado obligatorio, contraseña de 8 caracteres como mínimo, caducidad del enlace de 1 hora, 1 minuto entre envíos, sesiones sin caducidad, texto del correo en español y URL de redirección permitidas. Sin ella, el registro no funciona en producción.
- **Contenido del correo**: el enlace tiene que servir en un dispositivo distinto del que hizo el registro (RF-4) y no gastarse al abrirlo (RF-49).
- **Cupo de correos**: hay un máximo de envíos por hora en Supabase y otro en Hostalia. El usuario tiene que comprobarlos y ajustarlos al número de registros previsto.
- **Configuración de Supabase en local**: hoy no exige confirmar el correo, admite contraseñas de 6 caracteres y permite un envío por segundo. Tiene que coincidir con la de producción. Los correos llegan a http://127.0.0.1:54324.
- **Previews de Vercel**: usan la misma base de datos y las mismas cuentas que producción, y el usuario lo asume. Las pruebas se hacen en local (`npm run dev:local`); en una preview, solo con cuentas de prueba propias. Para completar un registro en una preview, su URL tiene que estar entre las de redirección permitidas.
- **Datos de prueba**: cuentas completas con los tres roles, solo en local, para comprobar RF-22 a RF-29 y RF-42 a RF-45.
- **Documentos que hay que actualizar**: `docs/requisitos.md` (antes de aprobar, ver «Historias de usuario») y las notas de sustitución en la spec 001 según «Cambios sobre la spec 001». Al terminar, `MEMORY.md`, con el uso de las previews.
- **Efecto en HU-14**: las cuentas demo de Docker tendrán que venir ya completas.

Cuestiones técnicas que debe resolver el plan:
- Cómo enviar el enlace solo a cuentas pendientes, y saber que una lo está, sin revelar nada ni en la respuesta ni en el tiempo que tarda.
- Cómo permitir elegir contraseña a una cuenta con el correo ya confirmado que no llegó a completarse.
- Cómo se obtiene «hoy» en Postgres con la hora de Europe/Madrid, y cómo se prueba.
- Los límites por IP del servicio de cuentas: si las peticiones salen del servidor de la aplicación, todos los usuarios podrían compartir el mismo cupo.
- Si el máximo de 72 de la contraseña se mide en bytes.

## Fuera de alcance
- Entrar con Google (HU-02).
- Invitaciones, y cambio o revocación de roles (HU-11, HU-12).
- Que los usuarios borren su árbol (HU-19), su cuenta (HU-20) o fichas de personas (HU-22).
- Recuperar la contraseña (HU-21), cambiarla, y cambiar el email de la cuenta.
- Captcha y otras protecciones propias contra el abuso del registro.
- Fotos (HU-10) y parejas (HU-06).
- Docker (HU-14) y carga del Excel (HU-13).
- Conservar los datos que hoy están en memoria.
- Una base de datos separada para las previews.

## Criterios de finalización
- Todos los RF tienen test en verde.
- Los casos de las reglas de progenitores y de las fichas pasan contra la aplicación y contra Postgres (RF-30 y RF-40).
- El aislamiento se prueba con dos familias, por URL, por petición al servidor y directamente contra la base de datos, con los tres roles, sin ser miembro y sin sesión.
- Demostración manual en local: registrarse con un email, abrir el enlace y cerrarlo sin elegir contraseña, pedir otro, elegir la contraseña y entrar, crear un árbol, cambiarle el nombre, comprobar que no se puede crear otro, añadir dos personas y un progenitor, reiniciar y ver que siguen, cerrar la sesión y comprobar con otra cuenta que ese árbol no se puede abrir.
- En producción, el correo llega desde info@kintela.es y su enlace permite elegir la contraseña, también desde otro dispositivo.
- `docs/requisitos.md` recoge los cambios de HU-01 y HU-17 y las historias HU-20 a HU-22.

## Dudas abiertas
Ninguna. Decisiones tomadas por el usuario el 2026-12-29 (issue #18), además de las de «Contexto y objetivo»:
- El registro pide solo el email; la contraseña, de 8 a 72 caracteres y escrita dos veces, se elige al abrir el enlace, y al guardarla se entra (RF-1, RF-4 y RF-46).
- La misma respuesta tenga o no cuenta el email, y también si falla el envío o se agota el cupo (RF-3, RF-35 y RF-47).
- El enlace caduca en 1 hora y se puede pedir otro, como mucho uno por minuto (RF-5 y RF-35).
- Pantallas con y sin sesión, y vuelta a la pantalla pedida tras entrar (RF-6, RF-11, RF-17 y RF-37).
- La sesión dura hasta que se cierra, dentro de los límites del navegador, y cerrarla solo afecta a ese navegador (RF-10 y RF-36).
- Nombre del árbol de 1 a 100 caracteres, que solo puede cambiar el Propietario (RF-13, RF-38 y RF-39).
- Un árbol ajeno se responde igual que uno que no existe (RF-26 y RF-27).
- Todas las reglas de la spec 001 se validan también en Postgres (RF-30 y RF-40).
- Nadie borra árboles, personas ni miembros; cada miembro ve solo su propia pertenencia; y borrar una cuenta desde el panel borra su árbol (RF-43 a RF-45).
- Texto, pantallas y duración del aviso de versión en pruebas (RF-33).
- Se aceptan el riesgo de abuso del registro y que las previews compartan la base de datos con producción (casos límite y dependencias).

**Propuesto al redactar, para confirmar al aprobar la spec** (no viene de una HU ni de una decisión previa):
1. Abrir el enlace no lo gasta: solo lo gasta guardar la contraseña. Si se piden varios, solo sirve el último (RF-49, RF-5).
2. Completar una cuenta en un navegador con otra sesión iniciada cambia a la cuenta nueva (RF-4).
3. En la contraseña se muestra un solo motivo, y los campos se vacían tras un error; el email se conserva (RF-46, RF-7).
4. Un carácter es un punto de código Unicode, y se recorta cualquier espacio en blanco de los extremos, menos en las contraseñas; el email no distingue mayúsculas (RF-52 y casos límite).
5. Orden de los rechazos: sesión, árbol, rol, ficha y reglas (RF-42).
6. Si la sesión se ha cerrado al guardar, lo escrito se conserva y se ofrece entrar en otra pestaña (RF-48).
7. Sin conexión no se da la sesión por cerrada (RF-51).
8. El límite de árboles se explica con «Ya tienes 1 árbol propio, que es el máximo por cuenta.», y la opción de crear se oculta al alcanzarlo (RF-14, RF-18).
9. A igualdad de nombre, va primero el árbol creado antes; distinguirlos mejor se deja para HU-11 (RF-17).
10. Un rechazo de Postgres solo se reporta si, al repetir la comprobación, la aplicación sigue aceptando la operación (errores esperados).
11. El aviso aparece también en la pantalla de elegir contraseña, como parte del registro (RF-33).
12. Si completan la cuenta menos del 70 % de los registros en 4 semanas, se revisa el proceso (observabilidad).
