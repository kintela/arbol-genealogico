# Plan 004 — Registrar parejas
- **Spec:** [spec.md](spec.md) (Aprobada)
- **Issue:** #23
- **Estado:** Aprobada (2026-12-31)

## 1. Enfoque
Se amplía el módulo `arbol` sin cambiar su estructura (ADR 0001): una tabla nueva, sus reglas en `domain/` y en Postgres con los mismos casos de prueba, tres casos de uso para escribir, uno para leer y una sección nueva en la ficha.

Sin dependencias, variables de entorno ni ADR nuevos.

### 1.1 Lo que hay que saber antes de aprobar
| # | Qué | Consecuencia |
|---|---|---|
| A1 | **Cada pareja tiene su propio `id`, que pone siempre la base de datos** | Es lo que distingue una pareja de otra posterior entre las mismas personas (RF-39). `docs/modelo-dominio.md` no lo recoge: se añade al cerrar |
| A2 | **Las parejas se leen aparte del resto de la ficha** | Si fallan, la ficha se sigue viendo (RF-42 y RF-43). A cambio, abrir una ficha hace una lectura más de la base de datos |
| A3 | **Las cuatro migraciones llegan a producción antes que el código** | La versión publicada sigue funcionando: no lee la tabla nueva y las reglas nuevas solo actúan si hay parejas |
| A4 | **Supabase devuelve como máximo 1000 filas por tabla en cada consulta** (`max_rows`) | Un árbol con más de 1000 parejas no las enseñaría todas. Con 500 fichas no es realista, y Postgres seguiría comprobando las reglas sobre todas |

### 1.2 Base de datos: decisiones
| # | Decisión | Por qué | Alternativa descartada |
|---|---|---|---|
| P1 | Tabla `parejas` con clave `id`. Quien inserta no puede elegirlo: no tiene permiso sobre esa columna | RF-39: un `id` no se repite, así que cambiar o quitar una pareja ya borrada no encuentra ninguna fila y nunca toca la nueva | Clave (`persona_a_id`, `persona_b_id`), como en `filiaciones`: la pareja nueva sería idéntica a la anterior. Comparar `creada_en`: hace lo mismo que un `id`, con más riesgo de error |
| P2 | Se guarda con `persona_a_id < persona_b_id` y única por par. El trigger ordena las dos personas al insertar | (A,B) y (B,A) son la misma fila (RF-11), también con una petición directa (RF-31) | Dos filas por pareja: habría que mantenerlas iguales. Exigir el orden a quien escribe: rechazaría (Marta, Juan) |
| P3 | Las reglas van en un trigger `BEFORE`, que empieza por comprobar el rol y tomar el bloqueo del árbol, igual que en la spec 002 (P14 y P15) | La aplicación y una petición directa pasan por el mismo sitio. El bloqueo, con la misma clave que fichas y progenitores, resuelve RF-32 | Una función por operación: habría que proteger además la tabla |
| P4 | Permisos por columnas: insertar todo menos `id` y `creada_en`; cambiar solo `tipo`, `inicio` y `fin` | Mover una pareja de árbol o cambiar sus personas es imposible sin escribir código (RF-29) | Un trigger que lo rechace |
| P5 | RF-14 se añade al final de `validar_filiacion`, con `create or replace` en una migración nueva | Es el último motivo de su orden, y así el orden y la comprobación del rol siguen en un solo sitio | Otro trigger: en un alta van antes que RLS, así que tendría que repetir la comprobación del rol para no revelar datos |
| P6 | RF-19 y RF-38 van en un trigger nuevo de `personas`, `validar_vinculos_de_pareja` | Los triggers se ejecutan por orden alfabético: este va después de `validar_ficha` y de `validar_vinculos`, el orden de RF-45. En un cambio, RLS ya ha filtrado las filas | Rehacer `validar_vinculos`: mezclaría dos reglas distintas |

