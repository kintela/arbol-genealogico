# Plan 005 — Importar el Excel Martínez
- **Spec:** [spec.md](spec.md) (Aprobada)
- **Issue:** #24
- **Estado:** Aprobada

## 1. Enfoque
Un script de terminal, fuera de la aplicación, que trabaja en cuatro pasos sobre una carpeta privada del usuario:

```text
Excel ──► informe ──► decisiones ──► aprobación ──► carga (local o producción) ──► comparación
          informe.html  decisiones.txt  aprobacion.json   una sola transacción
```

Lee las dos pestañas, deduce los vínculos por posición, comprueba todo con las reglas que ya tiene `src/features/arbol/domain/` y, solo con la aprobación guardada, lo escribe en una transacción. La aplicación no cambia.

**Sin dependencias, migraciones, variables de entorno ni cambios en la aplicación.**

### 1.1 Lo que hay que aprobar expresamente
| # | Qué | Por qué se señala |
|---|---|---|
| A1 | **La carga es una transacción de SQL como administrador, sin función en la base de datos.** Los triggers siguen comprobando todas las reglas; RLS no interviene | Se aparta del ADR 0001, que pone lo «todo o nada» en una función de PostgreSQL y espera que la carga use los mismos casos de uso. Es una excepción para un solo uso: una función así se quedaría en producción, con privilegios, sin volver a usarse. El ADR no cambia |
| A2 | **En producción, el usuario escribe la conexión y la contraseña de la base de datos** cuando el script se las pide. No se guardan ni se leen de `.env.local` | La contraseña del administrador da acceso a todos los árboles. Quien la escribe es siempre él, en su terminal |
| A3 | **El script vive en `scripts/` y no cuenta para el 100 % de cobertura del Core**, que solo mira `src/` | Se hace con TDD igualmente, pero ningún umbral lo vigila de forma automática. En V1 se mide aparte |

### 1.2 Decisiones
| # | Decisión | Por qué | Alternativa descartada |
|---|---|---|---|
| P1 | **TypeScript, en `scripts/importar-excel/`** | Usa las reglas del dominio tal cual, sin copiarlas (RF-11). El ADR 0001 ya sitúa ahí el script de carga, como adaptador de entrada | Python: habría que reescribir las reglas. Un módulo en `src/features/`: dejaría código de un solo uso dentro de la aplicación |
| P2 | **Se arranca con `runnerImport` de Vite**, ya instalado, desde un lanzador de pocas líneas | El dominio importa sin extensión y con `@/`, y Node por sí solo no lo resuelve. Es la misma resolución que usan los tests | `tsx`: dependencia nueva. Cambiar los imports de `src/`: toca la aplicación por un script |
| P3 | **Lector propio**: `unzip` del sistema y el lector de XML de `jsdom`, ya instalado | Un `.xlsx` es un zip con XML, y solo hacen falta seis ficheros de dentro. Las librerías habituales dan las celdas, pero no las formas flotantes, que son lo importante | `exceljs` o `xlsx`: dependencia nueva que no evita leer el dibujo a mano. Expresiones regulares sobre el XML: frágiles |
| P4 | **Orden de creación con `creada_en` explícito**: una hora base más un milisegundo por ficha | `now()` da la misma hora a toda la transacción (RF-35). Solo el administrador puede escribir esa columna, así que no hace falta migración | Una transacción por ficha: se pierde el todo o nada. Cambiar el valor por defecto de la columna: migración para un solo uso |
| P5 | **Se escribe con `psql` dentro del contenedor local de Supabase**, también hacia producción | Ya lo usan los tests de integración; no hay que instalar nada | El editor SQL del panel: guardaría una copia de los datos como consulta y no pide confirmación. La API con la clave secreta: no permite una transacción |
| P6 | **El informe es un HTML que se abre con doble clic**, sin recursos externos ni scripts | Se puede buscar con el navegador y revisar junto al Excel | Markdown: incómodo con cientos de filas. Otro Excel: habría que escribirlo |
| P7 | **Las decisiones son un fichero de texto, una por línea.** El script añade las pendientes y nunca cambia lo que el usuario ha escrito | Se edita con cualquier editor y se ve qué falta: la línea sin respuesta | JSON: una coma mal puesta lo invalida todo. Preguntar en la terminal: habría que enseñar nombres (RF-28) y no se puede parar y seguir |
| P8 | **Cada duda se identifica por lo que es y dónde está** (`progenitores:F52`), no con un número correlativo | Al regenerar el informe, cada decisión sigue unida a su duda (RF-16) | Numerarlas: se moverían al resolver una |
| P9 | **La aprobación guarda el contenido exacto que se cargará**, con los identificadores de las personas ya creados | Local y producción reciben lo mismo, y comparar es buscar por identificador (RF-18 y RF-24) | Volver a calcularlo al cargar: lo aprobado y lo cargado podrían diferir |

