# Spec 005 — Importar el Excel Martínez
- **Estado:** Implementada (validada por el usuario el 2027-01-02, issue #24); carga en producción pendiente
- **Issue:** #24
- **Origen:** HU-13; RNF-2, RNF-7 y RNF-8 (solo árboles privados); D4, D8, D9 y D10

## Contexto y objetivo
El árbol de la familia Martínez existe como un Excel hecho a mano, con unas 400 personas. El usuario quiere verlo ya en la aplicación, en un árbol suyo llamado «LosMartinez», para darle el visto bueno. Copiarlo ficha a ficha sería lento y propenso a errores, pero cargarlo a ciegas también: el Excel no dice quién es hijo o pareja de quién, sino que se deduce de la posición en la hoja. Por eso la carga tiene dos pasos: primero un informe de dudas y, solo cuando el usuario lo ha revisado, la carga.

Decisiones de partida, tomadas por el usuario el 2027-01-01 (issue #24):
- Es una carga única con un script, no una función de la aplicación.
- No se carga nada hasta que el usuario revisa el informe.
- El árbol de destino lo crea él, vacío, con una cuenta suya. Antes borra su árbol de pruebas: el límite de un árbol propio por cuenta no cambia (D8).
- El repositorio es público: ni el Excel, ni el informe, ni nombres o datos reales pueden acabar en él, en los commits o en los issues.
- Se prueba antes en local. La carga en producción la ejecuta él.
- Una pareja inferida sin más datos se carga con tipo «pareja» y sin fechas.
- Quiere ver los datos reales ya: poder borrar el árbol (HU-19) o la cuenta (HU-20) desde la aplicación **no** es un requisito previo.

Las del 2027-01-02 están en «Dudas abiertas».

### Qué contiene el Excel
Son recuentos y convenciones de la hoja, sin datos de nadie:

| Parte | Contenido |
|---|---|
| Dibujo (1.ª pestaña) | 385 fichas con texto y 166 recuadros de ficha vacíos. De ellos, 2 fichas y 1 recuadro son ejemplos de la leyenda: en el árbol hay 383 y 165. Las líneas y llaves no están enganchadas a ninguna ficha |
| Personas escritas como texto | Unas 14, en celdas sueltas, fuera de las fichas y del listado. Unas solo con el nombre, otras con apellidos y alguna con la fecha de nacimiento, repartido todo en celdas contiguas |
| Leyenda | Nombre en granate: familiar directo. En negro: pareja. Llave: hijos o hermanos. Flecha roja: matrimonio. Flecha negra: posible matrimonio o pareja. Recuadro vacío: «no hay datos que consignar» |
| Índice, junto a la leyenda | Etiquetas y rangos numéricos («... AL ...»). No son personas |
| Anotaciones de pareja | «Casados el» y sus variantes, «Pareja» y «Separados», en celdas. La fecha, si la hay, está en la celda de debajo. Junto a «Pareja» y «Separados» no hay fechas |
| Listado (2.ª pestaña) | 383 filas extraídas del dibujo: nombre (383), apellidos (159), nacimiento (303), fallecimiento (41), papel (familiar directo o cónyuge), rama, generación, posición y texto original. Son las mismas 383 fichas del árbol. En unas 30 filas, el nacimiento está detrás de los apellidos y no en su columna. En otras faltan apellidos que sí están en el dibujo. **No** tiene padres ni parejas |

## Usuarios / actores
- **Responsable**: el usuario. Genera y revisa el informe, lo corrige, confirma y ejecuta la carga. En producción, solo él.
- **Propietario de «LosMartinez»**: la cuenta del responsable que recibe los datos.
- **Agentes**: ayudan en local, con el acceso a los datos reales que limita RF-37.

## Historias de usuario
- HU-13: Como desarrollador, quiero cargar una sola vez el Excel Martínez como árbol semilla con un script y revisión manual, para tener datos reales.

## Requisitos funcionales (criterios de aceptación en EARS)
«001/RF-N», «002/RF-N» y «004/RF-N» son requisitos de esas specs. «El sistema» es aquí el proceso de carga. Los números no indican orden. El informe distingue:
- **Duda**: necesita una decisión del responsable, una a una. Está **pendiente** hasta que la toma, e impide cargar.
- **Vínculo claro**: se acepta en bloque con los demás.
- **Aviso**: solo informa. No impide cargar.

### Leer el Excel
- RF-1: CUANDO el responsable pide el informe, EL SISTEMA lo genera sin cargar nada en ningún árbol y sin modificar el Excel (HU-13).
- RF-2: EL SISTEMA toma las fichas del listado y las contrasta con el dibujo. Compara el nombre, los apellidos y las fechas ya interpretados, sin tener en cuenta diferencias de espacios, mayúsculas o separadores. SI el dibujo dice lo mismo que el listado y añade detrás algún apellido más, ENTONCES toma el nombre completo del dibujo, sin duda, y lo marca en el informe. Es una duda si los nombres se contradicen o si lo añadido no se puede separar con seguridad en nombre y apellidos, como cuando el listado no trae ninguno. También lo es cada fecha distinta o que solo está en el dibujo (HU-13). [Modificado el 2027-01-02, issue #24: los apellidos que añade el dibujo dejan de ser una duda]
- RF-32: EL SISTEMA propone como persona, con una duda por cada una, las personas escritas como texto en celdas. Aceptar la duda carga la ficha, con lo que esté escrito y, si le faltan, los apellidos de RF-43; las fechas no se deducen. Sus vínculos se proponen como los de cualquier otra. Haría lo mismo con una ficha del árbol que no estuviera en el listado, pero en esta hoja no hay ninguna (HU-13). [Modificado el 2027-01-02, issue #24: las 2 fichas que no están en el listado son ejemplos de la leyenda]
- RF-41: CUANDO hay varias celdas seguidas de una sola palabra, EL SISTEMA propone una persona por celda, salvo que formen una ficha escrita en celdas, que es la que termina con la línea del nacimiento: entonces son una sola persona (HU-13). [Añadido el 2027-01-02, issue #24]
- RF-42: SI una persona tiene el nombre completo en una sola celda, ENTONCES EL SISTEMA lo separa en nombre y apellidos solo si esos apellidos coinciden con los de sus progenitores o hermanos, sin contar tildes ni mayúsculas. Si no coinciden, no lo separa por su cuenta: aplica RF-45 y, si tampoco hay un corte que proponer, lo deja todo en el nombre y el responsable lo confirma o corrige en la duda de esa persona (RF-32) (HU-13). [Añadido el 2027-01-02, issue #24; modificado el mismo día: remite a RF-45]
- RF-3: EL SISTEMA da cuenta en el informe de todo lo que encuentra: cuántas fichas, personas en texto, recuadros vacíos y anotaciones hay, y cuántas se han usado. Ningún texto se descarta en silencio: el texto o la fecha suelta que no sepa clasificar es una duda, que solo se resuelve respondiendo que se ignora; no se puede decir qué es (HU-13). [Modificado el 2027-01-02, issue #24: antes también se podía decir qué era]
- RF-33: EL SISTEMA no toma por personas ni por anotaciones la leyenda y el índice, tampoco las fichas y recuadros dibujados en la leyenda como ejemplo, y dice en el informe qué ha ignorado por ese motivo (HU-13). [Modificado el 2027-01-02, issue #24: incluye las fichas de ejemplo]
- RF-31: EL SISTEMA no carga los recuadros vacíos. SI una línea o flecha, de cualquier color, une una ficha con un recuadro vacío, ENTONCES la ignora: no es una pareja ni una duda. Solo avisa, con la posición del recuadro, si la línea lo atraviesa y sigue por el otro lado (HU-13). [Modificado el 2027-01-02, issue #24: la línea que termina en un recuadro se ignora]
- RF-4: EL SISTEMA lee las fechas en el orden día, mes y año, con cualquier separador, también si la celda es de tipo fecha o solo contiene un año. Las guarda con la precisión que de verdad tienen: completa, mes y año, o solo año. Si una celda junta nacimiento y defunción, los separa; si el nacimiento está detrás de los apellidos, lo separa de ellos [añadido el 2027-01-02, issue #24]. Un guion sin cifras equivale a no tener fecha (HU-13).
- RF-38: EL SISTEMA trata el `00` como dato desconocido: día y mes `00` es solo año, y día `00` con mes conocido es mes y año (HU-13).
- RF-5: SI una fecha no se puede interpretar con seguridad (año que no tiene cuatro cifras, día y mes sin año, día y año sin mes, fecha que no existe o texto sobrante), ENTONCES EL SISTEMA no la adivina: la trata como duda y muestra el texto original (HU-13).
- RF-34: SI el dibujo indica que alguien ha fallecido pero no cuándo, ENTONCES EL SISTEMA lo avisa y carga la ficha sin defunción (HU-13).
- RF-6: EL SISTEMA conserva el nombre y los apellidos como están escritos, recortados según 002/RF-52. Si faltan los apellidos, aplica RF-43 y, después, RF-45. El papel, la rama, la generación, la posición y el texto original solo se usan para deducir vínculos y para el informe; no se guardan en las fichas (HU-13). [Modificado el 2027-01-02, issue #24: antes no se deducían los apellidos]
- RF-43: SI una persona no tiene apellidos y sus dos progenitores están claros, ENTONCES EL SISTEMA se los deduce cuando puede hacerlo sin adivinar (HU-13). [Añadido el 2027-01-02, issue #24: sustituye a la decisión de no deducirlos]
  - Si ya están escritos al final del nombre y cuadran con los dos progenitores, los pasa al campo de apellidos.
  - Si un hermano de los mismos progenitores tiene apellidos que cuadran con los dos, le pone los mismos.
  - Si no, le pone el primer apellido del padre y el primero de la madre, siempre que los apellidos escritos de otros hijos digan quién es el padre y quién la madre.
  - En cualquier otro caso, como un solo progenitor, progenitores dudosos o hermanos que no coinciden, no deduce nada. Si el nombre lleva dentro los apellidos, aplica RF-45; si no, la ficha se carga sin apellidos.
- RF-45: SI, después de aplicar RF-42 y RF-43, una persona sigue sin apellidos y su nombre contiene, detrás de la primera palabra, alguno que ya consta como apellido en otra ficha, ENTONCES EL SISTEMA propone dónde cortar entre nombre y apellidos, y el responsable confirma o corrige cada corte, uno a uno. Corregir incluye decir que no hay apellidos que separar. Sin esa respuesta, el corte es una duda pendiente: no se puede aprobar ni cargar. SI lo conocido no basta para saber dónde cortar, ENTONCES no propone nada, deja el nombre como está y lo enumera en el informe (RF-44) (HU-13). [Añadido el 2027-01-02, issue #24]
- RF-44: EL SISTEMA nunca cambia los apellidos que ya constan. El informe marca los deducidos, con la base de cada uno, y enumera a quienes se quedan sin apellidos, con el motivo. Ni unos ni otros son dudas ni impiden cargar, a diferencia de los cortes propuestos (RF-45); se pueden corregir u omitir con RF-13 (HU-13). [Añadido el 2027-01-02, issue #24]

### Deducir progenitores y parejas
- RF-7: EL SISTEMA propone los progenitores y las parejas que se deducen del dibujo, y dice de cada vínculo en qué se basa. Quienes están en una llave son hijos de los dos miembros de la pareja de la que sale; si sale de una sola persona sin pareja, son hijos solo de ella (HU-13).
- RF-9: EL SISTEMA clasifica un vínculo como **claro** si se cumplen todas sus señales y ninguna comprobación falla. Si falta una o dos se contradicen, es una **duda**, con las alternativas que ve. Los márgenes de distancia los fija el plan (HU-13).
  - Progenitores: el hijo está en una sola llave; la llave sale de una sola pareja o persona; y los progenitores están en la generación inmediatamente anterior. Una llave muy larga unida a la línea de una única pareja también es clara, aunque la unión quede lejos de su centro. [Añadido el 2027-01-02, issue #24]
  - Pareja: las dos fichas están juntas y en la misma generación; una es familiar directo y la otra, cónyuge; no hay otra candidata; y el color del nombre coincide con el papel del listado, si los dos constan.
  - Línea entre las dos fichas de una pareja: si hay una anotación, manda el texto, sea cual sea el color de la línea. Sin texto, la línea roja es una pareja clara, y la negra, que es el signo de «posible matrimonio o pareja», una duda. [Modificado el 2027-01-02, issue #24: antes ese signo era siempre una duda]
- RF-8: EL SISTEMA propone el tipo y las fechas de cada pareja según su anotación (HU-13, D4):

  | Anotación | Tipo | Fecha de la celda de debajo, si la hay |
  |---|---|---|
  | «Casados el», «Casado el», «Casados», «Casados civil», «Boda civil»; «por poderes» acompaña a cualquiera de ellas | casados | inicio |
  | «Separados», «Separado» y la errata «Saparado» | separados | fin |
  | «Pareja» | pareja | inicio |
  | Ninguna | pareja | sin fechas |

  Si la celda de esa fecha tiene formato de fecha, se lee siempre como fecha de Excel, aunque su valor interno sean cuatro cifras, y no es una duda. El informe indica la celda de la fecha. [Añadido el 2027-01-02, issue #24]

- RF-39: SI una anotación de pareja no se sabe a quién corresponde, es una variante que no está en la tabla, o la misma pareja tiene varias, repetidas o distintas, ENTONCES EL SISTEMA lo trata como duda. Si una pareja tiene una de casados y otra de separados, propone «separados», con cada fecha en su sitio (HU-13).
- RF-10: EL SISTEMA señala como duda lo que no encaja en el conjunto (HU-13):
  - un cónyuge sin pareja;
  - un familiar directo sin progenitores que no es de la primera generación;
  - dos fichas que podrían ser la misma persona: mismo nombre, mismos apellidos y mismo nacimiento completo, sin distinguir mayúsculas ni tildes.
- RF-11: EL SISTEMA comprueba todas las fichas y vínculos propuestos con las mismas reglas que la aplicación (specs 001, 002 y 004). Cada incumplimiento es una duda con su motivo y las personas afectadas. Nunca lo resuelve por su cuenta quitando o cambiando un dato (HU-13, RNF-2).

### Revisar y corregir
- RF-12: EL SISTEMA presenta el informe en español y de forma que se pueda revisar junto al Excel: resumen con recuentos, dudas, avisos y vínculos claros. Cada ficha se identifica con su nombre, sus años y su posición en la hoja, para distinguir a quienes se llaman igual (HU-13).
- RF-13: EL SISTEMA permite al responsable, sin tocar el Excel, aceptar lo propuesto; corregir cualquier dato de una ficha o de un vínculo; omitir una ficha, un dato o un vínculo; y añadir un vínculo que falte. No se pueden añadir personas distintas de las que propone el informe; en particular, las de los recuadros vacíos y las de los textos sin clasificar (RF-3) (HU-13). [Modificado el 2027-01-02, issue #24: incluye los textos sin clasificar]
- RF-36: EL SISTEMA permite responder «está bien así» a las dudas de RF-10: la persona no tiene pareja o progenitores conocidos, o las dos fichas son personas distintas (HU-13).
- RF-40: SI una duda es por incumplir una regla (RF-11), ENTONCES EL SISTEMA solo admite corregir u omitir, no aceptar ni «está bien así». Sigue pendiente hasta que la regla se cumple (HU-13, RNF-2).
- RF-14: SI se omite una ficha, ENTONCES EL SISTEMA omite también sus vínculos y los enumera en el informe (HU-13).
- RF-15: SI una corrección se refiere a una ficha o un vínculo que no existe, contradice a otra o no se entiende, ENTONCES EL SISTEMA lo indica, no aplica ninguna y no permite confirmar (HU-13).
- RF-16: CUANDO se vuelve a generar el informe, EL SISTEMA conserva las decisiones tomadas y repite todas las comprobaciones con ellas aplicadas. SI el Excel ha cambiado desde que se empezó a revisar, ENTONCES se detiene y avisa, sin aplicar las decisiones: hay que recuperar el Excel anterior o empezar la revisión de nuevo. Una aprobación ya dada tampoco vale con el Excel cambiado (RF-18) (HU-13). [Aclarado el 2027-01-02, issue #24]

### Cargar
- RF-17: SI queda alguna duda pendiente, o los vínculos claros no se han aceptado, ENTONCES EL SISTEMA rechaza la carga e indica cuántas faltan (HU-13).
- RF-18: CUANDO no queda nada pendiente, EL SISTEMA muestra cuántas fichas, progenitores y parejas se cargarán y cuántos se han omitido, y pide la aprobación del responsable. La aceptación en bloque vale para el conjunto exacto de vínculos claros, y la aprobación, para el contenido exacto que se va a cargar. Si cualquiera de los dos cambia, por el motivo que sea, hay que volver a darla. La aprobación también deja de valer si, después de darla, cambian las decisiones o el Excel. Cada carga lo comprueba antes de escribir y, si han cambiado, la rechaza sin tocar el árbol. La misma aprobación sirve en local y en producción (HU-13). [Aclarado el 2027-01-02, issue #24]
- RF-19: CUANDO el responsable confirma, EL SISTEMA carga exactamente lo aprobado, todo o nada: si una sola ficha o un solo vínculo se rechaza, el árbol queda como estaba y se informa del motivo (HU-13).
- RF-35: EL SISTEMA crea las fichas en el orden del listado, y después las demás, de arriba abajo y de izquierda a derecha según la hoja. Así, quienes se llaman igual y no tienen fecha aparecen en la lista en ese orden (001/RF-22) (HU-13).
- RF-20: EL SISTEMA carga solo en un árbol que se llame exactamente «LosMartinez» y cuyo Propietario sea la cuenta que indica el responsable. Si no existe, no lo crea: lo dice y no carga nada (HU-13, RNF-7).
- RF-21: SI el árbol de destino ya tiene alguna persona, ENTONCES EL SISTEMA rechaza la carga y no cambia nada. Así, repetirla no duplica (HU-13).
- RF-22: SI lo aprobado supera las 500 fichas (001/RF-21), ENTONCES EL SISTEMA lo indica en el informe y no permite confirmar. El límite no cambia para esta carga (HU-13).
- RF-23: EL SISTEMA carga en la base local, salvo que el responsable elija producción expresamente. En ese caso, muestra el destino y los recuentos, y exige escribir el nombre del árbol antes de empezar (HU-13).
- RF-24: CUANDO el responsable pide comparar, EL SISTEMA coteja lo guardado en el árbol con lo aprobado, sin cargar nada, e indica los recuentos y si coinciden todos los datos. Lo hace también al terminar cada carga. SI se pierde la conexión y no se sabe si la carga terminó, ENTONCES lo dice y remite a esta comparación (HU-13).
- RF-25: [Unido a RF-24 el 2027-01-02]
- RF-26: EL SISTEMA deja «LosMartinez» como cualquier otro árbol: solo lo ven sus miembros, y sus fichas y vínculos se pueden editar con las reglas de siempre (HU-13, RNF-7, RNF-8).

### Privacidad
- RF-27: EL SISTEMA guarda el informe, las correcciones y cualquier fichero con datos reales solo en una carpeta del equipo del responsable, fuera del repositorio. Si la carpeta elegida, o el Excel, está dentro del repositorio, se detiene sin escribir nada. La carpeta no debe estar sincronizada con la nube: la elige el responsable y el sistema se lo recuerda (HU-13, D10).
- RF-28: EL SISTEMA muestra en la terminal solo recuentos, referencias a posiciones del informe y motivos, sin nombres ni fechas de nadie, también cuando falla. No envía nada a Sentry ni a ningún otro servicio que no sea la base de datos de destino (HU-13, RNF-8).
- RF-29: EL SISTEMA se prueba solo con un Excel ficticio. El código, los tests, los documentos, los commits y los issues no contienen el Excel, el informe, las correcciones ni datos reales de la familia (HU-13, D10).
- RF-37: MIENTRAS un agente trabaja en esta carga, puede leer del Excel, del informe y de las correcciones solo lo imprescindible para importar con la máxima fiabilidad posible, según autorizó el responsable el 2027-01-02. Nada de lo leído se copia a los lugares que enumera RF-29. La autorización no incluye la base de datos de producción (HU-13, D10).

### Aviso de datos ficticios
- RF-30: EL SISTEMA mantiene sin cambios, también en «LosMartinez», el aviso «Versión en pruebas: en las fichas usa solo datos ficticios…» de 002/RF-33. «LosMartinez» es una excepción que el responsable acepta para su propio árbol: los demás usuarios siguen sin poder borrar sus datos, y él sí puede, desde el panel de Supabase. La excepción se revisa antes de invitar a la familia (HU-11) o de traspasar el árbol (HU-23) (D9, RNF-8).

## Ejemplos por requisito (se convierten en tests, TDD)
Todos los datos son inventados, también las erratas. El Excel de prueba tiene a Juan Robles, nacido el `12-03-1867`, a su cónyuge Marta Gil y a Luisa, en una llave que sale de los dos. Ana es Propietaria de «LosMartinez», vacío, en la base local. Salvo que se diga otra cosa, no hay dudas pendientes y todo está aprobado.

| RF | Dado | Cuando | Entonces |
|---|---|---|---|
| RF-1 | el Excel de prueba | pido el informe | se genera; «LosMartinez» sigue con 0 personas y el Excel no cambia |
| RF-1 | un fichero que no es un Excel o sin alguna de las dos pestañas | pido el informe | se indica qué falta; no se genera ninguno |
| RF-2 | listado «JUAN  Robles», `12/03/1867`; dibujo «Juan Robles», `12-03-1867` | pido el informe | coinciden; no hay duda |
| RF-2 | listado «Juan» y dibujo «Joan» en esa posición | pido el informe | es una duda, con los dos textos |
| RF-2 | listado «Juan», apellidos «Robles»; dibujo «Juan Robles Mar» | pido el informe | se toma «Juan», «Robles Mar», sin duda; consta que viene del dibujo |
| RF-2 | listado «Juan», sin apellidos; dibujo «Juan José Robles» | pido el informe | es una duda: «José» puede ser parte del nombre |
| RF-2 | listado «Juan», apellidos «Robles»; dibujo «Juan Robles (hijo)» | pido el informe | es una duda: lo añadido no es un apellido |
| RF-2 | Marta, sin nacimiento en el listado y con `1870` en el dibujo | pido el informe | es una duda, con la fecha del dibujo |
| RF-32 | «Eva», «Mar Rey» y `05-11-1890` en tres celdas contiguas, en la llave de Juan y Marta | pido el informe | una duda propone a Eva Mar Rey, `1890-11-05`, hija de los dos |
| RF-32 | la duda anterior | la acepto y cargo | el árbol tiene 4 personas, entre ellas Eva |
| RF-32 | «Pedro» solo, en una celda | pido el informe | se propone «Pedro», sin apellidos ni fechas |
| RF-32 | la ficha «Rosa», dibujada en el árbol y que no está en el listado | acepto su duda y cargo | se carga Rosa |
| RF-41 | «Pedro» y «Rosa» en dos celdas seguidas, sin nacimiento debajo | pido el informe | se proponen dos personas |
| RF-41 | «Pedro», «Robles» y `05-11-1890` en tres celdas seguidas | pido el informe | se propone una: Pedro Robles, `1890-11-05` |
| RF-42 | «Eva Róbles Gil» en una celda, hermana de Luisa, de apellidos «Robles Gil» | pido el informe | nombre «Eva», apellidos «Róbles Gil», como está escrito |
| RF-42 | «Eva María Sol» en una celda; nadie en el Excel se apellida «Sol» | pido el informe | nombre «Eva María Sol», sin apellidos ni corte propuesto, porque «Sol» no consta en ninguna ficha; se confirma o corrige en la duda de esa persona |
| RF-3 | 3 fichas, 2 recuadros vacíos y el texto suelto «xx» | pido el informe | constan 3 fichas y 2 vacíos sin cargar; «xx» es una duda |
| RF-3 | la duda de «xx» | respondo que se ignora | deja de estar pendiente; «xx» sigue en el informe como ignorado |
| RF-3 | la duda de «xx» | respondo que es una persona | no se admite; sigue pendiente |
| RF-33 | un índice con «RAMA UNO» y «1 AL 20» | pido el informe | no se proponen personas; consta que se han ignorado esas celdas |
| RF-33 | una ficha «NOMBRE» y un recuadro vacío dibujados en la leyenda | pido el informe | no se proponen como persona ni cuentan como parte del árbol; consta que se han ignorado |
| RF-31 | una línea atraviesa un recuadro vacío y sigue por el otro lado | pido el informe | hay un aviso con su posición; no cuenta como pendiente |
| RF-31 | una flecha roja, y en otra prueba negra, une a Juan con un recuadro vacío | pido el informe | se ignora: ni pareja, ni duda, ni aviso de línea que atraviesa |
| RF-4 | `12-03-1867`, `12/03/1867` o `12.03.1867.` | se lee | `1867-03-12` en los tres casos |
| RF-4 | una celda de tipo fecha, 5 de mayo de 1950 | se lee | `1950-05-05` |
| RF-4 | una celda con el número 1867 | se lee | `1867` |
| RF-4 | `-03-1867` | se lee | `1867-03` |
| RF-4 | `12-03-1867 + 05-11-1940` en la celda de nacimiento | se lee | nacimiento `1867-03-12`, defunción `1940-11-05` |
| RF-4 | apellidos «Robles Gil 12-03-1867» y nacimiento vacío | se lee | apellidos «Robles Gil», nacimiento `1867-03-12` |
| RF-4 | `-` | se lee | sin fecha, y no es una duda |
| RF-38 | `00.00.1867`, `00-00-1867` o `-.00-00-1867` | se lee | `1867` en los tres casos |
| RF-38 | `00-03-1867` | se lee | `1867-03` |
| RF-5 | `12-03-67`, `12-03-18675`, `12-03-` o `30-02-1867` | se lee | una duda en cada caso, con el texto original |
| RF-5 | `12-00-1867` o `12--1867` | se lee | una duda: falta el mes |
| RF-34 | Marta con el signo de defunción y sin fecha | pido el informe | hay un aviso; no cuenta como pendiente y Marta se carga sin defunción |
| RF-6 | Luisa, sin apellidos ni hermanos, y de la rama «Robles»; nada dice quién es su padre | se carga | nombre «Luisa», sin apellidos y sin rama |
| RF-43 | Luisa «Robles Gil» y su hermano Pedro, sin apellidos, hijos de Juan Robles y Marta Gil | pido el informe | Pedro recibe «Robles Gil»; base: su hermana Luisa |
| RF-43 | Luis «Robles Mar», hijo de Juan Robles y Eva Mar; Pedro, sin apellidos, hijo único de Juan y Marta Gil | pido el informe | Pedro recibe «Robles Gil»: por Luis se sabe que Juan es el padre |
| RF-43 | «Pedro Robles Gil» en el nombre, sin apellidos, hijo de Juan Robles y Marta Gil | pido el informe | nombre «Pedro», apellidos «Robles Gil» |
| RF-43 | Pedro, sin apellidos, hijo solo de Juan Robles | pido el informe | se queda sin apellidos; motivo: un solo progenitor |
| RF-45 | «Pedro Robles Gil» en el nombre, sin apellidos ni progenitores; «Robles» y «Gil» constan como apellidos en otras fichas | pido el informe | una duda propone nombre «Pedro», apellidos «Robles Gil»; no se puede aprobar |
| RF-45 | la duda anterior | la confirmo | deja de estar pendiente; se cargará «Pedro», «Robles Gil» |
| RF-45 | «Ana Mar Gil» en el nombre, con la propuesta «Ana», «Mar Gil» | la corrijo a «Ana Mar», «Gil» | deja de estar pendiente; se cargará lo corregido |
| RF-45 | dos cortes propuestos y solo uno confirmado | intento aprobar o cargar | se rechaza: falta 1 |
| RF-45 | «Pedro Sol» en el nombre, sin progenitores; «Sol» no consta en ninguna otra ficha | pido el informe | no hay corte ni duda; consta entre los que se quedan sin apellidos |
| RF-44 | Pedro, de apellidos «Sol», hijo de Juan Robles y Marta Gil | pido el informe | sigue siendo «Pedro», «Sol» |
| RF-7 | el Excel de prueba | pido el informe | son claros la pareja (Juan, Marta) y los vínculos de Luisa con los dos, cada uno con su motivo |
| RF-7 | una llave que sale de Juan, sin pareja | pido el informe | Luisa es hija solo de Juan; es claro |
| RF-9 | una llave muy larga, unida cerca de un extremo a la línea de Juan y Marta y a ninguna otra | pido el informe | sus hijos lo son de los dos; es claro |
| RF-9 | Juan con dos cónyuges, y una llave que podría salir de cualquiera de las dos parejas | pido el informe | es una duda con dos alternativas |
| RF-9 | Juan y Marta unidos por una flecha negra, sin texto | pido el informe | la pareja es una duda |
| RF-9 | Juan y Marta unidos por una flecha negra, con «Casados el» y debajo `1890` | pido el informe | es clara: casados, inicio `1890` |
| RF-9 | Marta, cónyuge en el listado y en granate en el dibujo | pido el informe | la pareja es una duda: las señales se contradicen |
| RF-8 | «Casados el» y debajo `05-05-1890`, junto a Juan y Marta | pido el informe | casados, inicio `1890-05-05`, sin fin |
| RF-8 | «Casados el» y debajo una celda con formato de fecha y valor interno 1867 | pido el informe | casados, inicio `1905-02-09`, sin duda; consta la celda de la fecha |
| RF-8 | «Casados», «por poderes» y debajo `1890` | pido el informe | casados, inicio `1890`; no hay duda |
| RF-8 | «Boda civil» sin fecha debajo | pido el informe | casados, sin fechas |
| RF-8 | «Saparado», sin fecha | pido el informe | separados, sin fechas; no hay duda |
| RF-8 | Juan y Marta unidos por una flecha roja, sin anotación | pido el informe | pareja, sin fechas; es clara |
| RF-39 | «Casados el» `1890` y «Separados», los dos para Juan y Marta | pido el informe | es una duda, con la propuesta separados, inicio `1890`, sin fin |
| RF-39 | «Juntos» junto a Juan y Marta | pido el informe | es una duda: variante no reconocida |
| RF-39 | «Casados el» a la misma distancia de dos parejas | pido el informe | es una duda, con las dos parejas |
| RF-10 | un cónyuge lejos de cualquier familiar directo | pido el informe | es una duda: cónyuge sin pareja |
| RF-10 | dos fichas «Juan Robles», las dos de `1867-03-12` | pido el informe | es una duda: posible misma persona |
| RF-10 | dos fichas «Juan Robles», las dos de `1867` | pido el informe | no es una duda: el nacimiento no es completo |
| RF-11 | Juan, de `1867`, propuesto como progenitor de Luis, de `1870` | pido el informe | es una duda por los 12 años; no se quita el vínculo ni la fecha |
| RF-11 | pareja propuesta entre Juan, muerto en `1850`, y Eva, nacida en `1867` | pido el informe | es una duda: no coincidieron en vida |
| RF-12 | dos fichas «Juan», sin apellidos ni fechas | abro el informe | se distinguen por su posición en la hoja |
| RF-13 | la duda de la fecha `12-03-67` | la corrijo a `1867-03-12` | deja de estar pendiente y se cargará esa fecha |
| RF-13 | el vínculo claro entre Juan y Luisa | lo omito | se cargará Luisa solo con Marta como progenitora |
| RF-13 | un recuadro vacío | intento añadir ahí a una persona | se rechaza la corrección |
| RF-36 | la duda de un familiar directo sin progenitores | respondo «está bien así» | deja de estar pendiente; se carga sin progenitores |
| RF-36 | la duda de dos «Juan Robles» | respondo «está bien así» | se cargan los dos |
| RF-40 | la duda de los 12 años entre Juan y Luis | la acepto | no se admite; sigue pendiente |
| RF-40 | la misma duda | omito el vínculo | deja de estar pendiente; se cargan los dos sin ese vínculo |
| RF-14 | Marta omitida | genero otra vez el informe | se enumeran como omitidos su pareja con Juan y su vínculo con Luisa |
| RF-15 | una corrección sobre una ficha que no existe | genero otra vez el informe | se indica cuál falla y no se puede confirmar |
| RF-16 | dos dudas, una ya resuelta | genero otra vez el informe | queda una pendiente |
| RF-16 | revisión empezada y el Excel cambia después | genero otra vez el informe o cargo | se detiene y avisa; las correcciones se conservan sin aplicar |
| RF-17 | una duda pendiente | intento cargar | se rechaza: falta 1; el árbol sigue vacío |
| RF-18 | vínculos claros aceptados; una corrección hace claro otro más | intento cargar | se rechaza: hay que aceptar otra vez el bloque |
| RF-18 | contenido aprobado y, después, una fecha corregida | intento cargar | se rechaza: hay que aprobar otra vez |
| RF-18 | contenido aprobado y, después, el Excel cambia | intento cargar | se rechaza y el árbol sigue vacío: la aprobación ya no vale |
| RF-19 | todo aprobado | confirmo | el árbol tiene 3 personas, 2 vínculos de progenitor y 1 pareja |
| RF-19 | la base de datos rechaza el último vínculo | confirmo | el árbol sigue con 0 personas y se da el motivo |
| RF-35 | dos «Juan» sin apellidos ni fechas, en las filas 2 y 9 del listado, y otro escrito como texto | cargo y abro la lista | van en ese orden: fila 2, fila 9 y el de texto |
| RF-20 | la cuenta indicada tiene el árbol «Familia Robles» | confirmo | se rechaza: no tiene «LosMartinez»; nada cambia |
| RF-20 | otra cuenta tiene también un árbol «LosMartinez» | confirmo para Ana | se carga solo en el de Ana |
| RF-21 | la carga ya se ha hecho | la repito | se rechaza; siguen siendo 3 personas |
| RF-22 | 500 fichas aprobadas, y en otra prueba 501 | intento cargar | 500 se cargan; 501 no se pueden confirmar |
| RF-23 | no indico el destino | confirmo | se carga en la base local |
| RF-23 | elijo producción y escribo «Martinez» | continúo | se cancela sin cargar nada |
| RF-24 | carga terminada | se compara | 3 personas, 2 vínculos y 1 pareja; todo coincide |
| RF-24 | la conexión se corta al terminar | pido comparar | se indica si está todo o no hay nada, sin cargar |
| RF-24 | carga terminada y una fecha cambiada después en la aplicación | pido comparar | se indica que hay 1 diferencia y su posición en el informe |
| RF-26 | «LosMartinez» cargado | Luis, que no es miembro, lo abre | «Este árbol no está disponible.» |
| RF-26 | «LosMartinez» cargado | Ana cambia una fecha de Juan | se guarda con las reglas de siempre |
| RF-27 | carpeta de salida dentro del repositorio | pido el informe | se detiene y no escribe nada |
| RF-28 | una fecha no válida de Juan Robles | pido el informe | la terminal dice «1 duda de fecha»; no aparecen «Juan», «Robles» ni la fecha |
| RF-29 y RF-37 | el repositorio y el issue | se revisan los ficheros, los commits de la rama y el issue | no hay ningún Excel real, informe ni dato de la familia |
| RF-30 | «LosMartinez» cargado | Ana lo abre | ve el aviso, sin cambios |

## Qué queremos aprender en producción (observabilidad)
No se mide nada con telemetría: es una carga de un solo uso y con datos reales. Lo que interesa saber lo responden el informe y la comparación final: cuántas fichas y vínculos se han cargado, cuántos se han corregido u omitido y si lo guardado coincide con lo aprobado. Si al revisar el árbol el responsable encuentra muchos vínculos mal deducidos, se deshace la carga, se corrige y se repite.

## Errores esperados y degradación
Nada se reporta a Sentry (RF-28), así que no hay pasos del recorrido. El responsable lo ve en la terminal o en el informe.

| Qué falla | Tipo | Severidad | Qué ve el usuario | Pasos del recorrido (`trail`) |
|---|---|---|---|---|
| El Excel no se puede leer, no tiene la forma esperada o ha cambiado | validación esperada | no se reporta | el motivo; no se genera el informe | no aplica |
| Datos dudosos o que incumplen una regla | validación esperada | no se reporta | dudas en el informe | no aplica |
| Correcciones incorrectas, dudas pendientes o sin aprobar | validación esperada | no se reporta | el motivo; no se carga nada | no aplica |
| El árbol no existe, no es de esa cuenta o no está vacío | validación esperada | no se reporta | el motivo; no se carga nada | no aplica |
| La base de datos rechaza algo que el informe daba por bueno | lógica de negocio | no se reporta; bloquea la carga | el motivo y la referencia en el informe; el árbol queda vacío | no aplica |
| Se pierde la conexión | red | no se reporta | que no se sabe si terminó y que hay que comparar (RF-24) | no aplica |

Lo que no puede pasar nunca: una carga a medias, una carga en otro árbol o datos reales fuera de donde permiten RF-27 y RF-37.

## Requisitos no funcionales
- RNF-2 (integridad): las fichas y los vínculos cumplen las mismas reglas que los creados a mano, comprobadas también por la base de datos. La carga no las desactiva.
- RNF-7 (multi-tenencia): todo lo cargado pertenece a «LosMartinez» y ningún otro árbol cambia.
- RNF-8 (privacidad): el árbol es privado. El borrado desde la aplicación sigue pendiente (RF-30).
- Idioma: el informe y los mensajes, en español.

## Casos límite
- **Datos reales en la base local**: se borran cada vez que se recrea esa base, y eso lo hacen también los tests de integración y los E2E, incluidos los que se lanzan al subir cambios. Para volver a verlos, se crea otra vez el árbol y se repite la carga. El informe y las correcciones no se pierden, porque están fuera.
- **Recuadros vacíos**: no tienen nombre, que es obligatorio, y todos juntos superarían el límite de 500. Si por un aviso de RF-31 el responsable descubre que uno representa a una persona, crea su ficha desde la aplicación después de la carga. Si uno ocupa el sitio de un progenitor, los hijos se cargan solo con el otro.
- **Texto sin clasificar que era una persona**: se ignora en la revisión y el responsable crea su ficha desde la aplicación después de la carga (RF-3).
- **Copia del Excel en OneDrive**: el original ya está ahí, fuera del control de esta spec. La carga no crea más copias en la nube.
- **Dos cargas a la vez**: no están previstas, porque solo la ejecuta el responsable. La segunda en escribir encuentra el árbol con personas y se rechaza (RF-21).
- **Solo día y mes**: la aplicación no admite una fecha sin año. Se corrige o se omite; el día y el mes se pierden.
- **Fallecido sin fecha**: la ficha no tiene dónde decirlo, así que solo consta en el informe (RF-34).
- **Fichas que se quedan sin apellidos** (en el listado faltan en más de 200; una parte se deduce): aparecen al final de la lista (001/RF-22) y muchas compartirán nombre. Se completan en las correcciones o, después, desde la aplicación.
- **La misma persona dibujada dos veces**: si el responsable lo confirma, omite una de las fichas y añade sus vínculos a la otra. Sin el nacimiento completo en las dos, el informe no la detecta.
- **Menos de 12 años entre progenitor e hijo por una adopción**: la regla no tiene excepciones; hay que omitir el vínculo o una de las fechas.
- **Un hijo en común no crea una pareja**, y la pareja no crea progenitores si el dibujo no muestra la llave.
- **Separados que estuvieron casados**: queda el tipo «separados» con su inicio; no hay historial (spec 004).
- **Deshacer la carga**: la aplicación no permite borrar fichas ni árboles. El responsable borra el árbol desde el panel de Supabase, lo crea de nuevo vacío y repite la carga. Se pierden los cambios hechos a mano desde la aplicación.
- **Cambios en el Excel después de cargar**: no se sincronizan. Se hacen a mano en la aplicación.
- **Versiones de prueba publicadas (previews)**: comparten la base de datos con producción, así que también muestran «LosMartinez» a su propietario.
- **Envío voluntario de un error**: el formulario «Contar qué pasó» de la aplicación permite adjuntar una captura, que podría mostrar datos reales. Con este árbol abierto, el responsable no debe adjuntarla.

## Dependencias
- **Specs 001, 002 y 004**, ya implementadas y publicadas.
- **A cargo del responsable**: borrar su árbol de pruebas desde el panel de Supabase, crear «LosMartinez» vacío en local y en producción, elegir una carpeta privada que no se sincronice con la nube, revisar el informe y ejecutar la carga en producción. Ningún agente accede a la base de datos real.
- **Base de datos**: no se añaden campos a la ficha. La rama, el papel, la generación y el texto original no se guardan (RF-6).
- **Cuestiones que resuelve el plan**: cómo se garantiza el todo o nada; cómo se conserva el orden de RF-35 si todas las fichas se crean en el mismo instante; con qué permisos se escribe en el árbol sin saltarse las reglas y cómo se bloquea mientras tanto; cómo se indican las credenciales de producción sin dejarlas en el repositorio ni en el historial; los márgenes de RF-9; y si hace falta una dependencia para leer el Excel.
- **Documentos**: `docs/requisitos.md` ya recoge HU-13, D10 y HU-23. Al aprobar esta spec se anota en la 002, junto a su RF-33, la excepción de RF-30.

## Fuera de alcance
- Importar Excels u otros formatos desde la aplicación (HU-15), y volver a importar este con cambios.
- El diagrama (HU-08) y conservar la posición de cada ficha en la hoja.
- Traspasar la propiedad del árbol (HU-23) e invitar a familiares (HU-11).
- Borrar fichas, árboles o cuentas desde la aplicación (HU-19, HU-20 y HU-22).
- Cambiar el límite de 500 fichas o el de un árbol propio por cuenta.
- El árbol ficticio de ejemplo para el profesor (HU-14, D10).
- Completar datos que no están en el Excel, salvo los apellidos que se deducen sin adivinar (RF-43).
- Conservar el script como herramienta de uso general.

## Criterios de finalización
- Todos los RF tienen test en verde o, en RF-29 y RF-37, una revisión del contenido de la rama y del issue. Los tests usan solo el Excel ficticio.
- El informe del Excel real está revisado por el responsable, sin dudas pendientes y aprobado.
- La carga en local coincide con lo aprobado y el responsable le da el visto bueno en la aplicación. Repetirla se rechaza.
- El responsable ejecuta la carga en producción, la comparación coincide y comprueba varias fichas de distintas ramas.
- En la implementación se para después de cada tarea, hasta que el usuario dé el visto bueno.

## Dudas abiertas
Ninguna bloquea la redacción. Decisiones tomadas por el usuario el 2027-01-02 (issue #24), además de las de «Contexto y objetivo»:
- El aviso de datos ficticios se mantiene y «LosMartinez» es una excepción suya, que se revisa antes de HU-11 o HU-23 (RF-30).
- El listado de la segunda pestaña es la base y se contrasta con el dibujo. Si el dibujo añade apellidos a lo que pone el listado, se toma el nombre completo del dibujo sin duda (RF-2, tras ver el primer informe).
- Las personas escritas como texto en celdas se cargan si las aprueba, una a una (RF-32). Lo aprobó también para las 2 fichas que no están en el listado, pero al leer la hoja se vio que son ejemplos de la leyenda y se ignoran (RF-33).
- Los hijos de una llave lo son de los dos miembros de la pareja de la que sale. Solo es duda si no está claro de qué pareja sale (RF-7 y RF-9).
- Los vínculos claros se aceptan en bloque y cada duda se decide una a una. Con alguna pendiente no se carga nada (RF-13 y RF-17).
- Las anotaciones de matrimonio y sus variantes dan el tipo casados y su fecha es el inicio; las de separación, el tipo separados y su fecha es el fin; «Pareja», el tipo pareja y su fecha es el inicio. Solo es duda la que no se sabe de quién es, la repetida o contradictoria y la no reconocida (RF-8 y RF-39).
- Los recuadros vacíos son adorno y no se cargan. La línea que une una ficha con uno se ignora; el informe solo avisa de la que lo atraviesa (RF-31).
- Una llave muy larga unida a una única pareja es clara (RF-9); cada celda seguida de una palabra es una persona, salvo en una ficha escrita en celdas (RF-41); y el nombre completo de una celda solo se separa sin preguntar si los apellidos coinciden con los de progenitores o hermanos (RF-42).
- Entre dos fichas manda el texto, sea cual sea el color de la línea. Sin texto, la flecha roja es «pareja» sin fechas y la negra, una duda (RF-8 y RF-9).
- Un texto o una fecha suelta sin clasificar solo se puede ignorar. Si fuera una persona, se añade en la aplicación después de cargar (RF-3).
- La rama, el papel, la generación y el texto original se descartan (RF-6).
- Los apellidos que faltan se deducen de los progenitores cuando se puede sin adivinar. Sustituye a la decisión anterior de dejar esas fichas sin apellidos (RF-43 y RF-44).
- Si el nombre sigue llevando dentro los apellidos, se propone el corte con los apellidos que ya constan en otras fichas, y él confirma o corrige cada uno. Con alguno sin confirmar no se aprueba ni se carga (RF-45).
- La leyenda de la hoja define la flecha roja como matrimonio. En el único caso de dos fichas unidas por una flecha roja sin texto, el usuario decidió «casados». Vale solo para ese caso y se aplica como corrección (RF-13): la regla general de RF-9 no cambia.
- Los agentes pueden leer del Excel, del informe y de las correcciones lo necesario para importar con la máxima fiabilidad posible (RF-37).

**Propuesto al redactar, para confirmar al aprobar la spec** (no viene de la HU ni de una decisión previa):
1. Lo que las reglas rechazan bloquea la carga hasta que lo corriges u omites; no se puede aceptar tal cual ni se quita solo (RF-11, RF-17 y RF-40).
2. Una fecha incompleta con año conserva lo que se sabe; sin año, con día pero sin mes o con un año dudoso, decides tú (RF-4, RF-5 y RF-38).
3. Si la misma pareja tiene anotación de casados y de separados, decides tú; se te propone separados (RF-39).
4. El informe señala también ausencias sospechosas y posibles personas repetidas, y puedes responder «está bien así» (RF-10 y RF-36).
5. La aprobación vale para un contenido exacto y sirve igual en local y en producción. Si cambia el Excel, la revisión se detiene (RF-16 y RF-18).
6. Por defecto se carga en local; para producción hay que escribir el nombre del árbol (RF-23).
7. La terminal muestra solo recuentos y referencias, sin nombres (RF-28).
8. Para deshacer la carga, se borra el árbol desde el panel y se repite (casos límite).
9. Son solo avisos, y no impiden cargar, la línea que atraviesa un recuadro vacío y el fallecido sin fecha (RF-31 y RF-34).
10. Las señales que hacen claro un vínculo (RF-9).