### 1.3 Aplicación: decisiones
| # | Decisión | Por qué | Alternativa descartada |
|---|---|---|---|
| P7 | El puerto tiene dos lecturas: `abrir`, la actual, y `abrirConParejas`, que lee todo en una consulta. La segunda la usan la sección de parejas y **todas** las escrituras | Lista y ficha no dependen de las parejas (A2), y cada decisión se toma sobre datos del mismo instante (P20 de la spec 002) | Una sola lectura con todo: un fallo en las parejas tumbaría la ficha entera, contra RF-43 |
| P8 | Un tipo `ArbolConParejas`, que es `Arbol` más `parejas`. Lo exigen las funciones que comprueban reglas de parejas | Si alguien decide sobre un árbol leído sin parejas, falla al compilar | `parejas` opcional en `Arbol`: olvidarse sería un error silencioso |
| P9 | Los avisos de RF-11, RF-23, RF-26 y RF-39 se guardan en `Parejas`, el componente que envuelve toda la sección, no en cada fila ni en cada formulario | Tras el rechazo se vuelve a pintar la lista: la fila o el formulario pueden desaparecer, y el aviso tiene que seguir | Guardarlo en la fila: se perdería con ella |
| P10 | Las acciones repintan (`revalidatePath`) también en estos rechazos: pareja repetida o que ya no existe, persona o ficha no disponible, árbol no disponible y rol sin permiso. **Con la sesión cerrada, no** | Es lo que pide RF-34. Sin sesión, repintar llevaría a iniciar sesión y se perdería lo escrito (002/RF-48) | Pedir los datos desde el navegador: otra vía de lectura para lo mismo |
| P11 | Al quitar se envían el `id` de la pareja y las dos personas | Hace falta para distinguir RF-22 (ya no son pareja: sin error) de RF-39 (hay otra nueva: se avisa) | Enviar solo el `id`: los dos casos serían iguales |
| P12 | La confirmación se muestra en la propia página: el foco pasa a «Cancelar», vuelve a «Quitar» si se cancela y va al título de la sección si se confirma | Se usa con teclado sin código adicional | `window.confirm`: no permite indicar que está en curso ni reintentar. `<dialog>` modal: más código para una pregunta |
| P13 | Los errores por campo son códigos de texto; el nombre de la persona a la que se refieren va aparte | El primer código acaba en Sentry cuando las dos capas no coinciden (`motivoDe`): un nombre ahí sería un dato personal | Un objeto con el motivo y el nombre juntos |

**Patrones:** puerto y adaptador, que ya existen. No hace falta ninguno más: los cuatro tipos de pareja no cambian el comportamiento, solo el texto.

**Value Objects (constitución, 5.6):**
- `ParejaId` es nuevo (señales 1 y 2: se valida en cada acción y se puede confundir con el de una persona).
- `inicio` y `fin` usan `FechaParcial`.
- `TipoDePareja` es una unión de cuatro literales con `leerTipoDePareja`, como `Rol`.
- El par inicio-fin no necesita uno propio: su única regla (RF-17) se comprueba en un solo sitio.

### 1.4 Carga del Excel (HU-13)
Queda fuera, pero el modelo ya la admite: el tipo `pareja` sin fechas, fichas sin datos y los mismos casos de uso y adaptadores, que reciben el cliente como parámetro. Un script sin sesión de usuario también pasa por los triggers, como ya ocurre con las fichas.

## 2. Cambios por fichero

### Base de datos (`supabase/`)
Cuatro migraciones, creadas con `npm run db:new`. No se edita ninguna anterior.

| Migración | Contenido |
|---|---|
| `crear_parejas` | Tabla, claves, permisos y RLS |
| `validar_parejas` | `privado.es_seguro_anterior(a, b)`, `privado.ascendientes(persona)` y el trigger `validar_pareja`, al insertar y al cambiar. Crea la colación `privado.alfabetico` para nombrar a las personas en el mismo orden que `orden.ts`, sin distinguir tildes ni mayúsculas (cambio del 2027-01-01, validación) |
| `parejas_y_progenitores` | `validar_filiacion`, con RF-14 al final (P5) |
| `parejas_y_fichas` | Trigger `validar_vinculos_de_pareja` (P6) |

Tabla `parejas`:

| Columna | Detalle |
|---|---|
| `id` | `uuid`, clave primaria, lo genera la base de datos |
| `arbol_id` | → `arboles`, borrado en cascada (RF-30) |
| `persona_a_id`, `persona_b_id` | Claves foráneas compuestas con `arbol_id` → `personas`, en cascada (RF-28). `check (persona_a_id < persona_b_id)` y única por par |
| `tipo` | `check` con `casados`, `separados`, `pareja_de_hecho`, `pareja` |
| `inicio`, `fin` | Texto, opcionales, como las fechas de las fichas |
| `creada_en` | La pone la base de datos |

