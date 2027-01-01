# Spec 004 — Registrar parejas
- **Estado:** Implementada (validada por el usuario el 2027-01-01, issue #23)
- **Issue:** #23
- **Origen:** HU-06, HU-04 y HU-05 (con cambios, ver «Historias de usuario»); RNF-2, RNF-6, RNF-7 y RNF-8 (solo árboles privados); D4 (con cambios)

## Contexto y objetivo
Hoy un árbol solo conoce personas y progenitores: no se puede decir que dos personas son o fueron pareja si no tienen hijos en común, ni desde cuándo. Esta spec permite registrar esas relaciones desde la ficha de una persona, con su tipo y, si se conocen, sus fechas de inicio y de fin. El diagrama (HU-08) y la carga del Excel Martínez (HU-13) las necesitan después. Por eso las reglas admiten fichas sin fechas y relaciones de las que se sabe poco.

Decisiones de partida, tomadas por el usuario el 2026-12-31 (issue #23):
- Hay un único vínculo de pareja, con un **tipo** (casados, separados, pareja de hecho o pareja), una **fecha de inicio** de la relación y una **fecha de fin**, las dos opcionales y con precisión parcial. No hay «estado» ni «fecha de boda».
- El tipo no limita las fechas: cualquiera admite inicio, fin, las dos o ninguna.
- El vínculo es simétrico y único: (A,B) y (B,A) son la misma pareja.
- Una persona puede tener varias parejas, también vigentes a la vez.

## Usuarios / actores
Los de la spec 002, con su rol en cada árbol:
- **Propietario** y **Editor**: ven, añaden, cambian y quitan parejas.
- **Lector**: solo las ve.
- **Quien no es miembro** o no tiene sesión: no ve ni cambia nada.

## Historias de usuario
- HU-06 (con cambios): Como Editor, quiero registrar parejas, para reflejar uniones.
- HU-04 (con cambios; solo las reglas nuevas al editar una ficha): Como Propietario o Editor, quiero crear y editar fichas de personas, para mantener el árbol al día.
- HU-05 (con cambios; solo la regla nueva al añadir un progenitor): Como Editor, quiero definir progenitores de una persona, para construir el árbol.

Cambios que esta spec necesita en `docs/requisitos.md` (cuándo se aplican, en «Dependencias»):
- **D4**: la decisión pasa a ser «Varias, también a la vez, con tipo (casados, separados, pareja de hecho, pareja) y fechas opcionales de inicio y de fin».
- **HU-06**: se añaden criterios sobre el tipo y las fechas, el rechazo entre ascendiente y descendiente y entre personas que no coincidieron en vida, las personas del mismo árbol, la confirmación al quitar y el Lector, que ve pero no modifica. Sus dos criterios actuales se mantienen.
- **HU-04**: se añade que un nacimiento o una defunción que no encajan con una pareja se rechazan y no se guarda nada.
- **HU-05**: se añade que un progenitor que convertiría a dos personas que son pareja en ascendiente y descendiente se rechaza.

## Requisitos funcionales (criterios de aceptación en EARS)
«001/RF-N» y «002/RF-N» son requisitos de las specs 001 y 002. «Es seguro» tiene el sentido de 001/RF-19: ninguna combinación de las fechas posibles evita el problema. En los mensajes, cada persona aparece con su nombre y sus apellidos guardados. Los números no indican orden.

### Ver parejas
- RF-1: CUANDO un miembro abre la ficha de una persona, EL SISTEMA muestra todas sus parejas, cada una con su nombre, sus apellidos, los años de nacimiento y defunción que se conozcan, el tipo y las fechas de inicio y de fin que consten, y permite abrir la ficha de cada una (HU-06).
- RF-2: EL SISTEMA muestra la misma pareja, con el mismo tipo y las mismas fechas, en las fichas de las dos personas (HU-06).
- RF-3: EL SISTEMA ordena las parejas de una ficha con el orden de la lista de personas (001/RF-22) (HU-06).
- RF-4: MIENTRAS una persona no tiene parejas, EL SISTEMA muestra en su ficha «No tiene parejas registradas.» (HU-06).
- RF-42: MIENTRAS se cargan las parejas de una ficha, EL SISTEMA lo indica, sin decir que no tiene (HU-06).
- RF-43: SI las parejas de una ficha no se pueden cargar, ENTONCES EL SISTEMA muestra «No se han podido cargar las parejas.» con la opción de reintentar, sin decir que no tiene ni ofrecer añadir una (HU-06).

### Añadir una pareja
- RF-5: CUANDO un Propietario o un Editor añade como pareja a otra persona del mismo árbol, con un tipo y las fechas que conozca, y se cumplen las reglas, EL SISTEMA guarda la pareja y la muestra en la ficha. El resultado es el mismo desde la ficha de cualquiera de las dos (HU-06).
- RF-6: CUANDO un Propietario o un Editor va a añadir una pareja, EL SISTEMA ofrece todas las personas del árbol menos la propia y las que ya son su pareja, con los mismos datos y orden que la lista. Las que se rechazarían por RF-13 o RF-37 también aparecen (HU-06).
- RF-7: MIENTRAS no hay nadie que ofrecer según RF-6, EL SISTEMA muestra «No hay a quién elegir como pareja.» (HU-06).
- RF-8: SI no se elige persona, falta el tipo o este no es uno de los admitidos, ENTONCES EL SISTEMA no guarda nada y muestra «Elige una persona.» o «Elige un tipo de relación.» en el campo que falla. Ningún tipo aparece elegido de antemano (HU-06).
- RF-9: EL SISTEMA admite cuatro tipos: «casados», «separados», «pareja de hecho» y «pareja». El último es el general, para cuando no se sabe más (HU-06, D4).
- RF-10: SI se intenta emparejar a una persona consigo misma, ENTONCES EL SISTEMA lo rechaza con «No se puede añadir: nadie puede ser su propia pareja.» y no cambia nada (HU-06).
- RF-11: SI las dos personas ya son pareja, en cualquier orden, ENTONCES EL SISTEMA no crea otra ni cambia el tipo o las fechas guardados, aunque se hayan enviado otros. Informa con «{persona 1} y {persona 2} ya son pareja.» y la muestra, con los datos guardados, para poder cambiarla (HU-06).
- RF-12: EL SISTEMA permite que una persona tenga varias parejas, con tipos iguales o distintos y aunque sus fechas coincidan en el tiempo, sin límite (HU-06, D4).
- RF-13: SI una de las dos personas es ascendiente de la otra, a cualquier distancia, ENTONCES EL SISTEMA rechaza la pareja con «No se puede añadir: {persona 1} y {persona 2} son ascendiente y descendiente.» y no cambia nada. Cualquier otro parentesco, también el de hermanos o primos, se admite (HU-06).
- RF-14: SI un progenitor nuevo haría que dos personas que son pareja quedaran como ascendiente y descendiente, aunque ninguna sea la de la ficha abierta, ENTONCES EL SISTEMA rechaza el progenitor con «No se puede añadir: {persona 1} y {persona 2} son pareja y quedarían como ascendiente y descendiente.» y no cambia nada. Las dos personas se nombran en el orden de 001/RF-22; si hay varias parejas afectadas, se nombra la que tenga primero a la primera persona y, a igualdad, a la segunda. Este motivo va el último en el orden de 001/RF-31 (HU-05, HU-06).
- RF-37: SI es seguro que las dos personas nunca coincidieron en vida, porque la defunción de una es anterior al nacimiento de la otra, ENTONCES EL SISTEMA rechaza la pareja con «No se puede añadir: {persona 1} y {persona 2} no coincidieron en vida.», en el campo de persona, y no cambia nada. Se comprueba siempre, haya o no fechas de la relación (HU-06).

En RF-11, RF-13 y RF-37, «persona 1» es la de la ficha abierta y «persona 2», la elegida.

### Fechas de la relación
- RF-15: CUANDO se guarda una fecha de inicio o de fin con solo año, con año y mes o completa, EL SISTEMA la conserva y la muestra con esa misma precisión. Se puede guardar cualquiera de las dos sin la otra, o ninguna, con cualquier tipo. Las dos se recortan antes de validarlas (002/RF-52), y una con solo espacios se trata como vacía (HU-06).
- RF-16: SI una de las dos fechas no tiene uno de esos formatos, no existe en el calendario o su año es anterior al `0001`, ENTONCES EL SISTEMA no guarda nada y muestra en ese campo «La fecha de {inicio o fin} no es válida. Usa AAAA, AAAA-MM o AAAA-MM-DD.». SI es seguro que es posterior a hoy, muestra «La fecha de {inicio o fin} no puede ser posterior a hoy.». «Hoy» es la fecha en Europe/Madrid (HU-06).
- RF-17: SI es seguro que el fin es anterior al inicio, ENTONCES EL SISTEMA no guarda nada y muestra en el campo de fin «La fecha de fin no puede ser anterior a la de inicio.» (HU-06).
- RF-18: SI es seguro que el inicio o el fin son anteriores al nacimiento o posteriores a la defunción de cualquiera de las dos personas, ENTONCES EL SISTEMA no guarda nada e indica en cada campo que falla «La fecha de {inicio o fin} no encaja: es anterior al nacimiento de {persona}.» o «La fecha de {inicio o fin} no encaja: es posterior a la defunción de {persona}.». Si falta una de las fechas que se comparan, esa comparación no se hace. Si un campo tiene varios de estos motivos, muestra uno: antes los nacimientos que las defunciones y, dentro de cada grupo, en el orden de 001/RF-22 (HU-06).

### Reglas al editar una ficha
- RF-19: SI al guardar una ficha su nuevo nacimiento o su nueva defunción incumplen RF-18 con alguna de sus parejas, ENTONCES EL SISTEMA no guarda ningún cambio de la ficha y muestra, en cada campo que falla, «La fecha de nacimiento no encaja: es posterior al {inicio o fin} de la relación con {pareja}.» o «La fecha de defunción no encaja: es anterior al {inicio o fin} de la relación con {pareja}.». Si un campo tiene varios de estos motivos, muestra uno: el de la primera pareja según 001/RF-22 y, en ella, antes el inicio que el fin (HU-04, HU-06).
- RF-38: SI al guardar una ficha su nuevo nacimiento o su nueva defunción hacen seguro que nunca coincidió en vida con alguna de sus parejas, ENTONCES EL SISTEMA no guarda ningún cambio de la ficha y muestra, en cada campo que falla, «La fecha de nacimiento no encaja: es posterior a la defunción de {pareja}, su pareja.» o «La fecha de defunción no encaja: es anterior al nacimiento de {pareja}, su pareja.». Si hay varias, nombra la primera según 001/RF-22 (HU-04, HU-06).
- RF-45: SI al guardar una ficha fallan varios campos, ENTONCES EL SISTEMA los muestra todos a la vez, con un solo motivo en cada uno, como en 001/RF-24. A los motivos de ese requisito se añaden al final, en nacimiento y en defunción, primero el de RF-38 y después el de RF-19. Cada uno solo se comprueba si la fecha de su campo es válida y no futura (HU-04, HU-06).

### Cambiar y quitar
- RF-20: CUANDO un Propietario o un Editor cambia el tipo o las fechas de una pareja por otros válidos, EL SISTEMA los guarda y conserva las dos personas. Se puede pasar de cualquier tipo a cualquier otro, y poner, cambiar o borrar cada fecha. Cambiar el tipo no modifica las fechas. Las dos personas no se cambian: para eso se quita la pareja y se añade otra (HU-06).
- RF-40: CUANDO un Propietario o un Editor pide quitar una pareja, EL SISTEMA pide confirmación con «¿Quitar a {pareja} como pareja de {persona de la ficha}? Se borrarán también el tipo y las fechas de la relación.». Si cancela, no cambia nada (HU-06).
- RF-21: CUANDO se confirma que se quita una pareja, EL SISTEMA elimina solo ese vínculo, con su tipo y sus fechas, y conserva las dos personas, sus progenitores, sus hijos y sus demás parejas (HU-06).
- RF-22: SI la pareja que se quita ya no existe, las dos personas no vuelven a ser pareja y la ficha sí existe, ENTONCES EL SISTEMA muestra la ficha actualizada, sin error (HU-06).
- RF-23: SI la pareja que se cambia ya no existe pero la ficha sí, ENTONCES EL SISTEMA no la vuelve a crear, muestra «Esta pareja ya no existe.» y la ficha actualizada (HU-06).
- RF-39: SI un miembro cambia o quita una pareja que otro ha quitado y vuelto a crear mientras la tenía abierta, ENTONCES EL SISTEMA no toca la nueva, muestra «Esta pareja ya no existe.» y enseña la actual, con sus datos (HU-06).
- RF-24: CUANDO dos miembros cambian la misma pareja, EL SISTEMA conserva el tipo y las fechas de la última guardada, sin avisar del conflicto (HU-06).

### Permisos y aislamiento
- RF-41: SI alguien sin sesión válida pide ver las parejas de una ficha, ENTONCES EL SISTEMA aplica 002/RF-11. SI envía una operación sobre parejas, aplica 002/RF-48 (HU-06).
- RF-25: MIENTRAS el usuario es Lector, EL SISTEMA le muestra las parejas sin ninguna opción de añadir, cambiar ni quitar (HU-06).
- RF-26: SI un Lector envía una operación que añade, cambia o quita una pareja, ENTONCES EL SISTEMA la rechaza con «Tu rol en este árbol solo permite consultar.» y no cambia nada (HU-06).
- RF-27: SI quien pide ver o modificar parejas no es miembro del árbol, ENTONCES EL SISTEMA responde como en 002/RF-26 y 002/RF-27, sin mostrar ni cambiar nada (HU-06, RNF-7).
- RF-28: SI se intenta emparejar a personas de árboles distintos, ENTONCES EL SISTEMA lo rechaza como ficha no disponible y no cambia nada, aunque el usuario sea miembro de los dos árboles (HU-06, RNF-7).
- RF-29: EL SISTEMA aplica las mismas reglas de acceso en la base de datos. Con una petición directa a ella, un no miembro o alguien sin sesión no lee ni cambia ninguna pareja, un Lector las lee pero no las cambia, y nadie puede mover una pareja a otro árbol ni cambiar sus personas (HU-06, RNF-7).
- RF-30: CUANDO el responsable borra una cuenta (002/RF-45), EL SISTEMA borra también las parejas de sus árboles propios. Las de árboles ajenos no cambian (RNF-8).

### Validación y formularios
- RF-31: EL SISTEMA comprueba todas las reglas de esta spec en el servidor en cada operación. Comprueba también en Postgres, con el mismo resultado que en la aplicación, el recorte de las fechas (RF-15) y las reglas de RF-8 (solo el tipo), RF-9 a RF-14, RF-16 a RF-19, RF-37 y RF-38. Al añadir una pareja o un progenitor, las dos capas dan el mismo motivo. Si solo rechaza Postgres, se aplica 002/RF-32: basta con que dé el motivo de un campo (HU-04, HU-05, HU-06, RNF-2).
- RF-32: SI varias operaciones simultáneas incumplen juntas una regla, ENTONCES EL SISTEMA rechaza las necesarias para que se cumpla, aunque lleguen a copias distintas del servidor (HU-06, RNF-2).
- RF-33: SI una petición sobre parejas tiene varios motivos de rechazo, ENTONCES EL SISTEMA aplica el orden de 002/RF-42. Dentro de las reglas de los datos (HU-06):
  - Al cambiar o quitar, lo primero es que la pareja ya no exista (RF-23 o RF-39), y es el único motivo que se muestra.
  - Al añadir, muestra solo el primero de este orden: uno mismo, pareja repetida, ascendiente y descendiente, no coincidieron en vida.
  - Si no hay ninguno de los anteriores, muestra juntos los errores de todos los campos, con un solo motivo por campo. En cada fecha, el primero de este orden: no válida, futura, fin anterior al inicio (RF-17), no encaja (RF-18). RF-17 solo se comprueba si las dos fechas son válidas y no futuras.
- RF-46: SI se envían fechas sin haber elegido persona, ENTONCES EL SISTEMA muestra juntos «Elige una persona.» y los errores de RF-8, RF-16 y RF-17. Las reglas que comparan con las fichas (RF-18 y RF-37) se comprueban cuando hay persona elegida (HU-06).
- RF-34: SI se rechaza una operación o no se puede confirmar, ENTONCES EL SISTEMA mantiene en pantalla lo elegido y lo escrito, salvo en estos casos (HU-06):
  - La pareja ya existe o ya no existe (RF-11, RF-22, RF-23, RF-39): se muestran los datos actuales.
  - La ficha abierta o el árbol no están disponibles: solo se muestra ese aviso.
  - El usuario ha pasado a Lector: se muestran el aviso de RF-26 y las parejas, sin formulario.
  - La persona elegida ya no está disponible: el campo de persona queda sin elegir y deja de ofrecerla; el tipo y las fechas se conservan.
- RF-44: SI no se puede confirmar una operación por un fallo de conexión, ENTONCES EL SISTEMA muestra, con la opción de reintentar, «No se ha podido confirmar el guardado. Comprueba tu conexión.» al añadir o cambiar, y «No se ha podido confirmar que se haya quitado. Comprueba tu conexión.» al quitar. En este último caso la pareja sigue a la vista (HU-06).
- RF-35: MIENTRAS se añade, cambia o quita una pareja, EL SISTEMA lo indica y no admite un segundo envío del mismo formulario (HU-06).
- RF-36: SI la ficha abierta ya no existe, ENTONCES EL SISTEMA no guarda nada, muestra «Esta ficha ya no está disponible.» y ofrece volver a la lista. SI la que no existe es la persona elegida, muestra «{persona} ya no está disponible.». Si faltan las dos, informa solo de la ficha abierta (HU-06).

## Cambios sobre specs anteriores
Siguen vigentes salvo en lo siguiente. Las notas en esas specs se añaden cuando se apruebe esta.

| Spec | Qué cambia |
|---|---|
| 001/RF-2 (editar una ficha) | Conserva también sus parejas |
| 001/RF-6 (contenido de la ficha) | La ficha muestra además las parejas (RF-1). La lista de personas no cambia |
| 001/RF-18 (reglas en el servidor) | Se añaden RF-14, RF-19 y RF-38 |
| 001/RF-24 (orden de motivos por campo) | Se añaden al final, en nacimiento y en defunción, los motivos de RF-38 y RF-19 (RF-45) |
| 001/RF-31 y 002/RF-30 (motivos al añadir un progenitor) | Se añade el motivo de RF-14, el último |
| 002/RF-19 (datos que se conservan) | Se aplica también a las parejas: cada una está en un único árbol y se conserva al reiniciar o publicar otra versión |
| 002/RF-21 (personas de árboles distintos) | Se aplica también al emparejar (RF-28) |
| 002/RF-23 y 002/RF-24 (Lector) | Se aplican también a las parejas (RF-25 y RF-26) |
| 002/RF-28 y 002/RF-43 (acceso directo) | Se aplican también a las parejas (RF-29). Quitar una pareja está permitido a Propietario y Editor |
| 002/RF-31 (operaciones simultáneas) | Se aplica también a las reglas de las parejas (RF-32) |
| 002/RF-40 (reglas de las fichas en Postgres) | Se añaden RF-19 y RF-38 |
| 002/RF-45 (borrar una cuenta) | Borra también las parejas de sus árboles (RF-30) |

No cambian el selector de progenitores (001/RF-28), el tope de 500 fichas ni el aviso de versión en pruebas (002/RF-33).

## Ejemplos por requisito (se convierten en tests, TDD)
Todos los datos son ficticios. Hoy es `2026-12-31`. Estado inicial, salvo que se diga otra cosa:
- «Familia Robles», de Ana (Propietaria), con cuatro personas sin fechas ni vínculos: Juan Robles Mar, Marta Gil Sanz, Eva Mar Rey y Luisa Robles Gil. Según 001/RF-22, su orden es Marta, Eva, Luisa, Juan.
- «Familia Mar», de Luis (Propietario), con dos personas sin fechas: Pedro Mar Gil y Rosa Vega Sol, que son pareja.
- Luis no es miembro de «Familia Robles», ni Ana de «Familia Mar».

Quien actúa es Ana, si no se nombra a otro. «Directamente» significa con una petición a la base de datos, sin pasar por la aplicación.

| RF | Dado | Cuando | Entonces |
|---|---|---|---|
| RF-1 | Juan y Marta, separados, inicio `1890-05`, fin `1900`; Marta nació en `1867-03` | abro la ficha de Juan | veo a Marta Gil Sanz, 1867, «separados», inicio en mayo de 1890 y fin en 1900, y puedo abrir su ficha |
| RF-2 | Juan y Marta, casados, inicio `1890` | abro la ficha de Marta | veo a Juan, «casados», inicio en 1890 |
| RF-3 | Juan es pareja de Eva y de Marta | abro la ficha de Juan | el orden es Marta, Eva |
| RF-4 | Juan sin parejas | abro su ficha | «No tiene parejas registradas.» |
| RF-42 | Juan y Marta son pareja; la carga tarda | abro la ficha de Juan | se indica que se están cargando; no aparece «No tiene parejas registradas.» |
| RF-43 | Juan y Marta son pareja; la base de datos no responde al cargar las parejas | abro la ficha de Juan | «No se han podido cargar las parejas.» y reintentar; no se ofrece añadir |
| RF-43 | el caso anterior, y la base de datos vuelve a responder | pulso reintentar | veo a Marta |
| RF-5 | Juan y Marta sin vínculo | desde la ficha de Juan añado a Marta, «casados», inicio `1890` | Juan tiene 1 pareja: Marta, casados, inicio `1890`, sin fin |
| RF-5 | Juan y Marta sin vínculo | desde la ficha de Marta añado a Juan, «casados», inicio `1890` | el mismo resultado, y se ve en las dos fichas |
| RF-5 | Juan y Marta, sin ninguna fecha en sus fichas | añado a Marta, «pareja», sin fechas | se guarda |
| RF-6 | Juan y Marta son pareja; Eva es hija de Juan | voy a añadir otra pareja a Juan | se ofrecen Eva y Luisa, en ese orden; no se ofrecen Juan ni Marta |
| RF-7 | árbol solo con Juan | abro su ficha para añadir pareja | «No hay a quién elegir como pareja.» |
| RF-8 | formulario de pareja de Juan | elijo a Marta y guardo sin tipo | no se guarda; «Elige un tipo de relación.» |
| RF-8 | formulario de pareja de Juan | guardo sin elegir nada | no se guarda; «Elige una persona.» y «Elige un tipo de relación.» |
| RF-8 | Juan y Marta sin vínculo | llega al servidor el tipo «amigos» | se rechaza; «Elige un tipo de relación.» |
| RF-9 | Juan y Marta sin vínculo | añado a Marta con cada uno de los cuatro tipos | se guarda en los cuatro casos |
| RF-10 | Juan sin parejas | llega al servidor la petición de emparejarlo consigo mismo | «No se puede añadir: nadie puede ser su propia pareja.»; Juan sigue sin parejas |
| RF-11 | Juan y Marta, casados, inicio `1890`; tengo abierta la ficha de Marta sin actualizar | añado a Juan, «separados», fin `1900` | «Marta Gil Sanz y Juan Robles Mar ya son pareja.»; se muestra casados, inicio `1890`, sin fin, para cambiarla; sigue habiendo 1 |
| RF-12 | Juan separado de Marta | añado a Eva, «casados» | Juan tiene 2 parejas: Marta, separados, y Eva, casados |
| RF-12 | Juan y Marta, casados, inicio `1890`, sin fin | añado a Eva, «casados», inicio `1895` | se guarda |
| RF-13 | Juan es progenitor de Luisa | desde la ficha de Juan añado a Luisa | «No se puede añadir: Juan Robles Mar y Luisa Robles Gil son ascendiente y descendiente.»; ninguno tiene pareja |
| RF-13 | Juan es progenitor de Marta y Marta de Luisa | desde la ficha de Luisa añado a Juan | se rechaza |
| RF-13 | Juan es progenitor de Luisa y de Eva | añado a Eva como pareja de Luisa | se guarda: son hermanas |
| RF-14 | Juan y Marta son pareja | añado a Juan como progenitor de Marta | «No se puede añadir: Marta Gil Sanz y Juan Robles Mar son pareja y quedarían como ascendiente y descendiente.»; Marta sigue sin progenitores |
| RF-14 | Juan y Luisa son pareja; Juan es progenitor de Marta; Eva es progenitora de Luisa | en la ficha de Eva añado a Marta como progenitora | se rechaza; el mensaje nombra a Luisa Robles Gil y a Juan Robles Mar, que no son ni Eva ni Marta |
| RF-14 | Juan y Marta son pareja | añado a los dos como progenitores de Luisa | se guardan los dos vínculos |
| RF-37 | Juan murió en `1850`; Marta nació en `1867` | añado a Marta, «casados», sin fechas | «No se puede añadir: Juan Robles Mar y Marta Gil Sanz no coincidieron en vida.» |
| RF-37 | Juan murió en `1867`; Marta nació en `1867-03` | añado a Marta, «pareja», sin fechas | se guarda: pudieron coincidir |
| RF-37 | Juan murió en `1867-03-12`; Marta nació en `1867-03-12` | añado a Marta, «pareja» | se guarda |
| RF-37 | Juan sin defunción; Marta nació en `1867` | añado a Marta, «pareja» | se guarda |
| RF-37 | Juan murió en `1900-03`; Marta nació en `1900-04` | añado a Marta, «pareja», inicio y fin `1900` | se rechaza por no coincidir en vida, aunque `1900` encaja por separado con cada ficha |
| RF-15 | Juan y Marta sin vínculo | añado a Marta, «casados», con inicio `1890`, `1890-05` o `1890-05-12` | se guarda y se muestra con esa precisión en los tres casos |
| RF-15 | Juan y Marta sin vínculo | añado a Marta, «pareja», sin inicio y con fin `1900` | se guarda |
| RF-15 | Juan y Marta sin vínculo | añado a Marta, «casados», inicio `1890`, fin `1900` | se guarda: el tipo no limita las fechas |
| RF-15 | Juan y Marta sin vínculo | añado a Marta, «separados», inicio « 1890 » y fin con solo espacios | se guarda con inicio `1890` y sin fin |
| RF-16 | Juan y Marta sin vínculo | añado a Marta, «casados», inicio `1890-13` | no se guarda; «La fecha de inicio no es válida. Usa AAAA, AAAA-MM o AAAA-MM-DD.»; `1890-13` sigue escrito |
| RF-16 | Juan y Marta sin vínculo | añado a Marta, «casados», fin `2027` | no se guarda; «La fecha de fin no puede ser posterior a hoy.» |
| RF-16 | Juan y Marta sin vínculo | añado a Marta, «casados», inicio `2026-12` | se guarda |
| RF-17 | Juan y Marta sin vínculo | añado a Marta, «separados», inicio `1900`, fin `1899` | no se guarda; «La fecha de fin no puede ser anterior a la de inicio.», en fin |
| RF-17 | Juan y Marta sin vínculo | añado a Marta, «separados», inicio `1900-05`, fin `1900` | se guarda: pudo acabar después de mayo |
| RF-17 | Juan y Marta sin vínculo | añado a Marta, «separados», inicio y fin `1900-05-12` | se guarda |
| RF-17 | Juan y Marta, separados, inicio `1890`, fin `1900` | cambio solo el inicio a `1901` | no se guarda; error en fin; siguen `1890` y `1900` |
| RF-18 | Marta nació en `1890` | añado a Marta, «casados», inicio `1889` | no se guarda; «La fecha de inicio no encaja: es anterior al nacimiento de Marta Gil Sanz.» |
| RF-18 | Juan murió en `1900-03` | añado a Marta, «casados», inicio `1890`, fin `1900-04` | no se guarda; «La fecha de fin no encaja: es posterior a la defunción de Juan Robles Mar.» |
| RF-18 | Juan murió en `1900-03` | añado a Marta, «casados», inicio `1901`, fin `1902` | no se guarda; un error en inicio y otro en fin, a la vez |
| RF-18 | Juan murió en `1900-03` | añado a Marta, «casados», inicio `1890`, fin `1900` | se guarda |
| RF-18 | Juan y Marta nacieron en `1890` | añado a Marta, «casados», inicio `1889` | un solo error en inicio, que nombra a Marta, primera según 001/RF-22 |
| RF-18 | Marta nació en `1890` | añado a Marta, «casados», inicio `1891` | se guarda: no hay edad mínima |
| RF-19 | Juan, nacido en `1867`, y Marta, casados, inicio `1890` | cambio el nacimiento de Juan a `1891` y su nombre a «Joan» | no se guarda nada; «La fecha de nacimiento no encaja: es posterior al inicio de la relación con Marta Gil Sanz.» |
| RF-19 | Juan sin defunción y Marta, separados, sin inicio, fin `1900` | pongo a Juan la defunción `1899` | no se guarda; «La fecha de defunción no encaja: es anterior al fin de la relación con Marta Gil Sanz.» |
| RF-19 | Juan y Marta, casados, sin fechas | cambio el nacimiento de Juan a `1891` | se guarda |
| RF-38 | Juan sin fechas y Marta, nacida en `1867`, son pareja, sin fechas | pongo a Juan la defunción `1850` | no se guarda; «La fecha de defunción no encaja: es anterior al nacimiento de Marta Gil Sanz, su pareja.» |
| RF-38 | Juan, muerto en `1900`, y Marta son pareja, sin fechas | pongo a Marta el nacimiento `1901` | no se guarda; «La fecha de nacimiento no encaja: es posterior a la defunción de Juan Robles Mar, su pareja.» |
| RF-45 | Juan es pareja de Marta, casados, inicio `1890`, y de Eva, separados, fin `1950` | pongo a Juan el nacimiento `1891` y la defunción `1940` | no se guarda; dos errores a la vez: en nacimiento, por Marta, y en defunción, por Eva |
| RF-45 | Juan y Marta, muerta en `1900`, casados, inicio `1890` | pongo a Juan el nacimiento `1901` | un solo error en nacimiento: es posterior a la defunción de Marta |
| RF-20 | Juan y Marta, pareja, sin fechas | cambio a «casados», inicio `1890` | las dos fichas muestran casados, inicio `1890` |
| RF-20 | Juan y Marta, casados, inicio `1890` | cambio solo el tipo a «separados» | se guarda, con inicio `1890` y sin fin |
| RF-20 | Juan y Marta, separados, inicio `1890`, fin `1900` | borro el fin | siguen separados, inicio `1890`, sin fin |
| RF-40 | Juan y Marta, casados | en la ficha de Juan pido quitar a Marta | «¿Quitar a Marta Gil Sanz como pareja de Juan Robles Mar? Se borrarán también el tipo y las fechas de la relación.»; todavía no cambia nada |
| RF-40 | la confirmación anterior | cancelo | siguen casados |
| RF-21 | Juan es pareja de Marta y de Eva; Juan y Marta son progenitores de Luisa | quito a Marta y confirmo | Juan tiene solo a Eva; Marta sigue en la lista y Luisa conserva sus 2 progenitores |
| RF-21 | la pareja (Juan, Marta) quitada | añado a Juan desde la ficha de Marta | se guarda como pareja nueva |
| RF-22 | otro Editor ya ha quitado la pareja (Juan, Marta) | la quito y confirmo | veo la ficha actualizada, sin error |
| RF-23 | otro Editor ya ha quitado la pareja (Juan, Marta) | cambio su tipo a «separados» | «Esta pareja ya no existe.»; sigue sin haber pareja |
| RF-39 | tengo abierta (Juan, Marta), casados; otro Editor la quita y la crea de nuevo como «pareja», inicio `1895` | guardo «separados» | «Esta pareja ya no existe.»; se muestra «pareja», inicio `1895`, sin cambios |
| RF-39 | el mismo estado | la quito y confirmo | el mismo mensaje; la pareja nueva sigue |
| RF-24 | dos Editores tienen abierta la pareja (Juan, Marta) | uno guarda «casados» y después el otro «separados» | queda «separados» |
| RF-41 | sin sesión; Juan y Marta son pareja | abro la URL de la ficha de Juan | veo el inicio de sesión y ningún dato; al entrar, veo la ficha de Juan |
| RF-41 | he elegido a Marta y «casados», y he cerrado la sesión en otra pestaña | guardo | no se guarda; se avisa, y Marta y «casados» siguen elegidos |
| RF-25 | Luis, Lector de «Familia Robles»; Juan y Marta, casados | abre la ficha de Juan | ve a Marta y «casados»; no hay opciones de añadir, cambiar ni quitar |
| RF-26 | Luis, Lector de «Familia Robles»; Juan y Marta, casados | llegan al servidor sus peticiones de añadir a Eva, cambiar a «separados» y quitar a Marta | se rechazan las tres; nada cambia |
| RF-27 | Luis, sin ser miembro | llega al servidor su petición de emparejar a Juan y a Marta | «Este árbol no está disponible.»; nada cambia |
| RF-28 | Luis, Editor de «Familia Robles» y Propietario de «Familia Mar» | llega al servidor su petición de emparejar a Juan con Pedro | se rechaza como ficha no disponible |
| RF-29 | Juan y Marta son pareja | Luis, sin ser miembro, y alguien sin sesión consultan directamente las parejas de «Familia Robles» | no obtienen ninguna |
| RF-29 | Juan y Marta son pareja | Luis, sin ser miembro, y alguien sin sesión intentan directamente añadir (Juan, Eva), cambiar y quitar (Juan, Marta) | nada cambia |
| RF-29 | Luis, Lector de «Familia Robles»; Juan y Marta, casados | intenta directamente añadir (Juan, Eva), cambiar y quitar (Juan, Marta) | puede leer la pareja, pero nada cambia |
| RF-29 | Luis, Editor de «Familia Robles»; Juan y Marta, casados | cambia directamente a Marta por Eva en esa pareja | se rechaza; la pareja no cambia |
| RF-29 | Luis, Editor de «Familia Robles» y Propietario de «Familia Mar»; Juan y Marta, casados | mueve directamente esa pareja a «Familia Mar» | se rechaza; la pareja no cambia |
| RF-29 | Luis, Editor de «Familia Robles»; Juan y Marta, casados | la cambia directamente a «separados» y después la quita | se aceptan las dos operaciones |
| RF-30 | Juan y Marta son pareja; Ana es además Editora de «Familia Mar» | el responsable borra la cuenta de Ana | desaparece la pareja (Juan, Marta); (Pedro, Rosa) se conserva |
| RF-31 | los casos de las reglas que enumera RF-31 | se ejecutan contra la aplicación y contra Postgres | se acepta y se rechaza lo mismo; al añadir, con el mismo motivo |
| RF-31 | Juan y Marta sin vínculo | Ana añade directamente (Juan, Marta) y, en otra prueba, (Marta, Juan) | se guarda en los dos casos, como una sola pareja |
| RF-31 | Juan y Marta son pareja | Ana añade directamente (Marta, Juan) | se rechaza; sigue habiendo 1 |
| RF-32 | Juan y Marta sin vínculo | llegan a la vez (Juan, Marta) y (Marta, Juan) | queda 1 pareja; la otra petición recibe la respuesta de RF-11 |
| RF-32 | Juan y Marta sin vínculo | llegan a la vez «Juan es pareja de Marta» y «Juan es progenitor de Marta» | se acepta una y se rechaza la otra |
| RF-32 | Juan, nacido en `1867`, y Marta, casados, sin fechas | llegan a la vez poner el inicio `1890` y cambiar el nacimiento de Juan a `1891` | se acepta una y se rechaza la otra |
| RF-33 | Juan y Marta son pareja | llega la petición de añadir otra vez a Marta, con inicio `1890-13` | el único motivo es que ya son pareja |
| RF-33 | Juan, muerto en `1850`, es progenitor de Marta, nacida en `1867` (la spec 001 no compara esas fechas) | llega la petición de emparejarlos | el único motivo es que son ascendiente y descendiente |
| RF-33 | Juan murió en `1850`; Marta nació en `1867` | añado a Marta sin tipo y con inicio `1890-13` | el único motivo es que no coincidieron en vida |
| RF-33 | Juan y Marta sin vínculo | añado a Marta sin tipo, con inicio `1890-13` y fin `2027` | tres errores: en tipo, en inicio y en fin |
| RF-33 | otro Editor ya ha quitado la pareja (Juan, Marta) | la cambio con inicio `1890-13` | el único motivo es que la pareja ya no existe |
| RF-33 | Marta nació en `1890` | añado a Marta, «casados», inicio `1888`, fin `1887` | en inicio, que es anterior al nacimiento de Marta; en fin, solo que es anterior al inicio |
| RF-46 | formulario de pareja de Juan | no elijo persona, y pongo «casados», inicio `1900` y fin `1899` | dos errores: en persona y en fin |
| RF-46 | Juan nació en `1890` | no elijo persona, y pongo «casados» e inicio `1889` | un solo error, en persona |
| RF-34 | Luis, Editor de «Familia Robles», tiene a Marta elegida y su rol pasa a Lector | guarda | se rechaza; ve el aviso y las parejas de Juan, sin formulario |
| RF-44 | sin conexión | añado a Marta, «casados», inicio `1890` | «No se ha podido confirmar el guardado. Comprueba tu conexión.» y reintentar; Marta, «casados» y `1890` siguen en el formulario |
| RF-44 | sin conexión; Juan y Marta, casados | quito a Marta y confirmo | «No se ha podido confirmar que se haya quitado. Comprueba tu conexión.» y reintentar; Marta sigue a la vista |
| RF-35 | formulario con Marta y «casados» | pulso guardar dos veces seguidas | se crea 1 pareja, se indica que se está guardando y no aparece el error de repetida |
| RF-36 | tengo elegida a Marta, con «casados» e inicio `1890`, y su ficha ya no existe | guardo | «Marta Gil Sanz ya no está disponible.»; la persona queda sin elegir y ya no se ofrece; «casados» y `1890` siguen |
| RF-36 | tengo abierta la ficha de Juan y ya no existe | añado a Marta | «Esta ficha ya no está disponible.» y volver a la lista |

## Qué queremos aprender en producción (observabilidad)
- **¿Se usan las parejas?** De los árboles con 2 o más personas, qué parte tiene al menos una pareja, a las 4 semanas de publicar. Si es menos del 20 %, se revisa dónde y cómo se ofrecen en la ficha. Con menos de 10 árboles así, no se saca ninguna conclusión.
- **¿Qué tipos y fechas se usan?** Cuántas parejas hay de cada tipo, y cuántas tienen inicio y cuántas fin. Si un tipo o una fecha casi no se usan, se revisa si merecen estar en el formulario principal.
- **¿Qué regla rechaza más operaciones?** Si una destaca, se revisan esa regla y su texto.
- **¿Cuántas veces rechaza Postgres algo que la aplicación había aceptado?** Fuera de operaciones simultáneas, debería ser cero.

Cómo se obtienen:
- Las dos primeras, con una consulta de solo lectura a la base de datos que ejecuta el responsable y que devuelve únicamente totales. No hace falta registrar nada por árbol ni por persona.
- Las dos últimas, con la telemetría de la aplicación, que solo lleva la operación y la regla.

La telemetría no incluye nombres, fechas, tipos de relación ni identificadores. Los totales por tipo de la consulta sí se admiten, porque no permiten saber nada de una pareja concreta. No se plantea retirar la funcionalidad por bajo uso: la necesitan el diagrama y la carga inicial.

## Errores esperados y degradación
Los rechazos por reglas, campos o permisos son respuestas normales: se explican en pantalla y no se reportan. Los textos exactos están en cada RF.

| Qué falla | Tipo | Severidad | Qué ve el usuario | Pasos del recorrido (`trail`) |
|---|---|---|---|---|
| Falta la persona o el tipo, o una fecha no es válida o no encaja | validación esperada | no se reporta | cada motivo junto a su campo; lo escrito se conserva | `arbol: Añadir pareja` o `arbol: Cambiar pareja` |
| Uno mismo, pareja repetida, ascendiente y descendiente o no coincidieron en vida | validación esperada | no se reporta | un solo motivo; si es repetida, además la pareja guardada | `arbol: Añadir pareja` o `arbol: Añadir progenitor` |
| El nacimiento o la defunción no encajan con una pareja (RF-19 y RF-38) | validación esperada | no se reporta | el motivo, junto a cada campo | `arbol: Guardar ficha` |
| La pareja o una ficha ya no existen | esperado | no se reporta | RF-22, RF-23, RF-36 o RF-39 | el de la operación |
| Sin sesión, sin permiso o árbol no disponible | esperado | no se reporta | RF-41, RF-26 o RF-27 | el de la operación |
| No hay conexión al añadir, cambiar o quitar | red | baja | RF-44 | `arbol: Añadir pareja`, `arbol: Cambiar pareja` o `arbol: Quitar pareja` |
| No se pueden cargar las parejas | red | media; alta si es general | RF-43 | `arbol: Abrir ficha` |
| Postgres rechaza una regla que la aplicación había aceptado | lógica de negocio | la de la spec 002: solo se reporta, con severidad alta, si las dos capas no coinciden | el mensaje de la regla | el de la operación |
| Datos corruptos: pareja repetida, de una persona consigo misma o entre árboles | lógica de negocio (`BusinessError`) | alta | error en esa sección; no se guarda nada | el de la operación |

## Requisitos no funcionales
- RNF-2 (integridad): las reglas que enumera RF-31 se validan en la aplicación y en Postgres, con los mismos casos de prueba.
- RNF-6 (compatibilidad): funciona en Chrome, Safari y Firefox actuales.
- RNF-7 (multi-tenencia): cada pareja pertenece a un árbol, con acceso por miembro en la base de datos y pruebas de que una familia no accede a otra.
- RNF-8 (privacidad): las parejas son tan privadas como el árbol y se borran con él.
- Accesibilidad: los formularios y la confirmación se usan con teclado, y los errores quedan asociados a su campo y se anuncian a lectores de pantalla.
- Idioma: español.
- Privacidad: los nombres, las fechas y el tipo de relación de personas concretas no aparecen en registros ni en telemetría.

## Casos límite
- **Pareja con una ficha sin datos**: se permite. Ninguna regla exige fechas ni apellidos, y las comprobaciones con fechas que faltan no se hacen.
- **Fechas parciales que solo fallan juntas**: un inicio y un fin pueden encajar por separado con cada ficha y aun así ser imposibles, porque una persona nació después de morir la otra. Lo detecta RF-37 (último ejemplo) y, al editar una ficha, RF-38.
- **Corregir fechas ya guardadas**: cada guardado se comprueba por separado, así que el orden puede importar. Si las fechas se retrasan, primero se guarda la defunción, después la pareja y por último el nacimiento; si se adelantan, primero el nacimiento, después la pareja y por último la defunción. También se pueden borrar las fechas que estorban, corregir el resto y volver a ponerlas.
- **Progenitores comunes**: tener un hijo en común no crea una pareja, y registrar o quitar una pareja no cambia los progenitores de nadie. Si dos progenitores de la misma persona no coincidieron en vida, sus vínculos con ella se mantienen, pero no se pueden registrar como pareja.
- **Tipo y fechas que no casan**: «separados» sin fin, o «casados» con fin, se admiten sin aviso. El sistema no deduce el tipo de las fechas ni al revés.
- **Viudedad**: no es un tipo. La defunción consta en la ficha, y el fin de la relación no se rellena solo.
- **Matrimonio que se separa**: al cambiar el tipo a «separados» deja de constar que estuvieron casados. No hay historial.
- **Pareja que se rompe y vuelve**: hay un solo vínculo por par de personas, así que solo se guarda un inicio y un fin.
- **Fecha de boda**: no se guarda aparte. La única fecha inicial es la del inicio de la relación.
- **Parejas del mismo sexo**: se admiten; la ficha no recoge el sexo.
- **Uno mismo y pareja repetida**: la interfaz no los ofrece. Pueden llegar con una petición directa o, la repetida, desde una pantalla desactualizada.
- **Reintento tras un fallo de red**: si el primer intento de añadir sí se guardó, el reintento responde que ya son pareja (RF-11). No se duplica.
- **Cambio de rol con el formulario abierto**: se aplica el rol del momento (002/RF-25).

## Dependencias
- **Specs 001 y 002**, ya implementadas: fichas, progenitores, cuentas, roles y aislamiento.
- **Documentos que se actualizan al aprobar esta spec y antes de redactar el plan**:
  - `docs/requisitos.md`: D4, HU-04, HU-05 y HU-06, según «Historias de usuario», y su registro de cambios.
  - `docs/modelo-dominio.md`: en la entidad `Pareja` y en el ER, `estado` y `fechaBoda` se sustituyen por tipo, inicio y fin. A la regla 4 (simétrica y única) se suman las de RF-13 y RF-14 (ascendiente y descendiente), RF-37 y RF-38 (coincidir en vida) y RF-17 a RF-19 (fechas).
  - Las notas en las specs 001 y 002, según «Cambios sobre specs anteriores».
- **Base de datos**: no hay dónde guardar parejas. Hace falta un cambio de esquema con sus restricciones y su acceso por miembro (RLS); el detalle va en el plan. El usuario lo aplica en la base de datos real antes de publicar. No afecta a los datos existentes, porque no hay parejas.
- **Identidad de una pareja**: RF-39 exige distinguir una pareja de otra posterior entre las mismas personas, y el modelo actual no lo permite. El plan decide cómo.
- **Datos de prueba**: parejas ficticias en local, con los tres roles.
- **Efecto en HU-13**: la carga pasará por estas mismas reglas. Una pareja inferida, sin más datos, se carga con el tipo «pareja» y sin fechas. Las que se rechacen tendrán que salir en su informe de dudas, para revisarlas antes de cargar.
- **Efecto en HU-07 y HU-22**: invertir un vínculo tendrá que volver a comprobar RF-14, y borrar una ficha tendrá que borrar sus parejas (D2).

## Fuera de alcance
- Importar el Excel Martínez (HU-13).
- Mostrar las parejas en el diagrama (HU-08).
- Invitar y compartir (HU-11).
- Invertir vínculos (HU-07) y borrar fichas (HU-22).
- Crear una persona nueva desde el formulario de pareja: primero se crea su ficha.
- Proponer parejas a partir de los hijos comunes.
- Fecha y lugar de la boda, notas, historial de tipos y varios periodos de una misma pareja.
- Edad mínima para tener pareja.
- Pedir confirmación al quitar un progenitor: sigue como en la spec 001.

## Criterios de finalización
- Todos los RF tienen test en verde.
- Los casos de las reglas que enumera RF-31 pasan contra la aplicación y contra Postgres.
- El acceso se prueba con dos familias, con los tres roles, sin ser miembro y sin sesión, por la aplicación y directamente contra la base de datos.
- Demostración manual en local: añadir una pareja, verla en las dos fichas, comprobar que no se vuelve a ofrecer, añadir otra de distinto tipo, cambiar el tipo y las fechas, provocar un rechazo por fechas, otro por ascendiente y otro por no coincidir en vida, cancelar y confirmar al quitar una pareja, y comprobar como Lector que solo se puede consultar.

## Dudas abiertas
Ninguna. Decisiones tomadas por el usuario el 2026-12-31 (issue #23):
- Un único vínculo de pareja con tipo, inicio y fin, en lugar de estado y fecha de boda. Las fechas son opcionales, se pueden poner y borrar, y no dependen del tipo. Un fin que es seguro anterior al inicio se rechaza (RF-9, RF-15, RF-17 y RF-20).
- Las fechas solo se rechazan si es seguro que no encajan con un nacimiento o una defunción, también al editar una ficha, y sin edad mínima (RF-18 y RF-19).
- Se rechaza la pareja de dos personas que es seguro que nunca coincidieron en vida, al emparejar y al editar una ficha (RF-37 y RF-38).
- Solo se rechazan por parentesco las parejas entre ascendiente y descendiente, al emparejar y al añadir un progenitor; en este caso, el mensaje nombra a las dos personas de la pareja (RF-13 y RF-14).
- Varias parejas vigentes a la vez, sin límite (RF-12).
- Una sola pareja por par de personas; si ya existe, no cambia nada, se avisa y se muestra para cambiarla (RF-11).
- Quitar una pareja pide confirmación con el nombre de la persona (RF-40).
- Si una pareja se quita y se vuelve a crear mientras otro la tiene abierta, para este ya no existe y no toca la nueva (RF-39).

**Propuesto al redactar, para confirmar al aprobar la spec** (no viene de la HU ni de una decisión previa):
1. Las fechas de inicio y de fin no pueden ser futuras, como las de las fichas (RF-16).
2. El tipo es obligatorio y no aparece elegido de antemano (RF-8).
3. Las parejas de una ficha siguen el orden de la lista de personas, no el de las fechas (RF-3).
4. Si dos miembros cambian la misma pareja, vale la última guardada; si ya se ha quitado, no se vuelve a crear (RF-23 y RF-24).
5. Si fallan varias cosas, primero se muestra el problema con la persona elegida y, si no lo hay, todos los errores de los campos juntos (RF-33).
6. Si la persona elegida ya no existe, se vacía solo ese campo y se conserva el resto (RF-34 y RF-36).
7. Los textos exactos de los mensajes, incluido el de la confirmación.
8. A las 4 semanas, el responsable consulta los totales en la base de datos. Si menos del 20 % de los árboles con 2 o más personas tiene parejas, se revisa cómo se ofrecen, siempre que haya al menos 10 árboles así (observabilidad).