**Patrones:** ninguno. Son funciones puras en cadena, con los efectos (ficheros, terminal, base de datos) en los extremos. Las anotaciones de pareja son una tabla de datos, no un `switch`.

**Value Objects:** se reutilizan `FechaParcial` y `PersonaId`. La referencia a una ficha (`F52`, `C:AB120`) es un tipo propio, porque se puede confundir con un `PersonaId`.

### 1.3 Cómo se usa
```bash
npm run excel -- informe "<Excel>" "<carpeta privada>"   # genera o actualiza informe.html y decisiones.txt
npm run excel -- aprobar "<Excel>" "<carpeta privada>"   # recuentos y dos preguntas: vínculos claros y contenido
npm run excel -- cargar "<carpeta privada>"              # en local; con --produccion, en la real
npm run excel -- comparar "<carpeta privada>"            # igual, sin escribir nada
```

`aprobacion.json` guarda las huellas del contenido del Excel y de `decisiones.txt` y la ruta del Excel. `cargar` vuelve a leer los dos y se detiene si alguno ha cambiado (RF-16 y RF-18); `informe` aparta la aprobación caducada en `aprobacion-caducada.json`. [2027-01-02, issue #24]

`aprobar`, y todo lo que lleve `--produccion`, exige una terminal interactiva, como `db:push`: no lo puede lanzar un agente. Cada paso comprueba los anteriores.

`decisiones.txt`, con datos inventados:

```text
excel = 3f9a…                               ← huella del Excel; no se toca
fecha:F41:nacimiento = 1867-03-12           ← corregir
progenitores:F52 = F12 F13                  ← elegir otros
persona:C:AB120 = aceptar
texto:C:D300 = ignorar
ausencia:F60:progenitores = bien
pareja:F12+F13 =                            ← vacía: pendiente

# Cambios que no responden a ninguna duda
ficha:F41:apellidos = Robles Gil
corte:F90 = aceptar                         ← confirmar un corte de nombre
corte:C:D300 = Eva | Robles Mar             ← o corregirlo
ficha:F77 = omitir
progenitor:F52<F80 = añadir
progenitor:F52<F12 = omitir
```

`F52` es la fila 52 del listado. `C:AB120` es una celda del dibujo: se usa con lo que no está en el listado, como las personas escritas como texto. El informe dice además dónde mirar en la primera pestaña, con palabras: «Fila 120, columna AB».

## 2. Ficheros
| Fichero | Contenido |
|---|---|
| `scripts/importar-excel.mjs` | Lanzador (P2) |
| `scripts/importar-excel/principal.ts` | Las cuatro órdenes. El único que escribe en la terminal |
| `…/carpeta.ts` | RF-27: resuelve enlaces simbólicos y rechaza el Excel o la carpeta si están en el repositorio |
| `…/leer-xlsx.ts`, `hoja.ts` | Del `.xlsx` a fichas, recuadros, líneas, llaves, celdas y listado, con sus posiciones |
| `…/fechas.ts` | RF-4, RF-5 y RF-38 |
| `…/fichas.ts` | Listado frente a dibujo; nacimiento detrás de los apellidos; fallecidos sin fecha |
| `…/nombres.ts` | Qué nombre vale: iguales, el completo del dibujo o duda (RF-2) |
| `…/posiciones.ts` | Celdas, orden por fila y columna, y «Fila N, columna X» |
| `…/tipos.ts` | Referencias, dudas y avisos |
| `…/errores.ts` | El fallo esperado, único que se enseña en la terminal (RF-28) |
| `…/jsdom.d.ts` | Los tipos de `jsdom` que usa el lector |
| `…/textos.ts` | Qué es cada celda: anotación, fecha, persona, leyenda, índice o sin clasificar |
| `…/parejas.ts`, `progenitores.ts`, `margenes.ts` | Deducción por posición y sus distancias |
| `…/apellidos.ts`, `deducir-apellidos.ts` | Comparar y separar apellidos; deducir los que faltan (RF-42 a RF-44) |
| `…/proponer-cortes.ts` | Proponer dónde partir un nombre que lleva dentro los apellidos; cada corte se confirma |
| `…/comprobar.ts` | RF-10, RF-11 y RF-22, con las funciones del dominio |
| `…/decisiones.ts` | Leer, validar y añadir las pendientes |
| `…/aplicar.ts`, `revision.ts` | Poner lo decidido sobre lo propuesto y repetir las comprobaciones (RF-16) |
| `…/informe.ts` | El HTML |
| `…/aprobacion.ts` | Contenido y huellas de RF-18 |
| `…/carga.ts`, `conexion.ts` | El SQL y la comparación; `psql` y los destinos |
| `test/unit/scripts/importar-excel/*.node.test.ts` | Tests unitarios |
| `test/integration/scripts/importar-excel.test.ts` | La carga contra Supabase local |
| `test/utils/excel-ficticio.ts` | Constructor del Excel de prueba |
| `test/utils/hoja-ficticia.ts` | Constructor de la hoja ya leída |
| `package.json`, `knip.json`, `docs/dependencies.md` | Orden `excel`; punto de entrada que knip no puede ver; uso nuevo de `vite` y `jsdom` |

`jsdom` no trae tipos: se declara en el script lo poco que se usa, en lugar de añadir `@types/jsdom`.

### 2.1 Leer
- Posiciones en columnas y filas de la hoja, con su desplazamiento dentro de la celda. Las líneas guardan además hacia dónde apunta la flecha.
- **Cada fila del listado se une a su ficha por la fila de anclaje y la columna**, que coinciden en las 383. Lo que no se una es una duda.
- **La cabecera (leyenda e índice) se ignora entera**, con sus fichas de ejemplo. Se reconoce por la flecha doble que la separa del árbol. [2027-01-02, issue #24]
- **Las fechas se buscan en todas las columnas de nombre y fechas del listado**: en unas 30 filas, el nacimiento está detrás de los apellidos. [2027-01-02, issue #24]
- **Números en celdas.** Con formato de fecha, es una fecha de Excel. Sin él y con cuatro cifras, un año. Lo demás es una duda, también un valor de cuatro cifras con formato de fecha, que podría ser un año escrito en una celda mal formateada. **Excepción:** en la fecha de una anotación de pareja, ese valor se lee como fecha de Excel (su número de serie), sin duda, y el informe indica la celda de la fecha para poder comprobarla. [Aprobado por el usuario el 2027-01-02, issue #24]
- Color del nombre: granate o negro. Cualquier otro cuenta como que no consta.

### 2.2 Deducir
El árbol crece de izquierda a derecha.

1. **Parejas.** Dos fichas apiladas en la misma columna y unidas por una línea vertical. La anotación es la celda que queda entre las dos, junto a la línea, y su fecha, la de debajo.
2. **De la pareja a los hijos.** De la línea vertical sale una flecha hacia una llave, o directamente hacia una ficha o un texto si solo hay un hijo.
3. **Hijos.** Las fichas y los textos cuya altura queda dentro de la llave, en la columna siguiente.
4. **Personas en texto.** Un texto al final de una flecha o dentro de una llave se propone como persona. Las celdas contiguas de debajo son de la misma persona solo si terminan con el nacimiento (RF-41) [2027-01-02, issue #24].

**Márgenes de partida**, en celdas; viven juntos en `margenes.ts`:

| Medida | Valor |
|---|---|
| De la pareja a su llave, en horizontal | hasta 3 columnas |
| Del centro de la pareja al de la llave, en vertical | hasta 10 filas; sin límite en una llave muy larga (100 filas o más) unida a una única pareja [2027-01-02, issue #24] |
| De la llave a sus hijos, en horizontal | hasta 2 columnas |
| Hijo fuera de los extremos de la llave | hasta 3 filas |
| Extremo de una línea a la ficha que toca | hasta 3 filas (antes, 1) |

**Línea de una pareja** [2027-01-02, issue #24]. Aprobado por el usuario, y recogido en RF-8, RF-9 y RF-31: entre dos fichas manda el texto; sin él, roja es «pareja» sin fechas y negra es duda; la que une una ficha con un recuadro vacío se ignora.

**Implementado en T2 y no decidido por el usuario** [2027-01-02, issue #24]:
- El margen entre la línea y la ficha es de 3 filas: el dibujo de la ficha deja hueco por arriba y por abajo.
- Una línea que no es roja ni negra, sin texto, es una duda.
- Un texto desconocido o una fecha suelta solo cuentan para la pareja si están en el hueco de la línea. Si no, el texto sigue saliendo como celda sin clasificar.

**Implementado en T3 y no decidido por el usuario** [2027-01-02, issue #24]:
- La llave se sitúa en la columna siguiente si su ancla empieza pasada media columna.
- La hoja real no tiene flechas de la pareja a la llave: la llave va al lado de la línea. La flecha de la pareja a su único hijo, sin llave, está implementada y probada, pero la hoja no tiene ninguna.
- Si el centro de la llave queda a más de 10 filas del centro de la pareja pero a la altura de su línea, es una duda con esa pareja como propuesta.
- Un hijo a dos columnas de la llave solo cuenta si su ficha cabe entera dentro. Si lo alcanzan varias llaves, vale la de la columna más cercana.
- Un cónyuge no es hijo si su pareja está en la misma llave; si no, sí (la familia de quien entra al casarse).
- Una llave de 100 filas o más cuya punta toca la línea de una sola pareja es clara aunque quede lejos de su centro. [Corrección del usuario]
- Celdas seguidas hacia abajo: una persona cada una, salvo que debajo lleven la línea de la fecha y no todas traigan un nombre completo; entonces son una ficha escrita en celdas. [Corrección del usuario]
- Un nombre completo en una sola celda se separa solo si sus apellidos coinciden (sin contar tildes ni mayúsculas) con los de sus progenitores o hermanos; si no, va entero al nombre y la duda lo dice. [Aprobado por el usuario]
- Para esa coincidencia, de un progenitor que el listado trae sin apellidos separados vale cualquier palabra tras la primera, pero solo si cuadra a la vez con el otro progenitor.

Los márgenes salen de la exploración previa y se ajustan en T2 y T3 con el Excel real. Si hay dos candidatos dentro del margen, es una duda: **los márgenes no se amplían para tener menos dudas**.

**Apellidos que faltan** [aprobado por el usuario el 2027-01-02, issue #24; RF-43 y RF-44]. `deducir-apellidos.ts` los completa después de deducir los progenitores y antes de comprobar. Repite la pasada hasta que no sale nada nuevo, porque lo deducido para un progenitor sirve para sus hijos. Quién es el padre y quién la madre solo sale del orden de los apellidos escritos de otros hijos, nunca del nombre. El informe muestra la base de cada uno y la lista de los no deducidos.

**Flecha roja sin texto.** La leyenda la define como matrimonio. En el único caso de la hoja, el usuario decidió «casados»: va en `decisiones.txt`, no en el código. [2027-01-02, issue #24]

### 2.3 Comprobar
Las personas, los progenitores y las parejas se añaden uno a uno a un árbol vacío con `validarPersona`, `anadirPersona`, `anadirProgenitor` y `anadirPareja`. Lo que el dominio rechaza es una duda con su motivo y las personas afectadas. No se escribe ninguna regla nueva.

**Implementado en T4 y no decidido por el usuario** [2027-01-02, issue #24]:
- Se comprueba todo lo propuesto, dudoso incluido. Quien puede ser hijo de varios sitios lleva solo los progenitores que su duda propone.
- La primera generación es la columna de más a la izquierda del listado.
- Solo tienen señal de ausencia las fichas del listado, porque las demás no tienen papel.
- Las claves nuevas son `ausencia:F60:pareja`, `ausencia:F60:progenitores`, `repetida:F2+F3`, `regla:ficha:F41`, `regla:progenitor:F52<F80`, `regla:pareja:F12+F13` y `regla:limite`.

**Decisiones, implementado en T5 y no decidido por el usuario** [2027-01-02, issue #24]:
- Respuestas: `aceptar`, `omitir`, `bien` (ausencias y repetidas), `ignorar` (textos) y, en una pareja, `casados`, `separados` o `pareja`, con `inicio` y `fin`. Esto último sustituye tipo y fechas, y crea la pareja si no existe.
- Además de las claves de los ejemplos: `ficha:F41:nombre|apellidos|nacimiento|defuncion = …|omitir` y `progenitores:F52 = F12 | ninguno`.
- Lo decidido sobre progenitores se aplica antes de deducir apellidos. Lo corregido manda sobre lo deducido.
- Son claros los vínculos sin reparos que ninguna línea toca.
- Lo que incumple una regla no lleva línea que contestar, sino un comentario.

**Cortes de nombre** [2027-01-02, issue #24]. Ningún corte propuesto se carga sin decisión: cada uno es una duda `corte:F90`, que se contesta con `aceptar` o con `Nombre | Apellidos`. Corregir el nombre o los apellidos de esa ficha también la cierra.

### 2.4 Cargar
Una transacción, en este orden:
1. Toma el mismo bloqueo del árbol que usan las escrituras de la aplicación.
2. Busca el árbol «LosMartinez» de la cuenta indicada y comprueba que no tiene personas. Si no, se cancela.
3. Inserta personas (P4), progenitores y parejas. Los triggers validan cada fila.
4. Cuenta lo guardado; si no cuadra con lo aprobado, se cancela.
5. Confirma.

Después compara dato a dato; si no coincide, la orden termina con error, igual que `comparar` sobre un árbol con diferencias. El correo de la cuenta se pide en la terminal, no va como argumento. Los datos llegan a `psql` por la entrada estándar, para que no aparezcan en la lista de procesos, y entran con `COPY` en una tabla temporal: así no forman parte del texto de ninguna orden, que PostgreSQL guarda en `pg_stat_statements` o en su registro. [2027-01-02, issue #24]

## 3. Datos y seguridad
- **Esquema y RLS:** no cambian. Ningún otro árbol se lee ni se escribe, salvo la búsqueda por cuenta y nombre.
- **Local:** el contenedor de Supabase, sin credenciales.
- **Producción (A2):** pide la cadena de conexión *Session pooler* del panel, sin contraseña; la contraseña, sin mostrarla; y el nombre del árbol. La contraseña pasa por una variable de entorno del proceso, nunca como argumento. Conexión cifrada obligatoria. El *pooler* es necesario porque la conexión directa puede exigir IPv6, que Docker no siempre tiene.
- **Mensajes de error:** PostgreSQL puede incluir datos de la fila. En la terminal solo sale el código de la regla y la referencia (`F52`); el texto completo va a la carpeta privada.
- **Carpeta privada:** permisos solo para el usuario. El script avisa si la ruta parece sincronizada (OneDrive, iCloud, Dropbox, Google Drive); no puede saberlo con certeza.
- **Agentes (RF-37):** ejecutan `informe` con el Excel real y leen lo imprescindible. Nunca `aprobar` ni `--produccion`.
- **Marcha atrás:** en producción, el usuario borra el árbol desde el panel, que arrastra fichas y vínculos. Lo demás es revertir los commits.

## 3a. Testear u observar
Fase actual: `mvp`.

| Pregunta | Respuesta |
|---|---|
| ¿Comportamiento conocido? | SÍ: RF con ejemplos |
| ¿Coste de fallar alto? | SÍ: datos reales en producción |
| ¿Requisito estable? | SÍ: un solo uso |
| ¿Simulable? | SÍ: Excel ficticio y Supabase local. Lo que no se puede simular, la hoja real, lo revisa el usuario en el informe |

4 de 4: **TESTEAR.** Sin métricas, `trail` ni `reportError`: RF-28 prohíbe enviar nada. `app-phase.json` no cambia.

## 3b. Lista de tests
Los valores son los de «Ejemplos por requisito».

**El Excel ficticio** se construye en el propio test: `excel-ficticio.ts` recibe fichas, llaves, líneas y celdas en sus posiciones y genera el XML. La mayoría de los tests parten de la hoja ya leída; los del lector lo empaquetan con `zip` en una carpeta temporal. Así no hay ningún `.xlsx` en el repositorio, y las formas que fallen con el Excel real se reproducen con nombres inventados.

**Unit**
1. `fechas`: todos los de RF-4, RF-5 y RF-38.
2. `carpeta`: dentro, fuera y a través de un enlace simbólico.
3. `leer-xlsx`: las seis partes, celdas de cada tipo, pestaña que falta, fichero que no es un Excel.
4. `fichas` y `textos`: coincidencias, diferencias, leyenda, índice, sin clasificar.
5. `parejas` y `progenitores`: claro, cada señal que falla por separado, dos candidatos, anotaciones, hijo único, texto como hijo.
6. `comprobar`: un caso por regla. Las reglas ya están probadas en el dominio.
7. `decisiones`: cada respuesta, cada error, regenerar, Excel cambiado.
8. `informe`: qué contiene, y que un nombre con `<b>` sale como texto.
9. `principal`: la salida de la terminal no contiene ningún nombre ni fecha del Excel ficticio, tampoco al fallar.

**Integración con Supabase local**
1. Carga completa, orden de los homónimos y comparación.
2. Rechazo en el último vínculo: 0 personas.
3. Árbol que no existe, de otra cuenta, con otro nombre o no vacío; repetir la carga.
4. 500 fichas.
5. Tras cargar, su Propietaria lee y edita, y otra cuenta no ve nada.

La conexión con producción no se prueba de forma automática: se comprueban los argumentos y que sin terminal interactiva se rechaza.

**E2E:** ninguno. La aplicación no cambia.

## 3c. Quality gates
| Control | Efecto |
|---|---|
| ESLint y `typecheck` | Revisan `scripts/` y `test/` como el resto |
| knip | Hay que declararle `principal.ts`, que se carga por su ruta |
| Cobertura | Solo mide `src/`: ni sube ni baja. En V1 se mide aparte, con el objetivo del 100 % de ramas en `fechas`, `decisiones`, `comprobar` y `aprobacion` |
| Mutación, jscpd | Solo miran `src/`. La duplicación del script se revisa a mano |
| `pre-push` | Los tests nuevos se suman a los que ya hay. **Borra la base local**: la carga local de validación se hace después |
| Build | Comprueba los tipos del script, pero no lo incluye en la aplicación |

## 3d. Errores
Los de la tabla de la spec. Todos terminan con un mensaje sin datos personales y un código de salida distinto de 0. Si `psql` pierde la conexión, el script no da la carga por hecha ni por fallida: remite a `comparar`.

## 4. Validación
- `npm run quality`, `typecheck`, `test:coverage`, `test:integration`, `build` y `test:e2e`; `snyk code test`.
- Revisión de privacidad: los nombres y apellidos del informe real no aparecen en los ficheros ni en los commits de la rama, ni en el issue. Se busca con las palabras leídas de la carpeta privada y se informa solo del número de coincidencias, porque algún apellido común puede estar ya en los ejemplos inventados.
- Manual, del usuario: U1 a U4 de `tasks.md`.

## 5. Trazabilidad
| RF | Cambio | Tests |
|---|---|---|
| RF-1, RF-27 | `principal`, `carpeta`, `leer-xlsx` | unit 2, 3 y 9 |
| RF-2, RF-6, RF-34 | `fichas`, `nombres` | unit 4 |
| RF-3, RF-33 | `textos`, `informe` | unit 4 y 8 |
| RF-4, RF-5, RF-38 | `fechas` | unit 1 |
| RF-7, RF-9, RF-31, RF-32, RF-41, RF-42 | `progenitores`, `parejas`, `textos` | unit 4 y 5 |
| RF-43, RF-44 | `deducir-apellidos`, `informe` | unit 5 y 8 |
| Cortes de nombre (confirmación, RF-13 y RF-17; Recogido en `spec.md` (RF-45)) | `proponer-cortes`, `decisiones`, `revision`, `informe` | `proponer-cortes`, unit 7 y 8 |
| RF-8, RF-39 | `parejas` | unit 5 |
| RF-10, RF-11, RF-22 | `comprobar` | unit 6, integración 4 |
| RF-12 | `informe` | unit 8 |
| RF-13 a RF-16, RF-36, RF-40 | `decisiones` | unit 7 |
| RF-16 (Excel cambiado), RF-17, RF-18 | `revision`, `aprobacion`, `principal` | unit 7 y 9, integración 3 |
| RF-19, RF-20, RF-21, RF-24, RF-35 | `carga` | integración 1 a 3 |
| RF-23 | `conexion`, `principal` | unit 9, U4 |
| RF-26 | ningún cambio | integración 5 |
| RF-28 | `principal`, `conexion` | unit 9 |
| RF-29, RF-37 | Excel ficticio | revisión de V1 |
| RF-30 | nota en la spec 002; el aviso no cambia | los que ya tiene el aviso |

## 6. Riesgos
- **R1. La deducción falla más de lo previsto.** Es el riesgo principal, y por eso el usuario ve sus vínculos en T2 y T3, antes de construir el resto. Si tras ajustar los márgenes quedan demasiadas dudas para revisarlas una a una, se para y se decide con él.
- **R2. Un vínculo «claro» equivocado.** Las reglas no lo detectan si las fechas encajan. El informe agrupa los vínculos por familia, para compararlos de un vistazo con el dibujo.
- **R3. El signo de «posible pareja» y las formas agrupadas** no estaban identificados con seguridad en el XML. El signo es la flecha negra (T2, 2027-01-02). Una forma que no se reconozca deja en duda lo que toque.
- **R4. Ajustar a ciegas.** Los fallos vistos en el Excel real solo llegan a los tests con nombres, fechas y posiciones inventados.
- **R5. Base local efímera.** Los tests de integración y los E2E la borran. La carpeta privada no se pierde: se repite la carga.
- **R6. Carga en producción.** Antes de cargar, el usuario lanza `comparar --produccion`, que no escribe: confirma la conexión, la cuenta y que el árbol está vacío.

## Documentación a actualizar al cerrar
- `spec.md`, `plan.md` y `tasks.md`.
- `docs/dependencies.md`, en el mismo commit que el lanzador (T1).
- `MEMORY.md`: estado de la carga y excepción del aviso, sin datos de la familia.
- El script queda en el repositorio, sin mantenimiento. Retirarlo es un cambio pequeño posterior, si el usuario lo pide.