`authenticated` puede leer, insertar, cambiar y borrar según P4, con RLS: leen los miembros; escriben Propietario y Editor. `anon` no tiene ningún permiso.

**La clave primaria no incluye `arbol_id` a propósito**: si lo hiciera, Supabase vería en `parejas` una segunda forma de unir `arboles` con `personas`, y la consulta de la versión publicada fallaría por ambigua. T1 lo comprueba.

Orden de comprobación en `validar_pareja`:
1. Rol, bloqueo del árbol y recorte de las fechas.
2. Solo al insertar: ficha no disponible, uno mismo, repetida, ascendiente y descendiente, no coincidieron en vida.
3. Tipo; inicio no válido o futuro; fin no válido o futuro; fin anterior al inicio; inicio que no encaja; fin que no encaja. Antes los nacimientos que las defunciones.

Cada rechazo lleva un código estable. Los que nombran a alguien llevan en `DETAIL` el `id` de esa persona, o los dos en RF-14. Al cambiar una pareja o una ficha basta con que el motivo sea uno de los que daría la aplicación (RF-31).

`seed.sql`: una tercera persona en «Familia Robles» y su pareja con Juan. Las dos fichas actuales son progenitor e hija.

### Compartido (`src/shared/`)
`FeatureBoundary` y `ErrorFallback` admiten un mensaje propio, conservando «Reintentar» (RF-43). El respaldo a medida que ya existe (`fallback`) no puede reintentar.

### Árbol (`src/features/arbol/`)
| Fichero | Contenido |
|---|---|
| `domain/pareja-id.ts` | `ParejaId` y `leerParejaId` |
| `domain/pareja.ts` | `Pareja`, `TipoDePareja`, `ArbolConParejas`, errores por campo y validación del tipo y las fechas |
| `domain/emparejar.ts` | Añadir, cambiar y quitar: qué se guarda o por qué no |
| `domain/parejas-de-ficha.ts` | Parejas ordenadas de una persona y a quién se le puede ofrecer |
| `domain/fecha-parcial.ts` | Recibe `leerFecha`, hoy privada en `persona.ts`: la necesitan las dos |
| `domain/filiacion.ts` | `ascendientesDe`, sacada de `creaCiclo`, y RF-14 |
| `domain/edicion.ts` | RF-19, RF-38 y RF-45 |
| `application/{ver-parejas,anadir-pareja,cambiar-pareja,quitar-pareja}.ts` | Nuevos |
| `application/aplicar.ts`, `ports/arbol-repository.ts` | P7 y tres escrituras: `anadir_pareja`, `cambiar_pareja`, `quitar_pareja` |
| `infrastructure/` | Las lecturas y escrituras en los dos adaptadores; `filas.ts` y `errores.ts` |
| `presentation/SeccionParejas.tsx` | Servidor: lee y monta `Parejas` |
| `presentation/Parejas.tsx` | Lista, aviso (P9) y alta |
| `presentation/FormularioPareja.tsx` | Añadir y cambiar; al cambiar no hay campo de persona |
| `presentation/QuitarPareja.tsx` | Confirmación (P12) |
| `presentation/textos-parejas.ts` | Mensajes y nombres de los tipos |
| `presentation/{SeccionFicha,Ficha,LimiteArbol}.tsx` | La ficha reserva un hueco para la sección, con su propia carga y su propio error |
| `presentation/{actions,entrada}.ts`, `composition.ts` | Tres acciones nuevas y su lectura del formulario |

Rutas: ninguna nueva.

Detalles que importan:
- «No se ha elegido a nadie» (RF-8) y «el id está mal formado» (RF-36) son casos distintos: `undefined` y `null`.
- El campo de persona empieza vacío, con la opción «Elige una persona».
- El botón es «Quitar a {nombre} como pareja», para distinguirlo del de los progenitores.

## Datos y seguridad
- **Reversión:** cada migración lleva en la cabecera el SQL que la deshace, en orden inverso. La primera borra las parejas: tras el primer uso real solo se corrige hacia delante.
- **Compatibilidad:** los datos existentes no cambian. Ver A3.
- **Orden al publicar:** si el código llegara antes que la base de datos, la ficha se vería sin parejas, pero **no se podría guardar nada en ningún árbol** (P7). Por eso `db:push` va antes del merge.
- **Previews:** usan la base de datos real, así que hasta el `db:push` muestran ese mismo fallo. Se prueba con `npm run dev:local`.

