# Spec 003 — Recuperar la contraseña
- **Estado:** Implementada (validada por el usuario en local el 2026-12-31, issue #21; pendiente de publicar)
- **Issue:** #21
- **Origen:** HU-21; RNF-1 (contraseñas) y RNF-6

En esta spec, «002/RF-N» es el requisito RF-N de la spec 002.

## Contexto y objetivo
Hoy, quien olvida la contraseña pierde el acceso a su árbol: la spec 002 lo aceptó como riesgo hasta que existiera HU-21. Esta spec permite pedir un enlace desde el inicio de sesión, recibirlo por correo y elegir con él una contraseña nueva, sin revelar quién tiene cuenta y sin que nadie que no lea ese correo pueda cambiar nada.

## Usuarios / actores
- **Visitante**: persona sin sesión iniciada. Pide el enlace, lo abre y elige la contraseña nueva.
- **Usuario con sesión**: puede hacer lo mismo, por ejemplo si abre su enlace en un navegador donde ya hay una sesión, suya o de otra cuenta.
- **Cuenta completa** y **cuenta pendiente**: como en la spec 002. Está pendiente la que se registró y todavía no ha elegido contraseña.

Un **enlace de recuperación** es el que se envía a una cuenta completa que pide recuperar la contraseña. El **enlace de registro** es el de la spec 002.

## Historias de usuario
- HU-21 (completa): Como usuario registrado, quiero recuperar el acceso si olvido la contraseña, para no perder mi árbol.

## Requisitos funcionales (criterios de aceptación en EARS)
Los números no indican orden: los RF añadidos después de la primera redacción siguen la numeración y se colocan en su apartado.

### Pedir el enlace
- RF-1: EL SISTEMA ofrece siempre, a todos, recuperar la contraseña en el inicio de sesión, además de la opción de pedir otro enlace a quien no terminó el registro (002/RF-8) (HU-21).
- RF-2: CUANDO alguien pide recuperar la contraseña de una cuenta completa y ha pasado al menos 1 minuto desde el último envío a ese email, EL SISTEMA le envía un enlace de recuperación y muestra «Revisa tu correo». La pantalla indica que el enlace solo llega si ese email tiene cuenta y que, si no llega en unos minutos, se puede pedir otro (HU-21).
- RF-3: SI el email no tiene cuenta, o ha pasado menos de 1 minuto desde el último envío, ENTONCES EL SISTEMA no crea ninguna cuenta ni envía nada, y responde exactamente igual que en RF-2 (HU-21).
- RF-4: SI el email pertenece a una cuenta pendiente y ha pasado al menos 1 minuto desde el último envío, ENTONCES EL SISTEMA le envía el enlace de registro, con el que termina el registro según la spec 002, y responde exactamente igual que en RF-2 (HU-21).
- RF-27: MIENTRAS no se haya elegido contraseña con un enlace, EL SISTEMA mantiene la cuenta como pendiente, aunque se pidan más enlaces: todos los que reciba son de registro (HU-21). [Añadido el 2026-12-31, issue #21] Corrige un fallo de la spec 002: pedir otro enlace podía dejar la cuenta como completa sin tener contraseña.
- RF-5: SI el email está vacío o no tiene un formato válido, ENTONCES EL SISTEMA no envía nada, indica el motivo en el campo y conserva lo escrito (HU-21).
- RF-6: SI, con la petición ya aceptada, el correo no se puede enviar o se ha agotado el cupo de envíos, ENTONCES EL SISTEMA responde igual que en RF-2, sin revelar el fallo, y lo reporta sin incluir el email (HU-21).
- RF-20: SI el envío falla como en RF-6, ENTONCES EL SISTEMA no lo cuenta para el minuto de espera y el enlace anterior, si lo había, sigue sirviendo. Un correo que sale y después no llega sí cuenta como enviado (HU-21).
- RF-21: SI el servicio de cuentas no responde al pedir el enlace, ENTONCES EL SISTEMA no acepta la petición, muestra «No hemos podido conectar», igual para cualquier email, conserva lo escrito y ofrece reintentar. SI no responde al abrir el enlace, ENTONCES muestra ese mismo mensaje con opción de reintentar, sin decir que el enlace no sirve ni gastarlo (HU-21).
- RF-22: EL SISTEMA da la misma respuesta (mismo contenido y misma pantalla) a una cuenta completa, una pendiente, un email sin cuenta y uno con un envío hace menos de 1 minuto. La respuesta sale sin esperar a comprobar si el email tiene cuenta ni a enviar el correo, de modo que lo que tarda tampoco depende de ello (HU-21).
- RF-7: MIENTRAS no se guarde una contraseña nueva, EL SISTEMA mantiene la actual y las sesiones abiertas, aunque se haya pedido o abierto un enlace de recuperación (HU-21).

### Elegir la contraseña nueva
- RF-8: CUANDO se abre un enlace de recuperación válido, EL SISTEMA muestra el formulario para elegir la contraseña nueva, sin cambiar la actual, iniciar sesión ni gastar el enlace (HU-21).
- RF-9: CUANDO se envía una contraseña válida con un enlace de recuperación válido, EL SISTEMA la guarda, gasta el enlace, inicia la sesión en ese navegador y lleva a «Mis árboles», aunque el enlace se pidiera en otro dispositivo. Desde ese momento se entra con la nueva y la anterior deja de servir, salvo que sea la misma (RF-11). Si en ese navegador había una sesión de otra cuenta, la sustituye, como en 002/RF-4; las que esa otra cuenta tenga en otros sitios no cambian (HU-21).
- RF-10: SI la contraseña no tiene entre 8 y 72 caracteres, o las dos escritas no coinciden, ENTONCES EL SISTEMA no la cambia, no gasta el enlace, vacía los dos campos e indica un solo motivo, con las reglas de 002/RF-46 (HU-21).
- RF-11: SI la contraseña elegida es la misma que ya tenía la cuenta, ENTONCES EL SISTEMA la acepta y hace lo mismo que con una distinta: gasta el enlace, inicia la sesión y cierra las demás (RF-9 y RF-15), sin mostrar ningún error (HU-21).
- RF-12: SI el enlace de recuperación se envió hace más de 1 hora, ya se ha gastado, está alterado o hay otro más reciente para ese email, ENTONCES EL SISTEMA no cambia la contraseña ni la sesión que haya, informa de que el enlace no sirve y ofrece pedir otro. Con una sesión iniciada, ofrece además ir a «Mis árboles». Se comprueba al abrirlo y al guardar (HU-21).
- RF-13: CUANDO se pide otro enlace desde el aviso de un enlace que no sirve, o desde el «Revisa tu correo» que sigue a una petición de recuperación, EL SISTEMA aplica las reglas de este apartado de recuperación (RF-2 a RF-6), haya o no una sesión iniciada. El aviso hace lo mismo con cualquier enlace que no sirva, sea de recuperación, de registro o no se sepa: así cada cuenta recibe el que le corresponde (RF-2 y RF-4) (HU-21).
- RF-14: SI el servicio de cuentas rechaza guardar la contraseña nueva por un fallo suyo, ENTONCES EL SISTEMA mantiene la anterior y la sesión que hubiera, no inicia otra, informa del fallo y ofrece reintentar o, si el enlace ya se ha gastado, pedir otro (HU-21).
- RF-23: SI no llega respuesta al guardar la contraseña, ENTONCES EL SISTEMA no afirma que haya cambiado ni que no: avisa de que no lo ha podido confirmar y ofrece reintentar, iniciar sesión con la contraseña nueva y pedir otro enlace (HU-21).
- RF-24: SI el servicio de cuentas rechaza la operación por demasiados intentos al abrir el enlace o al guardar, ENTONCES EL SISTEMA no cambia nada, no gasta el enlace, no dice que no sirva y avisa de que hay que esperar unos minutos, con opción de reintentar (HU-21). [Cambio 2026-12-31, #21] SI el rechazo llega al guardar con el enlace ya gastado, ENTONCES EL SISTEMA mantiene la contraseña anterior, avisa de que la nueva no se ha guardado y ofrece pedir otro enlace, como en RF-14.
- RF-25: SI la contraseña se guarda pero la sesión no se puede iniciar, ENTONCES EL SISTEMA informa de que la contraseña ha cambiado y ofrece iniciar sesión con ella. Si en ese navegador hay una sesión de otra cuenta, no la cambia e indica que antes hay que cerrarla (HU-21).

### Sesiones abiertas
- RF-15: CUANDO se guarda la contraseña nueva, EL SISTEMA cierra las sesiones de esa cuenta en todos los demás navegadores y dispositivos, y mantiene la del navegador donde se cambia. El cierre puede no ser inmediato: un acceso ya concedido puede seguir leyendo y modificando los datos de esa cuenta, según su rol, hasta que caduque, 1 hora como máximo, y después no se renueva. Una vez cerrada, esa sesión se trata como no válida (002/RF-11 y 002/RF-48) (HU-21).
- RF-26: SI la contraseña se guarda pero no se pueden cerrar las otras sesiones, ENTONCES EL SISTEMA mantiene el cambio, inicia la sesión, lleva a «Mis árboles» y avisa allí de que no se han podido cerrar las de otros dispositivos y de que se puede repetir la recuperación para volver a intentarlo, con acceso a ella. El fallo se reporta sin datos personales (HU-21).

### Pantallas y correo
- RF-16: EL SISTEMA permite pedir la recuperación y abrir un enlace con o sin una sesión iniciada, sin llevar a «Mis árboles» a quien la tiene, a diferencia del registro y el inicio de sesión. Pedirla no cambia esa sesión (HU-21).
- RF-17: MIENTRAS está en curso la petición del enlace o el guardado de la contraseña, EL SISTEMA lo indica y no admite un segundo envío del mismo formulario (HU-21).
- RF-18: EL SISTEMA muestra el aviso de versión en pruebas de 002/RF-33 en todas las pantallas de la recuperación (HU-21).
- RF-19: EL SISTEMA redacta el correo de recuperación en español e indica en él para qué sirve el enlace, que caduca en 1 hora, que solo sirve el último pedido y que, si no se ha pedido, se puede ignorar porque la contraseña no cambia (HU-21).

## Cambios sobre la spec 002
La spec 002 sigue vigente. Esta spec la amplía así:

| Spec 002 | Qué cambia |
|---|---|
| RF-5 y RF-35 (último enlace y 1 minuto entre envíos) | Los dos límites se comparten entre los enlaces de registro y de recuperación de un mismo email. «Pedir otro» desde el aviso de un enlace que no sirve pasa a seguir las reglas de la recuperación, así que una cuenta completa también recibe enlace (RF-13). Desde el inicio de sesión («no terminaste el registro») y desde el «Revisa tu correo» del registro, RF-35 no cambia: a una cuenta completa no se le envía nada |
| RF-25 (sesión y rol comprobados en cada operación) | Se acepta una excepción: tras RF-15, un acceso ya concedido puede seguir leyendo y modificando hasta 1 hora. El rol se sigue comprobando en cada operación |
| RF-33 y RF-34 (aviso y envíos en curso) | Se aplican también a las pantallas de la recuperación (RF-17 y RF-18) |
| RF-36 (la sesión dura hasta que el usuario la cierra) | Cambia: una sesión dura hasta que el usuario la cierra o hasta que se guarda una contraseña con un enlace de recuperación en otro navegador o dispositivo (RF-15). RF-10 no cambia: cerrar la sesión a mano sigue afectando solo a ese navegador |
| Caso límite «Contraseña olvidada» | Queda sin efecto |
| Definición de cuenta pendiente y RF-35 [Añadido el 2026-12-31, issue #21] | No cambian: RF-27 corrige un fallo que las incumplía al pedir otro enlace |

No cambian RF-3 (registrarse con una cuenta completa no envía nada), RF-7 ni RF-8.

## Ejemplos por requisito (se convierten en tests, TDD)
Todos los datos son ficticios. `ana@example.com` tiene la cuenta completa, con la contraseña `robles-1867`; la de `eva@example.com` está pendiente; `nadie@example.com` no tiene cuenta. Salvo que se diga otra cosa, no hay envíos en el último minuto.

| RF | Dado | Cuando | Entonces |
|---|---|---|---|
| RF-1 | visitante sin sesión | abro el inicio de sesión | se ofrecen recuperar la contraseña y, aparte, pedir otro enlace de registro |
| RF-2 | Ana, sin sesión | pide recuperar la contraseña | le llega un correo con un enlace de recuperación; ve «Revisa tu correo» |
| RF-2 | Ana | la pide para « Ana@Example.com » | igual que en el ejemplo anterior |
| RF-2 | Ana, con el último envío hace 61 segundos | pide otro | se envía |
| RF-3 | `nadie@example.com` | pido recuperar su contraseña | no se envía nada ni se crea la cuenta; la misma pantalla que en RF-2 |
| RF-3 | Ana, con el último envío hace 30 segundos | pide otro | no se envía; la misma pantalla; el enlace anterior sigue sirviendo |
| RF-4 | Eva, pendiente | pide recuperar la contraseña | la misma pantalla que en RF-2; le llega el enlace de registro y con él completa la cuenta |
| RF-4 | Eva, pendiente, con el último envío hace 30 segundos | pide recuperar la contraseña | no se envía nada; la misma pantalla |
| RF-27 | Eva, pendiente, con el primer enlace enviado hace 2 minutos | pide otro | la cuenta sigue pendiente y el enlace nuevo es de registro; con él elige la contraseña y la completa |
| RF-5 | formulario de recuperar | envío `ana@` | no se envía nada; error de formato; `ana@` sigue escrito |
| RF-5 | formulario de recuperar | envío el email vacío o con solo espacios | no se envía nada; se indica que falta el email |
| RF-6 | el envío falla o el cupo está agotado | Ana pide recuperar la contraseña | la misma pantalla que en RF-2; se reporta sin el email |
| RF-20 | Ana, con un enlace de hace 5 minutos; pide otro y el envío falla | abre el enlace de hace 5 minutos | sirve |
| RF-20 | el caso anterior, 10 segundos después del fallo y con el envío ya en marcha | Ana pide otro | se envía |
| RF-21 | el servicio de cuentas no responde | pido la recuperación para Ana y para `nadie@example.com` | en los dos casos, «No hemos podido conectar» y reintentar; el email sigue escrito; no se muestra «Revisa tu correo» |
| RF-21 | Ana, con un enlace válido y el servicio sin responder | lo abre, y reintenta cuando el servicio vuelve | primero, «No hemos podido conectar»; después ve el formulario |
| RF-22 | Ana, Eva, `nadie@example.com` y Ana otra vez a los 30 segundos | pido la recuperación para cada uno | las cuatro respuestas son idénticas |
| RF-22 | la comprobación de la cuenta y el envío están retenidos a propósito en la prueba | pido la recuperación para Ana y para `nadie@example.com` | las dos respuestas llegan sin esperar a que se liberen |
| RF-7 | Ana ha pedido un enlace y no lo ha usado | entra con `robles-1867` | entra |
| RF-7 | Ana tiene sesión en el móvil | otra persona pide recuperar la contraseña de Ana | Ana sigue dentro en el móvil |
| RF-8 | Ana, con un enlace válido | un antivirus lo abre y después lo abre Ana | Ana ve el formulario y puede terminar |
| RF-8 | Ana abre el enlace y cierra la página | entra con `robles-1867` | entra: la contraseña no ha cambiado |
| RF-9 | Ana, con el formulario del enlace abierto | escribe dos veces `encina-1901` | hay sesión como Ana y ve «Mis árboles», con su árbol intacto |
| RF-9 | el caso anterior, con la sesión ya cerrada | entra con `robles-1867` y después con `encina-1901` | la primera da el mensaje genérico de 002/RF-7; con la segunda entra |
| RF-9 | Ana pidió el enlace en el ordenador | lo abre en el móvil y elige `encina-1901` | la contraseña cambia y hay sesión en el móvil |
| RF-9 | Luis tiene la sesión iniciada en ese navegador | Ana guarda ahí su contraseña nueva | la sesión pasa a ser la de Ana; Luis sigue dentro en su móvil |
| RF-10 | formulario del enlace | escribo dos veces una contraseña de 7 caracteres | error «corta»; `robles-1867` sigue sirviendo y el enlace también |
| RF-10 | formulario del enlace | escribo dos veces una contraseña de 73 caracteres | error «larga»; no cambia nada |
| RF-10 | formulario del enlace | escribo `encina-1901` y `encina-1910` | error en la repetición: no coinciden; no cambia nada |
| RF-10 | formulario del enlace | dejo los dos campos vacíos | un solo error, que falta, en contraseña; no cambia nada |
| RF-10 | formulario del enlace | escribo `encina` y `encin` | un solo error, «corta», en contraseña; los dos campos quedan vacíos |
| RF-10 | formulario del enlace | escribo dos veces una contraseña de 8 letras sin tilde, o de 72 | la contraseña cambia |
| RF-11 | formulario del enlace de Ana | escribe dos veces `robles-1867`, la que ya tenía | se acepta: hay sesión, ve «Mis árboles» y sigue entrando con `robles-1867`; el enlace queda gastado |
| RF-12 | enlace enviado hace 59 minutos | Ana lo abre y elige `encina-1901` | la contraseña cambia |
| RF-12 | enlace enviado hace 61 minutos | Ana lo abre | se informa de que no sirve y se ofrece pedir otro; `robles-1867` sigue sirviendo |
| RF-12 | Ana abrió el formulario a los 59 minutos | guarda a los 61 | la misma información; la contraseña no cambia |
| RF-12 | Ana, con dos enlaces enviados | abre el primero | no sirve; el segundo, sí |
| RF-12 | Ana ya cambió la contraseña y tiene la sesión iniciada | abre otra vez el enlace | no sirve; sigue dentro y puede ir a «Mis árboles» |
| RF-12 | cualquier estado | abro un enlace con el código alterado | no sirve; no cambia ninguna cuenta |
| RF-13 | Ana, con un enlace de recuperación caducado | pide otro desde el aviso | le llega uno nuevo, con el que puede cambiar la contraseña |
| RF-13 | Luis tiene la sesión iniciada; Ana abre ahí su enlace caducado | pide otro desde el aviso, con su email | le llega a Ana; no acaba en «Mis árboles» y la sesión de Luis no cambia |
| RF-13 | Ana ve «Revisa tu correo» tras pedir la recuperación hace 61 segundos | pide otro desde ahí | le llega otro enlace de recuperación |
| RF-13 | un enlace con el código alterado, sin saber de qué tipo era | Ana pide otro desde el aviso, y Eva también | a Ana le llega uno de recuperación y a Eva, uno de registro |
| RF-14 | el servicio de cuentas falla al guardar, sin gastar el enlace | Ana envía `encina-1901` y reintenta cuando se recupera | primero se informa del fallo y `robles-1867` sigue sirviendo; después la contraseña cambia |
| RF-14 | el servicio falla después de gastar el enlace | Ana envía `encina-1901` | se informa del fallo y se ofrece pedir otro; `robles-1867` sigue sirviendo |
| RF-23 | la contraseña se guarda, pero se corta la conexión antes de la respuesta | Ana envía `encina-1901` | se avisa de que no se ha podido confirmar; al iniciar sesión, `encina-1901` sirve |
| RF-23 | el caso anterior | Ana reintenta en vez de iniciar sesión | el enlace ya no sirve (RF-12); `encina-1901` sigue sirviendo |
| RF-24 | el servicio rechaza por demasiados intentos | Ana guarda `encina-1901`, y otra vez cuando pasa el límite | primero se le pide esperar, sin decir que el enlace no sirva; después la contraseña cambia |
| RF-25 | la contraseña se guarda y la sesión no se inicia | Ana envía `encina-1901` | se informa de que ha cambiado y se ofrece iniciar sesión; con `encina-1901` entra |
| RF-25 | el caso anterior, con la sesión de Luis en ese navegador | Ana envía `encina-1901` | Luis sigue dentro; se indica que hay que cerrar esa sesión para entrar como Ana |
| RF-15 | Ana con sesión en el ordenador | cambia la contraseña con el enlace en el móvil | en el móvil sigue dentro; en el ordenador, como máximo 1 hora después, se le pide iniciar sesión |
| RF-15 | Luis tiene sesión en otro dispositivo | Ana cambia su contraseña | Luis sigue dentro: solo se cierran las sesiones de Ana |
| RF-26 | Ana con sesión en el ordenador; el cierre de las otras sesiones falla | cambia la contraseña en el móvil | entra en el móvil y en «Mis árboles» ve el aviso y el acceso a repetir la recuperación; la contraseña nueva sirve; se reporta |
| RF-26 | el caso anterior, con el servicio ya recuperado | repite la recuperación y elige la misma contraseña | se cierran las otras sesiones y no aparece el aviso |
| RF-16 | Ana con sesión | abre la pantalla de recuperar la contraseña y la pide | ve el formulario y después «Revisa tu correo»; su sesión sigue abierta |
| RF-16 | Ana con sesión y un enlace de recuperación válido | lo abre | ve el formulario para elegir la contraseña nueva |
| RF-17 | formulario de recuperar con el email de Ana | pulsa enviar dos veces seguidas | se indica que está en curso y sale un solo correo |
| RF-17 | formulario del enlace con `encina-1901` escrita dos veces | Ana pulsa guardar dos veces seguidas | se guarda una vez, entra y no ve que el enlace no sirve |
| RF-18 | visitante sin sesión | abro la pantalla de recuperar y la de elegir la contraseña nueva | en las dos está el aviso, con el texto exacto de 002/RF-33 |
| RF-19 | Ana ha pedido recuperar la contraseña | abre el correo | está en español y contiene las cuatro indicaciones de RF-19 |

## Qué queremos aprender en producción (observabilidad)
Se mide por periodos de 4 semanas y solo se decide con 20 recuperaciones empezadas o más. Una recuperación **empezada** es un enlace de recuperación enviado a una cuenta que no tenía otro vigente; los reenvíos con uno vigente se cuentan aparte y no son un fracaso.
- ¿Cuántas recuperaciones empezadas acaban en una contraseña nueva? Si son menos del 70 %, se revisan la entrega del correo, su texto y la caducidad.
- ¿Cuántas veces se abre un enlace que ya no sirve? Si son más del 20 % de las aperturas, se revisa la caducidad de 1 hora.
- ¿Cuántas recuperaciones se empiezan por cada 100 inicios de sesión? Si son más de 10, se propone adelantar entrar con Google (HU-02).

No se plantea retirar la funcionalidad por bajo uso: es la única forma de no perder el árbol. Ningún dato medido incluye emails, contraseñas, códigos ni identificadores en los atributos.

## Errores esperados y degradación
Los rechazos por validación o por un enlace que no sirve son respuestas normales y no se reportan.

| Qué falla | Tipo | Severidad | Qué ve el usuario | Pasos del recorrido (`trail`) |
|---|---|---|---|---|
| Campos no válidos | validación esperada | no se reporta | cada motivo junto a su campo (RF-5, RF-10) | `auth: Recuperar contraseña` o `auth: Elegir contraseña nueva` |
| Enlace que no sirve | esperado | no se reporta | aviso y opción de pedir otro (RF-12) | `auth: Abrir enlace` o `auth: Elegir contraseña nueva` |
| No se puede enviar el correo, o cupo agotado | terceros | alta: impide recuperar el acceso | «Revisa tu correo», como siempre (RF-6) | `auth: Recuperar contraseña` |
| El servicio de cuentas no responde | red | alta si es general | «No hemos podido conectar» y opción de reintentar, igual para cualquier email; se conserva el email, no las contraseñas (RF-21); al guardar, RF-23 | el de la operación |
| Demasiados intentos, según los límites del servicio de cuentas | terceros | baja | aviso de que espere; el enlace no se da por malo (RF-24) | `auth: Abrir enlace` o `auth: Elegir contraseña nueva` |
| La contraseña no se guarda después de gastar el enlace | terceros | alta | aviso y opción de pedir otro (RF-14) | `auth: Elegir contraseña nueva` |
| La contraseña se guarda, pero la sesión no se inicia | terceros | alta | aviso de que ha cambiado y opción de iniciar sesión (RF-25) | `auth: Elegir contraseña nueva` |
| La contraseña se guarda, pero no se pueden cerrar las otras sesiones | terceros | alta: un intruso podría seguir dentro | entra y ve el aviso en «Mis árboles» (RF-26) | `auth: Elegir contraseña nueva` |

Lo que no puede romperse nunca: solo se cambia una contraseña con un enlace válido enviado a ese email. Ante la duda, no se cambia.

## Requisitos no funcionales
- RNF-1 (seguridad): las contraseñas las guarda y comprueba Supabase Auth. La aplicación no las guarda ni las escribe en registros.
- RNF-6 (compatibilidad): funciona en Chrome, Safari y Firefox actuales.
- Privacidad (constitución, 7): emails, contraseñas y códigos de los enlaces no aparecen en registros ni en telemetría. La aplicación no revela si un email tiene cuenta (RF-22).
- Accesibilidad: los formularios se usan con teclado y con gestores de contraseñas, y los errores quedan asociados a su campo y se anuncian a lectores de pantalla.
- Idioma: español, también en el correo.

## Casos límite
- **Recuperación pedida por otra persona**: llega un correo que no se pidió y nada más. La contraseña actual sigue sirviendo.
- **Abuso**: alguien puede enviar correos repetidos a una cuenta ajena, como mucho uno por minuto, agotar el cupo o dejar sin efecto el último enlace de otra persona pidiendo uno nuevo. Si lo repite cada minuto, puede estorbar la recuperación de esa persona mientras dure. Es un riesgo aceptado por el usuario, que amplía el de la spec 002 a las cuentas completas. No permite entrar en ninguna cuenta.
- **Peticiones directas al servicio de cuentas** (limitación conocida): su API es pública, y quien la use sin pasar por la aplicación puede averiguar si un email tiene cuenta o pedir correos. RF-22 solo se garantiza a través de la aplicación, igual que en la spec 002. Aun así, sin el enlace del correo no se puede cambiar la contraseña.
- **Intruso con la sesión abierta**: tras el cambio puede seguir leyendo y modificando hasta 1 hora (RF-15). Es un margen aceptado por el usuario.
- **Sin acceso al correo de la cuenta**: no se puede recuperar la contraseña. No hay otra vía.
- **Mismo enlace en dos pestañas**: vale el primer guardado; en la otra, el enlace ya no sirve.
- **Petición desde una pantalla que pedía iniciar sesión**: al terminar se va a «Mis árboles», no a la pantalla pedida, porque el enlace puede abrirse en otro dispositivo.
- **Cuenta borrada entre la petición y el enlace**: el enlace no sirve; pedir otro da la misma respuesta que un email sin cuenta.
- **Contraseña con espacios, tildes, eñes o emojis**: como en la spec 002: no se recorta, y si el servicio no la admite por larga se muestra «larga».
- **Acaba de acordarse de la contraseña**: puede entrar con ella; el enlace pedido sigue sirviendo hasta que caduque.
- **Cuenta que el fallo de RF-27 ya dejó como completa, sin contraseña** [Añadido el 2026-12-31, issue #21]: no se corrige sola, pero entra recuperando la contraseña: recibe el enlace de recuperación, elige una y accede. En producción el usuario comprobó que había 0 cuentas así.
- **Permisos y árboles**: cambiar la contraseña no modifica árboles, fichas ni roles.

## Dependencias
Existe ya, por la spec 002: envío de correo desde info@kintela.es, caducidad de 1 hora, 1 minuto entre envíos y pantalla para elegir contraseña. Falta:
- **Correo de recuperación**: su texto en español, en local y en producción. En producción lo configura el usuario en el panel de Supabase antes de publicar.
- **URL de redirección**: si el enlace lleva a una dirección nueva, el usuario tiene que añadirla a las permitidas.
- **Cupo de correos**: se comparte con el registro. El usuario comprueba que alcanza para los dos.
- **Duración del acceso en producción**: el margen de RF-15 supone que cada acceso caduca en 1 hora, como en local. El usuario comprueba ese valor en el panel de Supabase antes de publicar.
- **Base de datos**: es probable que haga falta una migración, porque hoy un enlace solo se da por válido si la cuenta está pendiente. Si el plan la confirma, el usuario la aplica en la base de datos real antes de publicar.
- **Documentos que hay que actualizar al terminar**: `docs/requisitos.md` (trazabilidad), `MEMORY.md` y las notas en la spec 002 según «Cambios sobre la spec 002».

Cuestiones técnicas que debe resolver el plan:
- Cómo distinguir una cuenta completa, una pendiente y un email sin cuenta sin revelarlo.
- Si un envío fallido deja intactos el enlace anterior y el minuto de espera en el servicio de cuentas (RF-20).
- Cómo distinguir el rechazo por demasiados intentos de un enlace que no sirve (RF-24).
- Si el servicio de cuentas cierra por sí solo las otras sesiones al cambiar la contraseña, también cuando es la misma, o hay que pedírselo (RF-11 y RF-15).
- Cómo aceptar una contraseña igual a la actual si el servicio de cuentas la rechaza (RF-11).

## Fuera de alcance
- Cambiar la contraseña con la sesión iniciada sin pasar por el correo.
- Cambiar el email de la cuenta.
- Entrar con Google (HU-02).
- Avisar por correo de que la contraseña ha cambiado.
- Recuperar la cuenta sin acceso a su correo.
- Captcha y otras protecciones propias contra el abuso.
- Cambiar lo que ocurre al registrarse con un email que ya tiene cuenta (002/RF-3).

## Criterios de finalización
- Todos los RF tienen test en verde.
- Los tests comprueban que la respuesta es la misma con cuenta completa, cuenta pendiente, sin cuenta y con un envío reciente, y que no espera a la comprobación ni al envío (RF-22).
- Demostración manual en local: pedir el enlace, abrirlo, cerrarlo y comprobar que la contraseña de siempre entra; abrirlo otra vez, elegir una nueva y entrar; comprobar que la anterior ya no sirve y que el enlace gastado permite pedir otro.
- En producción, el correo de recuperación llega desde info@kintela.es y su enlace permite cambiar la contraseña, también desde otro dispositivo.

## Dudas abiertas
Ninguna. Decisiones tomadas por el usuario el 2026-12-31 (issue #21):
- Al guardar la contraseña nueva se cierran las sesiones de los demás dispositivos y se mantiene la del navegador donde se cambia (RF-15; cambia 002/RF-36).
- Una cuenta pendiente que pide recuperar la contraseña recibe el enlace para terminar el registro, con la misma respuesta en pantalla (RF-4).
- Se acepta como nueva la misma contraseña que ya se tenía (RF-11).
- Si no se pueden cerrar las otras sesiones, el cambio se mantiene, se entra y se avisa en «Mis árboles» de que se puede repetir la recuperación (RF-26).
- Se acepta que un acceso ya concedido siga leyendo y modificando hasta 1 hora después del cambio (RF-15; excepción a 002/RF-25).
- Se acepta el riesgo de que un tercero estorbe la recuperación pidiendo enlaces cada minuto, y el de que se agote el cupo de correos compartido con el registro (casos límite).

**Propuesto al redactar, para confirmar al aprobar la spec** (no viene de la HU ni del issue):
1. Al guardar la contraseña nueva se entra directamente, y siempre a «Mis árboles», como al completar el registro (RF-9).
2. El enlace sigue las reglas del registro: 1 hora, no se gasta al abrirlo, solo sirve el último y como mucho un envío por minuto, contando juntos los de registro y los de recuperación (RF-2, RF-8 y RF-12).
3. Pedir el enlace no cambia nada: la contraseña anterior sirve hasta que se guarda la nueva (RF-7).
4. La recuperación se puede pedir también con una sesión iniciada (RF-16).
5. No se envía un correo que avise del cambio de contraseña (fuera de alcance).
6. Umbrales para revisar el proceso: menos del 70 % de recuperaciones terminadas, más del 20 % de aperturas de enlaces que ya no sirven o más de 10 recuperaciones por cada 100 inicios de sesión, en 4 semanas y con 20 recuperaciones como mínimo (observabilidad).
7. «Pedir otro» desde cualquier enlace que no sirve, también de registro, envía a cada cuenta el enlace que le corresponde (RF-13; cambia 002/RF-5 y 002/RF-35).
8. Un envío fallido no cuenta para el minuto de espera ni anula el enlace anterior (RF-20).
9. Al guardar en un navegador con la sesión de otra cuenta, la sustituye (RF-9).
