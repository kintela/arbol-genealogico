# Tareas — 005 Importar el Excel Martínez
- **Plan:** [plan.md](plan.md)
- **Issue:** #24
- **Estado:** Aprobada

Reglas comunes:
- Cada tarea sigue el ciclo Rojo-Verde-Refactor, un test cada vez. Los valores están en «Ejemplos por requisito» de la spec.
- **Al acabar cada tarea se para** y se espera el visto bueno del usuario.
- «En verde» incluye siempre `npm test`, `npm run typecheck` y `npm run quality`. T6 añade `npm run test:integration`, que necesita Docker.
- **Ningún dato real** en ficheros del repositorio, commits, issue ni en estas notas: solo recuentos. Lo que falle con el Excel real se reproduce en los tests con nombres, fechas y posiciones inventados.
- Los agentes no ejecutan `aprobar` ni nada con `--produccion`, y no tocan la base de datos remota.
- Rutas: el código está en `scripts/importar-excel/`; los tests, en `test/unit/scripts/importar-excel/`.

## Ver el informe cuanto antes

- [x] T1 — Leer el Excel y dar el primer informe · Plan: P1, P2, P3, P6, 2.1, R3 · RF: RF-1 a RF-6, RF-12, RF-27, RF-28, RF-33, RF-34, RF-38
  - Ficheros: `scripts/importar-excel.mjs`, `{principal,carpeta,leer-xlsx,hoja,fechas,fichas,textos,informe}.ts`, `test/utils/excel-ficticio.ts` y sus tests, `package.json`, `knip.json`, `docs/dependencies.md`
  - Tests (en orden):
    1. Fechas: completa, con cada separador → `00` → parcial → nacimiento y defunción juntos → celdas numéricas → cada caso dudoso.
    2. Carpeta o Excel dentro del repositorio, también con un enlace simbólico: no se escribe nada.
    3. Lector: una ficha → listado, celdas, líneas, llaves y recuadros → fichero que no es un Excel o sin una pestaña.
    4. Listado y dibujo: coinciden, difieren, falta uno.
    5. Celdas: leyenda e índice ignorados y enumerados; el resto, con su tipo o sin clasificar.
    6. Informe: recuentos, dudas y avisos; un nombre con `<b>` se ve como texto.
    7. La terminal no muestra nombres ni fechas, tampoco al fallar.
  - Nota: todavía sin vínculos. Las personas escritas como texto salen sin clasificar hasta T3.
  - Hecho cuando: esos tests están en verde y **el informe del Excel real** da los recuentos de la spec: 385 fichas, 166 recuadros vacíos y 383 filas unidas a su ficha. El usuario lo abre.
  - Validación (2027-01-02): `npm test` (1483), `typecheck`, `quality` y `snyk code test` (0 hallazgos) en verde. Informe real: 385 fichas, 166 recuadros vacíos y 383 de 383 filas unidas; 1 duda de diferencia, 8 de fecha, 16 textos sin clasificar y 23 avisos; 53 fichas toman el nombre completo del dibujo. Falta que el usuario lo abra.
  - Cambio pedido y aprobado por el usuario, recogido en la spec (RF-2, 2027-01-02, issue #24): si el dibujo añade apellidos a lo que pone el listado, se toma el nombre completo del dibujo sin duda. El informe cuenta y marca esas fichas, y dice en columna propia dónde mirar (fila y columna de la 1.ª pestaña).
  - Visto en la hoja real, recogido en la spec (RF-4, RF-32 y RF-33): las 2 fichas que no están en el listado son ejemplos de la leyenda, no personas, y 1 recuadro vacío es también de la leyenda (quedan 165). La cabecera se reconoce por la flecha doble que la separa del árbol. En algunas filas del listado la fecha de nacimiento venía detrás de los apellidos: se separa al leer.

- [x] T2 — Parejas, con su tipo y sus fechas · Plan: 2.2 (1), márgenes, R1 · RF: RF-7, RF-8, RF-9, RF-31, RF-39
  - Ficheros: `{parejas,margenes,textos,informe}.ts` y sus tests
  - Tests (en orden):
    1. Dos fichas unidas por una línea, sin anotación: pareja clara, sin fechas.
    2. Cada anotación de la tabla, con y sin fecha debajo; «por poderes».
    3. Cada señal que falla por separado: papel, color, otra candidata, signo de posible pareja.
    4. Anotación repetida, contradictoria, sin dueño o no reconocida.
    5. Una línea que pasa por un recuadro vacío: aviso.
  - Hecho cuando: esos tests están en verde y el informe real muestra las parejas claras y las dudosas. Se da el número de cada una y el de anotaciones sin asignar. El usuario revisa una muestra frente al dibujo.
  - Validación (2027-01-02): `npm test` (1531), `typecheck`, `quality`, `test:coverage` y `snyk code test` (0 hallazgos) en verde. Informe real: 100 parejas claras y 22 dudosas, 0 anotaciones sin asignar, 83 líneas ignoradas por ir a un recuadro vacío y 0 líneas que atraviesen uno. Muestra comprobada contra las celdas y las posiciones de la hoja. Falta que el usuario revise una muestra frente al dibujo.
  - Reglas aprobadas por el usuario el 2027-01-02, recogidas en la spec (RF-8, RF-9 y RF-31, issue #24): una línea de cualquier color entre una ficha y un recuadro vacío se ignora (ni pareja ni duda); entre dos fichas, si hay texto manda el texto sea cual sea el color; sin texto, la línea negra es duda y la roja es «pareja» sin fechas. La cabecera no son personas ni parejas.
  - Ajustes con la hoja real: el margen entre el extremo de la línea y la ficha pasa de 1 a 3 filas de anclaje; la anotación parte la línea en dos tramos; solo unen parejas los tramos con dos puntas; un texto desconocido o una fecha suelta solo cuentan como de la pareja si están en el hueco de la línea.

- [x] T3 — Progenitores y personas escritas como texto · Plan: 2.2 (2 a 4), R1, R2 · RF: RF-7, RF-9, RF-32
  - Ficheros: `{progenitores,textos,margenes,informe}.ts` y sus tests
  - Tests (en orden):
    1. Pareja, flecha, llave y dos hijos: vínculos claros con los dos.
    2. Hijo único, con flecha y sin llave; llave que sale de una sola persona.
    3. Llave que puede salir de dos parejas, hijo en dos llaves, llave sin origen: duda, con alternativas.
    4. Persona en texto: solo nombre; nombre, apellidos y fecha en celdas contiguas; dentro de una llave.
    5. El informe agrupa los vínculos por familia.
  - Hecho cuando: esos tests están en verde y el informe real muestra las familias completas. El usuario lo compara con el dibujo y dice qué se deduce mal: **se corrige aquí, antes de seguir** (U1).
  - Validación (2027-01-02): `npm test`, `typecheck`, `quality` y `snyk code test` (0 hallazgos) en verde. Informe real: 107 familias, 538 vínculos de progenitor claros y 8 dudosos, 14 personas escritas en celdas, 0 textos sin clasificar y 12 llaves sin hijos (solo recuadros vacíos). Parejas: 103 claras y 19 dudosas. Falta que el usuario compare las familias con el dibujo (U1).

## Revisar

- [x] T4 — Comprobar el conjunto con las reglas de la aplicación · Plan: 2.3 · RF: RF-10, RF-11, RF-22
  - Ficheros: `{comprobar,informe}.ts` y sus tests
  - Tests (en orden):
    1. Cónyuge sin pareja; familiar directo sin progenitores, dentro y fuera de la primera generación; posible persona repetida.
    2. Un rechazo por cada regla: ficha, tercer progenitor, ciclo, 12 años, ascendiente y descendiente, no coincidieron en vida, fechas de la relación.
    3. 500 y 501 fichas.
  - Hecho cuando: esos tests están en verde, no hay ninguna regla del árbol copiada en el script y el informe real da el número de dudas por motivo.
  - Validación (2027-01-02): `npm test` (1604), `typecheck`, `quality`, `test:coverage` y `snyk code test` (0 hallazgos) en verde. Informe real: 1 incumplimiento que bloquea (no coincidieron en vida) y 8 señales para revisar (7 familiares directos sin progenitores, 1 posible persona repetida y 0 cónyuges sin pareja). Falta el visto bueno del usuario.
  - Cambio pedido por el usuario (2027-01-02, issue #24), antes de T5: quien no tiene apellidos los recibe de sus dos progenitores claros (de un hermano, por saber quién es el padre o separando los que ya estaban en el nombre); nunca se cambian los que hay. Ficheros: `{deducir-apellidos,apellidos,informe,principal}.ts`. Informe real: 137 deducidos (129 ya en el nombre, 8 por un hermano, 0 por padre y madre) y 98 sin deducir (75 sin progenitores, 1 con un solo progenitor, 1 con progenitores dudosos y 21 con apellidos en el nombre que no cuadran). **Recogido en `spec.md` (RF-45) (RF-6 y RF-32).**
  - Separar nombre y apellidos por las líneas del texto de la ficha (pedido el 2027-01-02): **no implementado**, porque las 98 fichas pendientes traen el nombre en una sola línea. El informe sí lista 97 en «Nombres sin separar» (la otra es de una sola palabra). Pendiente de que el usuario elija otro criterio.
  - Criterio aprobado después (2027-01-02): proponer el corte con los apellidos ya conocidos en otras fichas (`proponer-cortes.ts`). Informe real: 89 cortes propuestos y 8 nombres sin poder proponer. Los cortes los confirmó el usuario después (ver «Correcciones de la validación»).

- [x] T5 — Decisiones y aprobación · Plan: P7, P8, P9, 1.3 · RF: RF-13 a RF-18, RF-36, RF-40
  - Ficheros: `{decisiones,aprobacion,principal,informe}.ts` y sus tests
  - Tests (en orden):
    1. Aceptar, corregir, omitir, añadir un vínculo, ignorar un texto y «está bien así».
    2. Omitir una ficha omite sus vínculos y los enumera.
    3. Aceptar un incumplimiento de reglas: no se admite.
    4. Línea que no se entiende, repetida o sobre algo que no existe; añadir una persona en un recuadro vacío: no se aplica ninguna.
    5. Regenerar conserva lo escrito y añade solo lo pendiente; Excel cambiado: se detiene.
    6. Aprobar: con dudas pendientes, sin terminal interactiva, y con las dos preguntas.
    7. Un cambio posterior en el contenido o en los vínculos claros anula la aprobación.
  - Hecho cuando: esos tests están en verde y el usuario tiene su `decisiones.txt` real con las dudas por responder (U2).
  - Validación (2027-01-02): `npm test` (1690), `typecheck`, `quality`, `test:coverage` y `snyk code test` (0 hallazgos) en verde. `decisiones.txt` real rellenado con las respuestas que el usuario dio en el chat (carga única autorizada). Informe real: 0 dudas pendientes, 0 bloqueos y 23 avisos; se cargarían 396 fichas, 543 progenitores y 122 parejas; omitidos 1 ficha, 4 progenitores y 3 parejas. `aprobar` no se ha ejecutado: es del usuario.
  - Ficheros añadidos a los previstos: `aplicar.ts` (poner lo decidido sobre lo propuesto) y `revision.ts` (la revisión entera). La clave de una pareja es `pareja:F4+F7` en todas partes.
  - Al cambiar los progenitores, uno de los 89 cortes pasó a deducirse de los progenitores y apareció otro nuevo, que el usuario confirmó aparte.

## Cargar

- [x] T6 — Cargar y comparar, en local y con el paso a producción preparado · Plan: A1, A2, P4, P5, P9, 2.4, 3, R6 · RF: RF-17 a RF-21, RF-23, RF-24, RF-26, RF-28, RF-35
  - Ficheros: `{carga,conexion,principal}.ts`, `test/integration/scripts/importar-excel.test.ts` y sus tests
  - Tests (en orden):
    1. Tres personas, dos progenitores y una pareja; la comparación coincide.
    2. Homónimos sin fecha: en el orden del listado, y los de texto después.
    3. Rechazo en el último vínculo: el árbol queda vacío y la terminal da solo código y referencia.
    4. Sin árbol, de otra cuenta, con otro nombre, no vacío; repetir la carga.
    5. 500 fichas.
    6. Dato cambiado después en la aplicación: la comparación lo señala.
    7. Su Propietaria lee y edita; otra cuenta no ve nada.
    8. Sin aprobación, o con una que ya no vale: se rechaza.
    9. `--produccion`: sin terminal interactiva se rechaza, con otro nombre se cancela y la contraseña no aparece en los argumentos.
    10. Conexión perdida: remite a comparar.
  - Hecho cuando: esos tests están en verde con el Excel ficticio. Ningún agente ha conectado con producción.
  - Validación (2027-01-02): `npm test` (1710), `test:integration` (439), `typecheck`, `quality`, `test:coverage`, `build` y `snyk code test` (0 hallazgos) en verde. La orden real, contra la base local y con datos ficticios: comparar en vacío, cargar, repetir (rechazada) y comparar. Ningún agente ha conectado con producción ni ha cargado datos reales. La aprobación real ya guardada sigue valiendo. (Ya no: tras las correcciones de la validación hay que volver a ejecutar «aprobar».)
  - Decidido al implementar (revisado en las correcciones de la validación): `cargar` no recibe el Excel, pero la aprobación guarda su ruta y las huellas de su contenido y del de `decisiones.txt`; si cambia cualquiera de los dos, o `aprobacion.json` está retocado, se detiene (RF-16 y RF-18). El texto de un fallo de la base de datos va a `error-de-carga.txt`, en la carpeta privada.

## Correcciones de la validación
- [x] C1 — Correcciones de la validación (2027-01-02, issue #24) · RF: RF-13, RF-16 a RF-19, RF-24, RF-28, RF-36
  - Los datos de la carga entran por `COPY`: antes quedaban literales en `pg_stat_statements`.
  - Cada corte de nombre necesita decisión (`corte:F90`); sin ella no se aprueba. **Recogido en `spec.md` (RF-45).** En el `decisiones.txt` real se añadieron los 89 confirmados por el usuario.
  - La aprobación cubre el contenido del Excel y de `decisiones.txt` y todos sus campos; `informe` aparta la caducada.
  - `repetida:` admite tres o más fichas; la carga cuenta lo guardado antes de confirmar y las diferencias dan código de salida distinto de 0.
  - Validación: `npm test`, `test:integration`, `typecheck`, `quality`, `build` y `snyk code test` en verde; 100 % de ramas en `fechas`, `decisiones`, `comprobar` y `aprobacion`.

## Validación
- [x] V1 — Comprobaciones automáticas: las del apartado 4 del plan, la cobertura del script medida aparte y la revisión de privacidad; diff revisado, sin secretos.
  - Hecho el 2027-01-02: `npm test` (1752), integración, `typecheck`, `quality`, `build`, E2E (26) y `snyk code test` (0). Segunda revisión: APROBADO. Sin fechas ni nombres completos reales en los ficheros de la rama ni en el issue.
  - Hecho cuando: todo está en verde, cada RF tiene su test señalado y no hay datos de la familia en la rama ni en el issue.
- [x] V2 — Documentación del apartado final del plan.
  - Hecho el 2027-01-02: spec, plan y tareas, `docs/dependencies.md` y `MEMORY.md`. U3: el usuario cargó y revisó en local; recuentos comprobados contra lo aprobado.
  - Hecho cuando: describe lo implementado, sin datos de la familia.

## Tareas del usuario
Los agentes no las hacen.

- [x] U1 — Tras T3, compara las familias del informe con el dibujo y di qué está mal deducido.
- [x] U2 — Tras T5, responde las dudas en `decisiones.txt`, regenera el informe hasta que no quede ninguna y ejecuta `aprobar`.
  - Hecho cuando: existe la aprobación.
- [x] U3 — Carga en local, **después de V1**, porque los tests borran la base local. Con `npm run dev:local`, registra una cuenta (el correo llega a http://127.0.0.1:54324), crea «LosMartinez» vacío, ejecuta `cargar` y revísalo. Repite `cargar` y comprueba que se rechaza.
  - Hecho cuando: la comparación coincide y das el visto bueno.
  - Si algo está mal: corrige las decisiones, aprueba otra vez, vacía la base local con `npm run db:reset` y repite.
- [ ] U4 — Carga en producción, en este orden:
  1. Borra tu árbol de pruebas desde el panel de Supabase y crea «LosMartinez» vacío en la aplicación.
  2. Ten a mano la cadena *Session pooler* y la contraseña de la base de datos.
  3. `npm run excel -- comparar "<carpeta>" --produccion`: tiene que decir que el árbol existe y está vacío.
  4. `npm run excel -- cargar "<carpeta>" --produccion`.
  5. Abre varias fichas de distintas ramas.
  - Hecho cuando: la comparación coincide. No hay `db:push`, y no depende de publicar otra versión.