## 3. Orden de implementación
Tabla (T1) → reglas en el dominio (T2) y en Postgres (T3) → ver (T4), añadir (T5), cambiar (T6) y quitar (T7) → reglas al añadir un progenitor (T8) y al editar una ficha (T9) → E2E (T10).

Desde T4, cada tarea entrega algo que se puede probar en pantalla. Ninguna deja código sin usar: lo que aún no llama la aplicación lo ejercitan sus tests, que es lo que mira knip.

## 3a. Testear u observar
Fase actual: `mvp`.

| Pregunta | Respuesta |
|---|---|
| ¿Comportamiento conocido? | SÍ: 46 RF con ejemplos |
| ¿Coste de fallar alto? | SÍ: datos de una familia e integridad del árbol |
| ¿Requisito estable? | SÍ: lo necesitan el diagrama y la carga del Excel |
| ¿Simulable? | SÍ: Supabase local |

4 de 4: **TESTEAR.** `app-phase.json` no cambia.

| Métrica | Atributos | Pregunta |
|---|---|---|
| `arbol.rechazo` (existe) | `motivo`; en las parejas, además `operacion`: `anadir_pareja`, `cambiar_pareja` | ¿Qué regla rechaza más? |
| `arbol.ficha_no_disponible` (existe) | `paso`, con las tres operaciones nuevas | La misma |
| `arbol.desacuerdo` (existe) | `motivo` | ¿Rechaza Postgres algo que la aplicación acepta? |

Ningún atributo lleva el tipo de relación. El uso, los tipos y las fechas se miden con una consulta de totales que ejecuta el responsable (U3), como pide la spec.

## 3b. Lista de tests
Los valores son los de «Ejemplos por requisito».

**Mismos casos, dos capas (RNF-2).** `test/casos/parejas.ts` contiene solo datos: personas, vínculos, parejas, operación y resultado. Lo recorren un test unitario, contra el dominio, y uno de integración, contra las tablas. Al añadir una pareja o un progenitor, si el rechazo es por las personas, el motivo es exactamente el mismo; si es por los campos, Postgres da uno de los de la aplicación. Los casos de RF-14 se suman a `test/casos/progenitores.ts`.

**Unit (`test/unit/`)**
1. `domain`: id válido, en mayúsculas, vacío y mal formado; los cuatro tipos y uno desconocido; casos compartidos; varios errores a la vez; la entrada no se modifica.
2. `domain`: orden de las parejas y de los candidatos; RF-14 con varias parejas afectadas; RF-45 con varios motivos por campo.
3. `application`: orden de RF-33 y RF-36; rechazo simultáneo y desacuerdo; RF-22, RF-23 y RF-39.
4. `presentation/actions`: resultado, cuándo se repinta (P10), métricas y ausencia de datos personales.

**Integración de interfaz (`*.test.tsx`):** la sección con parejas, vacía, cargando y con fallo; Lector sin opciones; cada formulario en éxito, error, en curso, doble pulsación, sin sesión y fallo de red; confirmación con teclado; cada error asociado a su campo.

**Integración con Supabase local (`test/integration/`)**
1. `bd/aislamiento`: `parejas` en todos sus casos; no se elige el `id` ni se cambian árbol o personas; borrar una cuenta.
2. `bd/parejas`: casos compartidos; las dos personas en cualquier orden; varias filas en una petición; el rechazo no revela nada a quien no puede escribir.
3. `bd/concurrencia`: los tres ejemplos de RF-32, repetidos 20 veces.
4. `arbol/supabase-arbol-repository`: leer y escribir parejas; cada código traducido; una pareja recreada no se toca.

**E2E (Chromium).** Solo lo que depende del repintado real tras una acción:
1. Añadir, ver en las dos fichas, recargar, cambiar y quitar con confirmación.
2. RF-39: otra pestaña quita y vuelve a crear la pareja; el aviso sigue a la vista tras repintar.
3. RF-34: el rol pasa a Lector con el formulario abierto.
4. RF-36: la persona elegida desaparece y el resto del formulario se conserva.

