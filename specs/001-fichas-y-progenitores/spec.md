# Spec 001 — Fichas de personas y progenitores
- **Estado:** Implementada (validada por el usuario el 2026-12-29, issue #13)
- **Issue:** #13
- **Origen:** HU-04 y HU-05 (parciales, ver «Historias de usuario»), RNF-2 (solo la validación en la aplicación), RNF-6

> La spec 002 (#18) cambia parte de esta: donde dice «visitante», es un miembro del árbol (cualquiera consulta; Propietario o Editor modifican), los datos se guardan en Supabase y dejan de aplicar sus excepciones temporales. Detalle en `specs/002-cuentas-y-arboles/spec.md`, «Cambios sobre la spec 001».
> La spec 004 (#23) añade parejas y cambia RF-2, RF-6, RF-18, RF-24 y RF-31. Detalle en `specs/004-registrar-parejas/spec.md`, «Cambios sobre specs anteriores».

## Contexto y objetivo
Es la primera funcionalidad de la app. Permite crear y editar fichas de personas y unirlas con sus progenitores, que es la base sobre la que se apoyan el resto de historias (parejas, diagrama, compartir). Esta primera versión adelanta las reglas del árbol sin esperar a la base de datos ni a las cuentas de usuario.

Decisiones de partida:
- Los datos se guardan en la memoria del servidor y se pierden al reiniciarse. Más adelante los guardará Supabase, sin cambiar el comportamiento que define esta spec salvo la pérdida de datos.
- Se publica en producción sin login: cualquiera puede ver y editar todo. Por eso solo debe contener datos ficticios.
- Hay un único árbol, común para todos los visitantes.

## Usuarios / actores
Visitante anónimo: cualquier persona que abra la web. En esta versión tiene las capacidades de edición que `docs/requisitos.md` reserva a Propietario y Editor. Los roles no existen todavía.

## Historias de usuario
- HU-04 (parcial): Como Propietario o Editor, quiero crear y editar fichas de personas, para mantener el árbol al día. Se cubre el criterio de las fechas parciales. Queda fuera el criterio del Lector.
- HU-05 (parcial): Como Editor, quiero definir progenitores de una persona, para construir el árbol. Se cubren todos sus criterios en la aplicación. Queda fuera su validación en Postgres.

## Requisitos funcionales (criterios de aceptación en EARS)
Los números no indican orden: los RF añadidos después de la primera redacción siguen la numeración y se colocan en su apartado.

### Fichas
- RF-1: CUANDO el visitante guarda una ficha nueva con datos válidos, EL SISTEMA la añade al árbol y la muestra con los datos guardados (HU-04).
- RF-2: CUANDO el visitante guarda cambios válidos en una ficha existente, EL SISTEMA actualiza esa ficha y conserva sus progenitores y sus hijos (HU-04).
- RF-3: CUANDO el visitante guarda una fecha con solo año (`1867`), con año y mes (`1867-03`) o completa (`1867-03-12`), EL SISTEMA la conserva y la muestra con esa misma precisión, sin completar lo que falta (HU-04).
- RF-4: SI una fecha no tiene uno de esos tres formatos, no existe en el calendario o su año es anterior al `0001`, ENTONCES EL SISTEMA no guarda la ficha e indica qué campo falla (HU-04).
- RF-5: SI el nombre está vacío, o el nombre o los apellidos superan los 100 caracteres, ENTONCES EL SISTEMA no guarda la ficha e indica qué campo falla. Los apellidos, el nacimiento y la defunción son opcionales (HU-04). [Precisado por RF-52 de la spec 002, 2026-12-30, #18]
- RF-19: SI es seguro que la defunción es anterior al nacimiento, ENTONCES EL SISTEMA no guarda la ficha e indica el error en el campo de defunción. Es seguro cuando ninguna fecha posible de defunción es igual o posterior a alguna fecha posible de nacimiento (HU-04).
- RF-20: SI es seguro que el nacimiento o la defunción son posteriores a hoy, ENTONCES EL SISTEMA no guarda la ficha e indica qué campo falla. «Hoy» es la fecha en la zona horaria Europe/Madrid. Una fecha parcial que incluye el día de hoy se admite (HU-04).
- RF-23: EL SISTEMA quita los espacios al principio y al final de todos los campos antes de validarlos y guardarlos. Un campo con solo espacios se trata como vacío (HU-04). [Precisado por RF-52 de la spec 002, 2026-12-30, #18]
- RF-24: SI fallan varios campos a la vez, ENTONCES EL SISTEMA muestra todos los errores juntos, cada uno con el nombre de su campo y un solo motivo por campo, y mantiene todo lo escrito. En el nacimiento, el motivo es el primero de este orden: no válido, futuro, menos de 12 años de diferencia con un progenitor o un hijo (RF-35). En la defunción: no válida, futura, anterior al nacimiento; esta última comprobación solo se hace si las dos fechas son válidas (HU-04, HU-05). [Modificado el 2026-12-29, issue #13: añade el motivo de RF-35]
- RF-21: SI el árbol ya tiene 500 fichas, ENTONCES EL SISTEMA rechaza crear otra e informa del límite. Las existentes se pueden seguir editando (HU-04). [Desde la spec 002 (RF-20) el tope es por árbol, 2026-12-30, #18]
- RF-25: MIENTRAS una operación de guardar, añadir o quitar está en curso, EL SISTEMA lo indica y no admite un segundo envío del mismo formulario (HU-04, HU-05).
- RF-26: CUANDO dos visitantes guardan cambios en la misma ficha, EL SISTEMA conserva los datos de la última guardada, sin avisar del conflicto (HU-04).
- RF-27: EL SISTEMA muestra el nombre y los apellidos como texto literal, sin interpretar etiquetas ni código (HU-04).

### Lista
- RF-6: EL SISTEMA muestra la lista de personas del árbol, cada una con su nombre, sus apellidos y los años de nacimiento y defunción que se conozcan, y permite abrir su ficha con todos sus datos y sus progenitores (HU-04, HU-05).
- RF-7: MIENTRAS el árbol no tiene personas, EL SISTEMA muestra un estado vacío con la opción de crear la primera ficha (HU-04).
- RF-22: EL SISTEMA ordena la lista por apellidos y, a igualdad, por nombre, en orden alfabético español y sin distinguir mayúsculas ni tildes. Las fichas sin apellidos van al final. Si coinciden nombre y apellidos, va antes la de nacimiento más antiguo, tomando la primera fecha posible si es parcial; las que no tienen nacimiento van después de las que sí; y a igualdad, por orden de creación (HU-04).

### Progenitores
- RF-28: CUANDO el visitante va a añadir un progenitor, EL SISTEMA ofrece todas las personas del árbol menos la propia y sus progenitores actuales, con los mismos datos y orden que la lista. Los descendientes también aparecen (HU-05).
- RF-29: MIENTRAS una persona tiene 2 progenitores, EL SISTEMA no muestra la acción de añadir otro (HU-05).
- RF-30: MIENTRAS una persona tiene menos de 2 progenitores y no hay nadie que ofrecer según RF-28, EL SISTEMA indica que no hay a quién elegir (HU-05).
- RF-8: CUANDO el visitante añade como progenitor a otra persona del árbol y se cumplen las reglas, EL SISTEMA guarda el vínculo y lo muestra en la ficha del hijo (HU-05).
- RF-9: SI la persona ya tiene 2 progenitores, ENTONCES EL SISTEMA rechaza el tercero, explica el motivo y conserva los dos existentes (HU-05).
- RF-10: SI el vínculo crearía un ciclo, a cualquier distancia, ENTONCES EL SISTEMA lo rechaza, explica el motivo y no cambia nada (HU-05).
- RF-11: SI se intenta que una persona sea su propio progenitor, ENTONCES EL SISTEMA lo rechaza, explica el motivo y no cambia nada (HU-05).
- RF-12: SI esa persona ya consta como progenitor del mismo hijo, ENTONCES EL SISTEMA no duplica el vínculo e informa de que ya existe (HU-05).
- RF-31: SI un vínculo incumple varias reglas, ENTONCES EL SISTEMA informa de un solo motivo, el primero de este orden: ficha inexistente, uno mismo, vínculo repetido, ya tiene 2 progenitores, ciclo, menos de 12 años de diferencia (HU-05). [Modificado el 2026-12-29, issue #13: añade el último motivo]
- RF-13: [Sustituido por RF-34 y RF-35 el 2026-12-29, issue #13] Mostraba un aviso, sin bloquear, cuando el progenitor no había nacido antes que el hijo. El aviso desaparece.
- RF-34: SI se añade un progenitor que no puede ser al menos 12 años mayor que el hijo, ENTONCES EL SISTEMA lo rechaza, no cambia nada y muestra «No se puede añadir: {progenitor} tiene que ser al menos 12 años mayor que {hijo}.», con el nombre y los apellidos de cada uno. No puede serlo cuando el primer día posible del nacimiento del progenitor más 12 años es posterior al último día posible del nacimiento del hijo. Si falta alguno de los dos nacimientos, se permite. Si el progenitor nació un 29 de febrero y 12 años después no es bisiesto, los cumple el 1 de marzo (HU-05). [Añadido el 2026-12-29, issue #13]
- RF-35: SI al guardar una ficha existente su nuevo nacimiento incumple la regla de RF-34 con alguno de sus progenitores o de sus hijos, ENTONCES EL SISTEMA no guarda ningún cambio de la ficha y muestra en el campo de nacimiento «La fecha de nacimiento no encaja: {progenitor} tiene que ser al menos 12 años mayor que {hijo}.», con los nombres y apellidos guardados, no los que se estén escribiendo. Si hay varios vínculos afectados, el mensaje nombra solo el primero: antes los progenitores que los hijos y, dentro de cada grupo, en el orden de RF-22 (HU-04, HU-05). [Añadido el 2026-12-29, issue #13]
- RF-14: CUANDO el visitante quita un progenitor de una ficha, EL SISTEMA elimina solo ese vínculo y conserva las dos personas y el resto de vínculos. Para cambiar un progenitor se quita y se añade otro (HU-05).
- RF-32: SI el vínculo que se quita ya no existe pero la ficha del hijo sí, ENTONCES EL SISTEMA muestra la ficha actualizada, sin error (HU-05).

### Datos temporales
- RF-15: EL SISTEMA muestra de forma permanente, en todas las pantallas de esta funcionalidad, una advertencia que dice que los datos pueden desaparecer en cualquier momento, que cualquiera puede verlos y cambiarlos, y que solo se deben usar datos ficticios. [Sustituido por RF-33 de la spec 002, 2026-12-30, #18]
- RF-16: CUANDO el servidor se reinicia, EL SISTEMA empieza con un árbol vacío, sin los datos introducidos antes. [Sin efecto desde la spec 002 (RF-19), 2026-12-30, #18]
- RF-17: SI el visitante abre o guarda una ficha, o usa un progenitor, que ya no existe, ENTONCES EL SISTEMA informa de que ya no está disponible, no guarda nada y ofrece volver a la lista (HU-04, HU-05).
- RF-33: EL SISTEMA no reutiliza la identidad de una ficha para otra persona, ni tras un reinicio ni entre copias del servidor. Un formulario antiguo nunca modifica a otra persona: se aplica RF-17 (HU-04, HU-05).

### Validación
- RF-18: EL SISTEMA comprueba las reglas RF-4, RF-5, RF-9 a RF-12, RF-17, RF-19 a RF-21, RF-23, RF-34 y RF-35 en el servidor en cada operación, aunque la petición no venga de la interfaz o coincida con otra simultánea (RNF-2). [Modificado el 2026-12-29, issue #13: añade RF-34 y RF-35] [Ampliado por RF-25, RF-30, RF-31 y RF-40 de la spec 002, 2026-12-30, #18]

## Ejemplos por requisito (se convierten en tests, TDD)
Todos los nombres son ficticios. Salvo que se diga otra cosa, hoy es `2026-12-28`.

| RF | Dado | Cuando | Entonces |
|---|---|---|---|
| RF-1 | árbol sin personas | guardo nombre «Ana», apellidos «Robles Vega», nacimiento `1867` | la lista contiene 1 persona, Ana Robles Vega, nacida en `1867` |
| RF-1 | árbol con Ana | guardo «Luis», «Robles Mar», sin fecha de nacimiento | la lista contiene a Ana y a Luis; Luis no muestra fecha de nacimiento |
| RF-2 | Ana, hija de Luis, nacimiento `1867` | cambio el nombre a «Anna» | la ficha muestra «Anna», nacimiento `1867` y sigue teniendo a Luis como progenitor |
| RF-3 | ficha nueva | guardo nacimiento `1867` | se muestra solo el año 1867, sin mes ni día |
| RF-3 | ficha nueva | guardo nacimiento `1867-03` | se muestran marzo y 1867, sin día |
| RF-3 | ficha nueva | guardo nacimiento `1867-03-12` | se muestran día, mes y año |
| RF-3 | ficha con nacimiento `1867-03` | edito solo el nombre y guardo | el nacimiento sigue siendo `1867-03` |
| RF-4 | ficha nueva | guardo nacimiento `1867-13` | no se guarda; error en nacimiento |
| RF-4 | ficha nueva | guardo nacimiento `1867-02-29` | no se guarda; error en nacimiento |
| RF-4 | ficha nueva | guardo nacimiento `1868-02-29` | se guarda |
| RF-4 | ficha nueva | guardo nacimiento `0000` | no se guarda; error en nacimiento |
| RF-4 | ficha nueva | guardo nacimiento `0001` | se guarda |
| RF-4 | ficha nueva | guardo nacimiento `marzo 1867` | no se guarda; error en nacimiento y el texto sigue en el campo |
| RF-5 | ficha nueva | guardo solo el nombre «Ana» | se guarda, sin apellidos ni fechas |
| RF-5 | ficha nueva | guardo un nombre de 100 caracteres | se guarda |
| RF-5 | ficha nueva | guardo un nombre de 101 caracteres | no se guarda; error en nombre |
| RF-5 | ficha nueva | guardo «Ana» con apellidos de 101 caracteres | no se guarda; error en apellidos |
| RF-19 | nacimiento `1867` | guardo defunción `1866` | no se guarda; error en defunción |
| RF-19 | nacimiento `1867-03` | guardo defunción `1867-02` | no se guarda; error en defunción |
| RF-19 | nacimiento `1867` | guardo defunción `1867` | se guarda |
| RF-19 | nacimiento `1867-03-12` | guardo defunción `1867` | se guarda: pudo morir después de nacer |
| RF-19 | nacimiento `1867-03-12` | guardo defunción `1867-03-12` | se guarda |
| RF-20 | ficha nueva | guardo nacimiento `2027` | no se guarda; error en nacimiento |
| RF-20 | ficha nueva | guardo nacimiento `2026-12-29` | no se guarda; error en nacimiento |
| RF-20 | nacimiento `1950` | guardo defunción `2027-01` | no se guarda; error en defunción |
| RF-20 | ficha nueva | guardo nacimiento `2026`, `2026-12` o `2026-12-28` | se guarda en los tres casos |
| RF-20 | son las 23:30 UTC del `2026-12-28` (00:30 del 29 en Madrid) | guardo nacimiento `2026-12-29` | se guarda |
| RF-23 | ficha nueva | guardo « Ana » con nacimiento « 1867 » | se guarda «Ana», nacimiento `1867` |
| RF-23 | ficha nueva | guardo el nombre con solo espacios | no se guarda; error en nombre |
| RF-23 | ficha nueva | guardo «Ana» con el nacimiento con solo espacios | se guarda, sin fecha de nacimiento |
| RF-24 | ficha nueva | guardo nombre vacío, nacimiento `1867-13` y defunción `2027` | no se guarda; aparecen los tres errores, en nombre, nacimiento y defunción, y se mantiene lo escrito |
| RF-24 | Ana `1867`, hija de Luis `1840` | edito a Ana con nombre vacío y nacimiento `1845` | no se guarda; error en nombre y error de 12 años en nacimiento |
| RF-24 | Luis `1840`, progenitor de Ana `1867` | edito a Luis con nacimiento `2027` | no se guarda; en nacimiento solo aparece que es futuro |
| RF-24 | Luis `1840`, progenitor de Ana `1867` | edito a Luis con nacimiento `1900` y defunción `1880` | no se guarda; error de 12 años en nacimiento y error en defunción por ser anterior al nacimiento |
| RF-21 | árbol con 499 fichas | creo una ficha | se guarda; hay 500 |
| RF-21 | árbol con 500 fichas | creo una ficha | se rechaza con el límite; sigue habiendo 500 |
| RF-21 | árbol con 500 fichas | edito el nombre de Ana | se guarda |
| RF-25 | formulario de ficha nueva con «Ana» | pulso guardar dos veces seguidas | se crea una sola ficha y se indica que se está guardando |
| RF-26 | dos visitantes tienen abierta la ficha de Ana | uno guarda «Anna» y después el otro guarda «Anita» | la ficha queda como «Anita» |
| RF-27 | ficha nueva | guardo el nombre `<b>Ana</b>` | se ve el texto `<b>Ana</b>`, sin negrita |
| RF-6 | Ana, nacimiento `1867-03`, defunción `1940`, hija de Luis | abro la lista y luego su ficha | en la lista veo los años 1867 y 1940; en la ficha, sus datos completos y a Luis como progenitor |
| RF-7 | árbol sin personas | abro la lista | veo el estado vacío y la opción de crear una ficha |
| RF-22 | Luis Robles Mar, Ana Álvarez Gil, Eva Robles Mar y Juan sin apellidos | abro la lista | el orden es Ana, Eva, Luis, Juan |
| RF-22 | tres fichas «Ana Robles Vega», creadas en este orden: sin nacimiento, `1900` y `1867` | abro la lista | el orden es `1867`, `1900`, sin nacimiento |
| RF-22 | dos fichas «Ana Robles Vega» sin nacimiento | abro la lista | va primero la que se creó antes |
| RF-28 | Ana con Luis; Eva es hija de Ana; Juan sin vínculos | voy a añadir un progenitor a Ana | se ofrecen Eva y Juan; no Ana ni Luis |
| RF-29 | Ana con Luis y Eva | abro la ficha de Ana | no aparece la acción de añadir progenitor |
| RF-29 | Ana con Luis y Eva | quito a Luis | vuelve a aparecer la acción de añadir |
| RF-30 | árbol solo con Ana | abro la ficha de Ana | se indica que no hay a quién elegir |
| RF-30 | árbol con Ana y Luis; Luis es progenitor de Ana | abro la ficha de Ana | se indica que no hay a quién elegir |
| RF-8 | Ana sin progenitores | añado a Luis | Ana tiene 1 progenitor: Luis |
| RF-8 | Ana con Luis | añado a Eva | Ana tiene 2 progenitores: Luis y Eva |
| RF-9 | Ana con Luis y Eva | llega al servidor la petición de añadir a Juan | se rechaza; Ana sigue con Luis y Eva |
| RF-10 | Luis es progenitor de Ana | añado a Ana como progenitora de Luis | se rechaza y la interfaz explica el motivo; Luis sigue sin progenitores |
| RF-10 | Juan es progenitor de Luis y Luis de Ana | añado a Ana como progenitora de Juan | se rechaza; nada cambia |
| RF-10 | Juan es progenitor de Luis y de Eva; Luis es progenitor de Ana | añado a Eva como progenitora de Ana | se acepta: un antepasado común no es un ciclo |
| RF-11 | Ana sin progenitores | llega al servidor la petición de añadir a Ana como su propia progenitora | se rechaza; Ana sigue sin progenitores |
| RF-12 | Ana con Luis | llega al servidor la petición de añadir otra vez a Luis | Ana sigue con 1 progenitor; se informa de que ya existe |
| RF-31 | Ana con Luis y Eva | se pide añadir a Ana como su propia progenitora | el motivo es «uno mismo» |
| RF-31 | Ana con Luis y Eva | se pide añadir otra vez a Luis | el motivo es «vínculo repetido» |
| RF-31 | Ana con Luis y Eva; Juan es hijo de Ana | se pide añadir a Juan como progenitor de Ana | el motivo es «ya tiene 2 progenitores» |
| RF-31 | Ana con Luis y Eva | se pide añadir a alguien que ya no existe | el motivo es «ficha inexistente» |
| RF-31 | Luis `1840` es progenitor de Ana `1867` | se pide añadir a Ana como progenitora de Luis | el motivo es «ciclo», no los 12 años |
| RF-31 | Ana `1867` con Luis y Eva; Juan `1900` | se pide añadir a Juan como progenitor de Ana | el motivo es «ya tiene 2 progenitores» |
| RF-34 | Luis Robles Mar `1900`, Ana Robles Vega `1867` | añado a Luis como progenitor de Ana | se rechaza con «No se puede añadir: Luis Robles Mar tiene que ser al menos 12 años mayor que Ana Robles Vega.»; Ana sigue sin progenitores |
| RF-34 | Luis `1866`, Ana `1867` | añado a Luis como progenitor de Ana | se rechaza |
| RF-34 | Luis `1856`, Ana `1867` | añado a Luis como progenitor de Ana | se rechaza: como mucho hay 11 años cumplidos |
| RF-34 | Luis `1855`, Ana `1867` | añado a Luis como progenitor de Ana | se guarda: puede haber 12 años |
| RF-34 | Luis `1855-03-12`, Ana `1867-03-12` | añado a Luis como progenitor de Ana | se guarda: hay 12 años exactos |
| RF-34 | Luis `1855-03-13`, Ana `1867-03-12` | añado a Luis como progenitor de Ana | se rechaza: falta un día |
| RF-34 | Luis `1855-03`, Ana `1867-03` | añado a Luis como progenitor de Ana | se guarda |
| RF-34 | Luis `1855-04`, Ana `1867-03` | añado a Luis como progenitor de Ana | se rechaza |
| RF-34 | Luis `1888-02-29`, Ana `1900-02-28` | añado a Luis como progenitor de Ana | se rechaza: cumple 12 años el 1 de marzo |
| RF-34 | Luis `1888-02-29`, Ana `1900-03-01` | añado a Luis como progenitor de Ana | se guarda |
| RF-34 | Luis sin fecha, Ana `1867` | añado a Luis como progenitor de Ana | se guarda |
| RF-34 | Luis `1900`, Ana sin fecha | añado a Luis como progenitor de Ana | se guarda |
| RF-35 | Luis Robles Mar `1840`, progenitor de Ana Robles Vega `1867` | cambio el nombre de Luis a «Lucas» y su nacimiento a `1900` | no se guarda nada: sigue siendo Luis, `1840`; error en nacimiento: «La fecha de nacimiento no encaja: Luis Robles Mar tiene que ser al menos 12 años mayor que Ana Robles Vega.» |
| RF-35 | Luis `1840`, progenitor de Ana `1867` | cambio el nacimiento de Ana a `1851` | no se guarda; error en nacimiento; Ana sigue en `1867` |
| RF-35 | Luis `1840`, progenitor de Ana `1867` | cambio el nacimiento de Ana a `1852` | se guarda |
| RF-35 | Luis sin fecha, progenitor de Ana `1867` | pongo a Luis el nacimiento `1900` | no se guarda; error en nacimiento |
| RF-35 | Luis `1840`, progenitor de Ana `1867` | borro el nacimiento de Luis | se guarda y se conserva el vínculo |
| RF-35 | Ana `1867`, hija de Luis `1840` y progenitora de Eva `1890` | cambio el nacimiento de Ana a `1845` | no se guarda; el error nombra a Luis y a Ana |
| RF-35 | Luis `1840`, progenitor de Eva Robles Mar `1870` y de Ana Álvarez Gil `1867` | cambio el nacimiento de Luis a `1900` | no se guarda; el error nombra a Luis y a Ana, primera según RF-22 |
| RF-14 | Ana con Luis y Eva | quito a Luis | Ana tiene solo a Eva; Luis sigue en la lista |
| RF-14 | Ana con Luis y Eva | quito a Luis y añado a Juan | Ana tiene a Eva y a Juan |
| RF-32 | Ana con Luis y Eva; otro visitante ya ha quitado a Luis | quito a Luis | la ficha muestra solo a Eva, sin error |
| RF-15 | cualquier estado del árbol | abro la lista o una ficha | la advertencia es visible, con sus tres mensajes |
| RF-16 | árbol con Ana creada por un visitante | se reinicia el servidor | la lista está vacía |
| RF-17 | la ficha de Ana ya no existe | la abro desde un enlace guardado | se informa de que no está disponible y se ofrece volver a la lista |
| RF-17 | tengo abierta la ficha de Ana y el servidor se reinicia | guardo un cambio | no se guarda; se informa y se ofrece volver a la lista |
| RF-17 | tengo abierto el selector de Ana y Luis ya no existe | añado a Luis | no se guarda; se informa de que Luis ya no está disponible |
| RF-33 | tengo abierta la ficha de Ana, el servidor se reinicia y otro visitante crea a Juan | guardo mi cambio | Juan no cambia; se informa de que la ficha ya no está disponible |
| RF-18 | Ana con Luis | llegan a la vez dos peticiones para añadir a Eva y a Juan | se acepta una y se rechaza la otra; Ana tiene 2 progenitores |
| RF-18 | Luis `1840` y Ana `1867`, sin vínculo | llegan a la vez añadir a Luis como progenitor de Ana y cambiar el nacimiento de Luis a `1900` | se acepta una y se rechaza la otra por los 12 años |

## Qué queremos aprender en producción (observabilidad)
- ¿Se crean fichas y se definen progenitores, o la visita se queda en la lista?
- ¿Qué regla rechaza más operaciones (tercer progenitor, ciclo, uno mismo, menos de 12 años de diferencia, fecha no válida)? Si una destaca, se revisan el formulario y sus textos.
- ¿Con qué frecuencia rechaza la regla de los 12 años, al añadir (RF-34) y al editar (RF-35) por separado? Si es habitual, se revisan el mínimo de años y la falta de excepciones para adopciones. (Sustituye el 2026-12-29 a la pregunta sobre el aviso de RF-13, issue #13.)
- ¿Con qué frecuencia se encuentra una ficha que ya no existe (RF-17)? Si es habitual, se adelanta el paso a Supabase.

No se plantea retirar la funcionalidad por bajo uso: es la base del producto. Ningún dato medido incluye nombres, apellidos, fechas ni identificadores de personas.

## Errores esperados y degradación
Los rechazos por reglas o validación son respuestas normales: se explican en pantalla y no se reportan como errores. Como las reglas se comprueban antes de guardar, no hay ningún error de negocio (`BusinessError`) previsto en esta versión.

Mientras se cargan la lista o una ficha, se muestra un estado de carga.

| Qué falla | Tipo | Severidad | Qué ve el usuario | Pasos del recorrido (`trail`) |
|---|---|---|---|---|
| Campos no válidos o tope de fichas | validación esperada | no se reporta | todos los motivos, cada uno junto a su campo; lo escrito se conserva | `arbol: Guardar ficha` |
| Uno mismo, vínculo repetido, tercer progenitor, ciclo o menos de 12 años de diferencia al añadir (RF-34) | validación esperada | no se reporta | un solo motivo, junto a la acción | `arbol: Añadir progenitor` |
| Menos de 12 años de diferencia al editar el nacimiento (RF-35) | validación esperada | no se reporta | el motivo, junto al campo de nacimiento; lo escrito se conserva | `arbol: Guardar ficha` |
| La ficha ya no existe | esperado | no se reporta | «Esta ficha ya no está disponible» y volver a la lista | `arbol: Abrir ficha`, `arbol: Guardar ficha`, `arbol: Añadir progenitor` o `arbol: Quitar progenitor` |
| No hay conexión con el servidor al guardar la ficha o al añadir un progenitor | red | baja | mensaje de que no se pudo confirmar el guardado y opción de reintentar; lo escrito se conserva | `arbol: Guardar ficha` o `arbol: Añadir progenitor` |
| No hay conexión con el servidor al quitar un progenitor | red | baja | mensaje de que no se pudo confirmar y opción de reintentar; el progenitor sigue a la vista | `arbol: Quitar progenitor` |
| Fallo inesperado al mostrar la lista o una ficha | desconocido | media | error en esa sección, con opción de reintentar; el resto de la página sigue | `arbol: Abrir lista` o `arbol: Abrir ficha` |

## Requisitos no funcionales
- RNF-2 (integridad): las reglas de progenitores se validan en la aplicación. La segunda capa, en Postgres, queda pendiente para la spec de persistencia, con los mismos casos de prueba.
- RNF-6 (compatibilidad): funciona en Chrome, Safari y Firefox actuales.
- Accesibilidad: los formularios se usan con teclado, y los errores y avisos quedan asociados a su campo y se anuncian a lectores de pantalla.
- Idioma: español.
- Privacidad: los datos de las fichas no aparecen en registros ni en telemetría.
- RNF-7 y RNF-8 no se cumplen en esta versión (ver excepciones en «Dependencias»).

## Casos límite
- «Uno mismo» no se puede elegir en la interfaz: solo llega con una petición directa al servidor. El tercer progenitor y el vínculo repetido tampoco se ofrecen, pero pueden llegar también desde una pantalla desactualizada. El servidor los rechaza siempre.
- El ciclo sí se puede provocar desde la interfaz, porque los descendientes aparecen en el selector.
- Dos personas con el mismo nombre y apellidos: son fichas distintas, se permiten sin aviso y se distinguen por sus años, si se conocen.
- Antepasado común por dos ramas: permitido, no es un ciclo.
- Las personas que incumplen los 12 años también aparecen en el selector (RF-28 no cambia): el rechazo explica el motivo. (2026-12-29, issue #13)
- La regla de los 12 años no tiene excepciones: una adopción o un caso biológico real con menos diferencia no se puede registrar con las dos fechas. Es un riesgo asumido. (2026-12-29, issue #13)
- La regla solo compara a cada persona con sus progenitores e hijos directos: si el de en medio no tiene nacimiento, una incoherencia entre abuelo y nieto no se detecta. (2026-12-29, issue #13)
- Para corregir los nacimientos de un progenitor y de su hijo, el orden puede importar, porque cada guardado se comprueba por separado: si las fechas se retrasan, primero el hijo; si se adelantan, primero el progenitor. (2026-12-29, issue #13)
- Si al guardar falla la conexión pero el servidor sí guardó, reintentar puede crear una ficha duplicada. Es una limitación conocida: en esta versión no se pueden borrar fichas.
- El servidor puede tener varias copias en marcha, cada una con su propia memoria: una ficha recién guardada puede no verse en la siguiente carga o para otro visitante. Se acepta en esta versión y lo cubre la advertencia de RF-15. Las reglas y el tope de fichas se garantizan dentro de cada copia.

## Dependencias
- No necesita tablas, políticas RLS, variables de entorno ni otras specs.
- Excepciones que el usuario acepta al aprobar esta spec, solo mientras los datos sean temporales y ficticios:
  - Constitución 5.5 y 7: las operaciones no autentican ni autorizan.
  - Constitución 6.1: los datos no se guardan en Supabase, que es la plataforma de datos del proyecto, y la integridad no se garantiza también en la base de datos.
  - `docs/requisitos.md`, apartado 4 (aislamiento total entre familias), HU-18 y RNF-7: hay un solo árbol, visible para todos.
  - RNF-8: el árbol no es privado y no se pueden borrar los datos.
- Antes de admitir datos reales hacen falta las specs de persistencia en Supabase, cuentas (HU-01) y aislamiento (HU-18).

## Fuera de alcance
- Supabase, migraciones y validación en Postgres.
- Login, roles y permisos, incluido el criterio del Lector de HU-04.
- Varios árboles y árboles privados.
- Parejas (HU-06), invertir vínculos (HU-07), diagrama (HU-08), búsqueda (HU-09) y fotos (HU-10).
- Borrado de personas.
- Evitar duplicados al reintentar tras un fallo de red.
- Notas y posición en el diagrama.
- Distinguir progenitores biológicos y adoptivos, y saltarse la regla de los 12 años. (2026-12-29, issue #13)

## Criterios de finalización
- Todos los RF tienen test en verde. El rechazo de uno mismo, del vínculo repetido y del tercer progenitor se prueba contra el servidor.
- Demostración manual: crear cuatro fichas con fechas de distinta precisión, definir dos progenitores y ver que desaparece la acción de añadir, provocar el rechazo por ciclo, provocar el rechazo por los 12 años al añadir un progenitor y al editar un nacimiento, quitar un progenitor, reiniciar y ver que los datos se han perdido.
- La advertencia de datos temporales es visible en producción.

## Dudas abiertas
Ninguna. Decisiones tomadas el 2026-12-28 (issue #13):
- Se acepta la pérdida de datos en producción, con una advertencia amplia (RF-15).
- Se puede quitar un progenitor; cambiarlo es quitar y añadir (RF-14).
- El aviso de fechas aparece solo cuando es seguro que el progenitor no nació antes, y nombra a cada progenitor afectado (RF-13). [Sustituida el 2026-12-29]
- Datos de la ficha: obligatorios, longitudes, espacios, año mínimo, defunción, fechas futuras según la hora de Madrid y nombres repetidos (RF-4, RF-5, RF-19, RF-20, RF-23 y casos límite).
- Tope de 500 fichas, árbol inicial vacío, orden de la lista y última edición guardada (RF-21, RF-16, RF-22 y RF-26).
- Selector de progenitores, orden de los motivos de rechazo y errores de varios campos a la vez (RF-28 a RF-31 y RF-24).
- Se acepta el posible duplicado al reintentar tras un fallo de red (casos límite).
- La identidad de una ficha no se reutiliza (RF-33).

Cambio del 2026-12-29 (issue #13):
- Decidido por el usuario: el aviso de RF-13 se sustituye por un rechazo cuando el progenitor no puede ser al menos 12 años mayor que el hijo, al añadirlo y al editar un nacimiento, sin excepciones para adopciones (RF-34, RF-35 y RF-18).
- Propuesto al redactar y aprobado el 2026-12-29: el motivo va el último en RF-31 y, en el campo de nacimiento, detrás de «no válido» y «futuro» (RF-24); al editar se nombra un solo vínculo, con los nombres guardados (RF-35); los nacidos un 29 de febrero cumplen el 1 de marzo si el año no es bisiesto (RF-34); y el selector sigue ofreciendo a todos (RF-28).