## 3c. Errores
| Fallo | Tratamiento |
|---|---|
| Rechazos esperados | Resultado con código. No se reportan |
| No se pueden cargar las parejas | `LimiteArbol` propio de la sección, con su mensaje y «Reintentar» |
| Sin conexión al guardar o quitar | `useEnvio`, con los textos de RF-44 |
| Desacuerdo entre capas | `BusinessError("arbol.desacuerdo", motivo)`, como en la spec 002 |
| Datos corruptos | Las restricciones de la tabla los impiden. Si se lee un tipo, una fecha o un id no válidos, o una persona que no está en el árbol, `BusinessError("arbol.datos_corruptos", …)` |

`trail` usa los textos de la spec. `classifyError` no cambia.

## 4. Validación
- `npm run quality`, `typecheck`, `test:coverage`, `test:mutation`, `test:integration`, `build` y `test:e2e`; `snyk code test`.
- Manual, del usuario: la demostración de la spec, en local, con teclado, y en Safari y Firefox.

## 5. Trazabilidad
| RF | Cambio | Tests |
|---|---|---|
| RF-1 a RF-4, RF-42, RF-43 | `ver-parejas`, `parejas-de-ficha`, `SeccionParejas`, `Parejas`, `LimiteArbol` | unit 2, interfaz, E2E 1 |
| RF-5 a RF-9, RF-46 | `emparejar`, `pareja`, `anadir-pareja`, `FormularioPareja` | casos, unit 1 a 3, interfaz, E2E 1 |
| RF-10 a RF-13, RF-37 | `emparejar`, `validar_parejas` | casos, integración 2 |
| RF-14 | `filiacion`, `parejas_y_progenitores`, `AnadirProgenitor` | casos, unit 2, integración 2 y 3, interfaz |
| RF-15 a RF-18 | `pareja`, `validar_parejas` | casos, integración 2, interfaz |
| RF-19, RF-38, RF-45 | `edicion`, `parejas_y_fichas`, `FormularioPersona` | casos, unit 2, integración 2 y 3, interfaz |
| RF-20, RF-23, RF-24 | `cambiar-pareja`, `FormularioPareja` | unit 3, integración 4, interfaz, E2E 1 |
| RF-21, RF-22, RF-40 | `quitar-pareja`, `QuitarPareja` | unit 3, integración 4, interfaz, E2E 1 |
| RF-39 | P1, P9, P11 | unit 3, integración 4, E2E 2 |
| RF-25, RF-26, RF-27, RF-41 | `aplicar`, `SeccionParejas`, acciones | unit 3 y 4, interfaz, integración 1 |
| RF-28 | `emparejar`, claves compuestas | unit 3, integración 1 y 2 |
| RF-29, RF-30 | `crear_parejas` | integración 1 |
| RF-31 | Las tres migraciones de reglas, `errores.ts` | casos, integración 2 y 4 |
| RF-32 | Bloqueo por árbol | integración 3 |
| RF-33 | `emparejar`, `aplicar` | casos, unit 3 |
| RF-34, RF-36 | P9, P10, `FormularioPareja` | unit 3 y 4, interfaz, E2E 3 y 4 |
| RF-35, RF-44 | `useEnvio` | interfaz |

## 6. Riesgos y marcha atrás
- **R1. Repintar sin perder lo escrito.** RF-34 depende de que Next conserve el estado del formulario al repintar tras una acción. Su guía lo garantiza para `router.refresh()`. T5 lo comprueba en local; si no se cumple, se para y se revisa P10.
- **R2. Dos lecturas por ficha.** Entre una y otra puede cambiar el rol o el árbol. Cada una comprueba el acceso por su cuenta, y las escrituras vuelven a leerlo todo.
- **R3. Rehacer `validar_filiacion`.** Afecta a una función en producción. Los casos de progenitores de la spec 002 tienen que seguir en verde sin cambios.
- **Marcha atrás:** revertir el merge deja la versión actual, que funciona con el esquema nuevo. Si ya hay parejas, sus reglas siguen activas: una ficha o un progenitor que las incumpla se rechaza con el mensaje de fallo de conexión, porque esa versión no conoce los motivos nuevos.

## Documentación a actualizar al cerrar
- `spec.md`, `plan.md` y `tasks.md`.
- `docs/modelo-dominio.md`: el `id` de `Pareja` (A1).
- `MEMORY.md`: función, modelo de datos, Value Object nuevo y límite de A4.
