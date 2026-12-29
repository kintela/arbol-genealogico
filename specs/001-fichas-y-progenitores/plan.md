# Plan 001 — Fichas de personas y progenitores
- **Spec:** [spec.md](spec.md) (Aprobada)
- **Issue:** #13
- **Estado:** Aprobada, incluido el cambio del 2026-12-29 (RF-34 y RF-35, apartado 7).

## 1. Enfoque
Módulo nuevo `src/features/arbol` con las cuatro capas del ADR 0001. Todas las reglas son funciones puras en `domain/`. Los casos de uso las aplican a través de un puerto, y un adaptador guarda el árbol en la memoria del servidor. La interfaz son Server Components que leen y formularios de cliente que llaman a Server Actions.

No hay dependencias, tablas ni variables de entorno nuevas.

### 1.1 Decisiones

| # | Decisión | Por qué | Alternativa descartada |
|---|---|---|---|
| P1 | El puerto `ArbolRepository` tiene dos métodos: `leer(): Promise<Arbol>` y `actualizar<T>(cambio: (arbol: Arbol) => Cambio<T>): Promise<T>`, donde `Cambio<T>` es `{ arbol: Arbol; resultado: T }` | La lectura, la regla y la escritura van juntas, así que dos peticiones simultáneas no pueden saltarse el tope ni el máximo de progenitores (RF-18). Cumple el «todo o nada» del ADR con un único método | Un `guardarFiliacion` después de leer: entre el `await` de lectura y el de escritura se cuela otra petición |
| P2 | El estado se guarda en `globalThis`, bajo una clave propia, y solo el dato (`{ arbol }`), no el repositorio | En desarrollo, la recarga vuelve a evaluar los módulos, y las páginas y las acciones pueden ir en bundles distintos. `globalThis` es común a todo el proceso. Al guardar solo el dato, tras una recarga se usa el código nuevo | Una variable de módulo: pierde o duplica los datos en esos casos |
| P3 | Las acciones nunca usan `redirect()` ni `notFound()`: devuelven un resultado y el cliente navega | Las dos funcionan lanzando un error, que capturarían `FeatureBoundary` y el `try/catch` que detecta el fallo de red | `redirect()` en la acción |
| P4 | Una ficha inexistente muestra «no disponible» con respuesta 200 | Mismo motivo que P3; además la ficha llega en streaming, con la respuesta ya empezada | `notFound()` |
| P5 | Las lecturas llaman a `await io()` (`next/cache`) en `composition.ts` y van dentro de `<Suspense>` | El proyecto tiene `cacheComponents: true`: una lectura en memoria termina durante el build y dejaría la lista congelada en el HTML estático. El `fallback` es el estado de carga | `export const dynamic`: no es compatible con Cache Components. `connection()`: la guía de Next prefiere `io()` |
| P6 | Tras cada cambio guardado, la acción llama a `revalidatePath("/", "layout")` | Vacía la caché del navegador: ni la lista ni otra ficha muestran datos antiguos al volver atrás | `refresh()`: solo actualiza la ruta actual |
| P7 | Los formularios usan `onSubmit` con `useTransition`, a través del hook `useEnvio` | React vacía los formularios que usan `action` al terminar, y RF-24 pide conservar lo escrito. Lo usan tres formularios | `useActionState` con `action`: obliga a devolver y volver a pintar todos los valores |
| P8 | `id` y «hoy» entran por parámetro. `composition.ts` pasa `crypto.randomUUID()` y la fecha de Madrid | El ADR prohíbe que el núcleo lea el reloj o genere aleatorios. Un UUID no se repite tras reiniciar ni entre copias (RF-33) | Un contador: se repite al reiniciar |
| P9 | Las fechas se guardan como texto ISO parcial y se comparan por su primer y último día posibles | Es el formato de `docs/modelo-dominio.md`. Con años de cuatro cifras, el orden del texto es el orden cronológico | `Date`: inventa el mes y el día que faltan, y trata mal los años 1 a 99 |
| P10 | `/` pasa a ser la lista y sustituye a la portada de plantilla | Hoy `/` es la página de ejemplo de Next. Es la única funcionalidad de la app | `/personas` con una portada aparte: una página sin contenido |

### 1.2 Diseño y patrones
- **Puerto y adaptador:** la señal es que hay reglas que aislar de una tecnología que va a cambiar.
- Nada más: los motivos de rechazo son seis comprobaciones en orden [Cambio 2026-12-29: antes cinco] dentro de una función, no hace falta Strategy. Los códigos se convierten en texto con un `Record`.
- **Paso a Supabase:** `actualizar` se podrá implementar leyendo el árbol con su versión, aplicando la función y guardando la diferencia con una función de PostgreSQL que rechace una versión antigua. Por eso la función debe ser pura: puede ejecutarse más de una vez. Ese diseño se decide en la spec de persistencia, y allí puede cambiar el puerto.

## 2. Cambios por fichero

### Dominio (`src/features/arbol/domain/`)
| Fichero | Contenido |
|---|---|
| `fecha-parcial.ts` | `FechaParcial` (texto validado), `esFechaParcial`, `primerDia`, `ultimoDia`, `anioDe`, `esSeguroAnterior(a, b)` = `ultimoDia(a) < primerDia(b)`, `fechaEnMadrid(ahora: Date)`. Los días de cada mes y los bisiestos se calculan sin `Date` |
| `persona.ts` | `Persona`, `EntradaPersona`, `DatosPersona`, códigos de error por campo y `validarPersona(entrada, hoy)`, que recorta los espacios y devuelve los datos o todos los errores |
| `arbol.ts` | `Arbol` (`personas` y `filiaciones`, de solo lectura), `Filiacion`, `Cambio<T>`, `ARBOL_VACIO`, `MAX_PERSONAS`, `anadirPersona`, `editarPersona` |
| `filiacion.ts` | `progenitoresDe`, `creaCiclo`, `anadirProgenitor`, `quitarProgenitor` y los motivos de rechazo, en el orden de RF-31 |
| `orden.ts` | `ordenarPersonas`, con `Intl.Collator("es", { sensitivity: "base" })`. El orden de creación es la posición en `personas` |
| `ficha.ts` | `componerFicha(arbol, id)`: persona, progenitores, candidatos y si se puede añadir otro [Cambio 2026-12-29: sin avisos de fechas] |
| `edicion.ts` | [Cambio 2026-12-29] `editarFicha`: une los errores de los campos y la regla de los 12 años (P12) |

Un rechazo devuelve el mismo árbol, sin copiarlo, y el motivo. La regla de los 12 años está en 7.1 [Cambio 2026-12-29: sustituye al aviso de RF-13].

### Aplicación (`application/`)
| Fichero | Contenido |
|---|---|
| `ports/arbol-repository.ts` | El puerto de P1 |
| `listar-personas.ts`, `ver-ficha.ts` | Lectura. `verFicha` devuelve `null` si no existe |
| `crear-persona.ts` | Valida los campos y después aplica el cambio con `actualizar` |
| `editar-persona.ts` | [Cambio 2026-12-29] Llama a `editarFicha` dentro de `actualizar` |
| `anadir-progenitor.ts`, `quitar-progenitor.ts` | Aplican la regla con `actualizar` |

### Infraestructura y composición
| Fichero | Contenido |
|---|---|
| `infrastructure/in-memory-arbol-repository.ts` | `createInMemoryArbolRepository(almacen?)`: sin parámetro crea un árbol vacío propio (tests). `actualizar` no tiene ningún `await` entre leer y escribir. `almacenCompartido()` devuelve el de `globalThis`, tipado con `declare global` y sin `any` |
| `composition.ts` | Conecta los seis casos de uso con el almacén compartido, el reloj y los UUID. Solo se importa desde `actions.ts` y los componentes de servidor |

### Presentación (`presentation/`)
| Fichero | Tipo | Contenido |
|---|---|---|
| `actions.ts` | servidor | `crearPersonaAction`, `editarPersonaAction`, `anadirProgenitorAction`, `quitarProgenitorAction` |
| `entrada.ts` | puro | Lee el `FormData`: lo que falte o no sea texto cuenta como vacío |
| `textos.ts` | puro | Mensajes de los códigos, `formatearFecha` («12 de marzo de 1867», «marzo de 1867», «1867») y `formatearAnios` («1867–1940», «n. 1867», «† 1940») |
| `hooks/useEnvio.ts` | cliente | Envío en curso, bloqueo del doble envío y captura del fallo de red |
| `LimiteArbol.tsx` | cliente | `FeatureBoundary` cuyo «Reintentar» vuelve a pedir los datos |
| `AvisoTemporal.tsx` | servidor | La advertencia de RF-15 |
| `SeccionLista.tsx`, `SeccionFicha.tsx`, `SeccionEdicion.tsx` | servidor, `async` | Piden los datos y montan el componente que los pinta. No se prueban en jsdom, por eso no llevan lógica |
| `ListaPersonas.tsx`, `Ficha.tsx`, `FichaNoDisponible.tsx` | servidor | Pintan los datos que reciben |
| `FormularioPersona.tsx`, `AnadirProgenitor.tsx`, `QuitarProgenitor.tsx` | cliente | Formularios |

Detalles de los formularios:
- Usan `aria-required` y `noValidate`, sin `required` ni `maxLength`, para que los errores sean siempre los del servidor.
- Cada error se une a su campo con `aria-invalid` y `aria-describedby`, y se anuncia.
- Los `id` se crean con `useId`: Next conserva ocultas en el DOM las páginas anteriores.
- Al crear una ficha, el formulario se vacía antes de navegar, por el mismo motivo.
- El selector es un `<select>` nativo.

### Rutas (`src/app/`)
| Fichero | Contenido |
|---|---|
| `(arbol)/layout.tsx` | `AvisoTemporal` y el contenido, para que esté en todas las pantallas |
| `(arbol)/page.tsx` | `/`: lista |
| `(arbol)/personas/nueva/page.tsx` | Ficha nueva |
| `(arbol)/personas/[id]/page.tsx` | Ficha con progenitores |
| `(arbol)/personas/[id]/editar/page.tsx` | Edición |
| `page.tsx` | Se elimina: es la portada de plantilla |
| `layout.tsx` | `lang="es"`, título y descripción |

Cada página es síncrona y contiene `<main>`, `LimiteArbol` y `<Suspense>` con su texto de carga.

### Compartido
| Fichero | Contenido |
|---|---|
| `src/shared/components/FeatureBoundary.tsx` | Propiedad opcional `onRetry`. Al reintentar, la ejecuta y limpia el error en la misma transición. Hoy solo repite el pintado, y eso no recupera un error de un Server Component. Sin la propiedad se comporta igual que ahora |

### Tests existentes que cambian
- `test/unit/home.test.tsx`: se elimina. Prueba la plantilla, y la página nueva tiene un componente `async` que jsdom no pinta. La sustituyen los tests de `ListaPersonas` y `e2e/home.spec.ts`.
- `e2e/home.spec.ts` y `HomePage`: se mantienen y comprueban también la advertencia y el enlace para crear una ficha.
- `e2e/visual/home.spec.ts` y sus dos imágenes: se sustituyen por `e2e/visual/formulario.spec.ts`. El contenido de la lista depende de los otros tests, que se ejecutan en paralelo contra la misma memoria; el formulario vacío es estable.

## Datos y seguridad
- Sin base de datos ni secretos. Las excepciones a la constitución son las aprobadas en la spec.
- Las acciones son públicas: tratan toda la entrada como no fiable y devuelven solo códigos y el `id`, nunca el texto recibido. [Cambio 2026-12-29] Excepción: el rechazo de RF-35 devuelve también el nombre y los apellidos guardados de las dos personas, que ya son visibles en la lista.
- React muestra los textos escapados (RF-27). No se usa `dangerouslySetInnerHTML`.
- Los mensajes de error y las métricas no incluyen nombres, fechas ni identificadores.

## 3. Orden de implementación
Dominio (fechas, persona, árbol, vínculos y ficha) → casos de uso y memoria → acciones → lista → formulario → ficha → rutas y E2E. Hasta el último paso hay código sin usar, así que `npm run quality` completo se exige al final. En cada tarea se ejecutan `npm run lint`, `npm run typecheck` y sus tests.

## 3a. Testear u observar
Fase actual: `mvp`.

| Pregunta | Respuesta |
|---|---|
| ¿Comportamiento conocido? | SÍ: 34 RF vigentes con ejemplos exactos |
| ¿Coste de fallar alto? | SÍ: son las reglas de integridad del árbol |
| ¿Requisito estable? | SÍ: las reglas siguen iguales al pasar a Supabase |
| ¿Simulable? | SÍ: funciones puras y repositorio en memoria |

4 de 4: **TESTEAR**. `app-phase.json` no cambia. `domain/` y `application/` van al 100 %.

Métricas, siempre desde el servidor:

| Métrica | Atributos | Pregunta |
|---|---|---|
| `trackFeatureUsed("arbol")` | `pantalla`: `lista` | ¿La visita se queda en la lista? |
| `arbol.ficha_guardada` | `operacion`: `crear`, `editar` | ¿Se crean fichas? |
| `arbol.ficha_abierta` | — [Cambio 2026-12-29: se retira `aviso_fechas`] | ¿La visita pasa de la lista? |
| `arbol.progenitor_anadido` | — | ¿Se definen progenitores? |
| `arbol.rechazo` | `motivo`: código, con el campo si es de una ficha. [Cambio 2026-12-29] `edad_minima` al añadir y `nacimiento.edad_minima` al editar | ¿Qué regla rechaza más? ¿Y la de los 12 años, en cada caso? |
| `arbol.ficha_no_disponible` | `paso`: `abrir`, `guardar`, `anadir`, `quitar` | ¿Conviene adelantar Supabase? |

## 3b. Lista de tests
[Cambio 2026-12-29] Los casos de RF-13 (unit 6 e integración 5, «dos avisos con nombre») se retiran. Los nuevos están en 7.4.

Los casos y valores son los de «Ejemplos por requisito» de la spec. Aquí van el orden y lo que se añade. Rutas dentro de `test/unit/features/arbol/`.

**Unit (`*.node.test.ts`)**
1. `domain/fecha-parcial`: los tres formatos; `1867-13`, `1867-00`, `1867-04-31`, `0000`, `0001`, `marzo 1867`, `1867-3`, vacío; 29 de febrero en 1867, 1868, 1900 y 2000; primer y último día de año, de mes y de febrero bisiesto; `esSeguroAnterior` en la frontera; Madrid en invierno (23:30 UTC ya es el día siguiente) y en verano (22:30 UTC también).
2. `domain/persona`: solo nombre; recorte de espacios; nombre vacío o con solo espacios; 100 y 101 caracteres en los dos campos; RF-19 y RF-20 completos; tres errores a la vez; un solo motivo por campo y en su orden; no se comparan las fechas si una no es válida.
3. `domain/arbol`: añadir a un árbol vacío y a otro con personas; 499 y 500; editar con 500; editar conserva vínculos y posición; editar una ficha inexistente; no se muta la entrada.
4. `domain/orden`: los ejemplos de RF-22; mayúsculas y tildes; sin apellidos al final; `1867` y `1867-01` empatan y decide la creación.
5. `domain/filiacion`: primer y segundo progenitor; tercero; uno mismo; repetido; ciclo directo y de tres niveles; antepasado común; inexistente (hijo y progenitor); precedencia de RF-31; quitar, quitar lo ya quitado y quitar con el hijo inexistente.
6. `domain/ficha`: ficha inexistente; progenitores; todos los casos de RF-13; candidatos de RF-28 con sus descendientes; RF-29 y RF-30.
7. `application/*`, con `createInMemoryArbolRepository()`: cada caso de uso en éxito y en rechazo; un rechazo no cambia lo guardado; última edición (RF-26); dos altas a la vez con 499 fichas; Eva y Juan a la vez (RF-18); un repositorio nuevo está vacío (RF-16); un `id` anterior no afecta a otra persona (RF-33).
8. `infrastructure/in-memory-arbol-repository`: dos llamadas a `almacenCompartido()` tras `vi.resetModules()` ven los mismos datos (P2).
9. `presentation/entrada` y `presentation/textos`: campos ausentes o de tipo fichero; las tres precisiones de fecha; los cuatro casos de años.
10. `presentation/actions`: resultado, métrica y `revalidatePath` en éxito; sin `revalidatePath` en rechazo; ningún atributo con datos personales; entrada de tipo inesperado.

**Integración (`*.test.tsx`), con las acciones simuladas**
1. `ListaPersonas`: vacía, con años, con el texto `<b>Ana</b>` literal y con enlaces a las fichas.
2. `AvisoTemporal`: los tres mensajes. `FichaNoDisponible`: mensaje y enlace.
3. `LimiteArbol`: un fallo muestra el error y «Reintentar» pide los datos de nuevo. En `FeatureBoundary.test.tsx`, el caso de `onRetry`.
4. `FormularioPersona`: envío correcto y navegación; tres errores asociados a sus campos y texto conservado; tope; ficha no disponible; fallo de red con reintento; en curso; doble pulsación con un solo envío; edición con los datos cargados.
5. `Ficha`, `AnadirProgenitor` y `QuitarProgenitor`: datos y dos avisos con nombre; selector y RF-29 y RF-30; un mensaje por motivo; progenitor no disponible con su nombre; fallo de red al añadir (se conserva la selección) y al quitar (el progenitor sigue).

**E2E (`e2e/arbol.spec.ts`, Chromium)**
1. Crear dos fichas, abrir una, añadir la otra como progenitor, recargar y ver el vínculo; volver a la lista y encontrar las dos.
2. Provocar el ciclo desde la interfaz y ver el motivo.
3. Editar un nombre, volver a la lista y ver el nuevo.
4. Abrir una ficha inexistente y volver a la lista.

**Aislamiento de los E2E.** Playwright arranca su propio servidor en el puerto 3100, así que la memoria empieza vacía en cada ejecución. No se añade ningún endpoint de reinicio: la skill `testing` lo prohíbe. Los tests comparten el árbol y van en paralelo, así que cada uno crea personas con un sufijo aleatorio en los apellidos y no supone que la lista esté vacía ni cuenta elementos. El estado vacío se prueba en integración.

## 3c. Errores
| Fallo | Tratamiento |
|---|---|
| Rechazos y validación | Resultado con código. No se lanza ni se reporta |
| Fallo de red o de la acción | `useEnvio` lo captura, llama a `reportError(error, { feature: "arbol" })` y muestra que no se pudo confirmar, con «Reintentar» |
| Fallo al leer | `LimiteArbol`. El resto de la página sigue |

- `trail("arbol", …)` se llama antes de cada paso, con los textos de la spec y sin datos: al leer, en el servidor; al guardar, añadir o quitar, en el cliente.
- Sin `fetchJson`, `BusinessError` ni patrones nuevos en `classifyError`.

## 4. Validación
- `npm run quality`, `npm run typecheck`, `npm run test:coverage`, `npm run test:mutation` (informa), `npm run build` y `npm run test:e2e`.
- En el resultado del build, `/` y las fichas deben aparecer como parcialmente prerenderizadas, no como estáticas.
- `snyk code test`.
- Manual, con `npm run dev`: la demostración de la spec, y probar la app con teclado y en Safari y Firefox.
- **En la preview de Vercel, antes de publicar en `main`:** crear una ficha, comprobar que se abre, recargarla y volver a la lista, varias veces. Ver el riesgo R1.

## 5. Trazabilidad
| RF | Cambio | Tests |
|---|---|---|
| RF-1, RF-2, RF-21 | `arbol.ts`, `crear-persona`, `editar-persona`, `FormularioPersona` | unit 3 y 7, integración 4, E2E 1 y 3 |
| RF-3, RF-4 | `fecha-parcial.ts`, `textos.ts` | unit 1 y 9 |
| RF-5, RF-19, RF-20, RF-23, RF-24 | `persona.ts`, `FormularioPersona` | unit 2, integración 4 |
| RF-6, RF-7, RF-27 | `ListaPersonas`, `Ficha`, rutas | integración 1 y 5, E2E 1 |
| RF-22 | `orden.ts` | unit 4 |
| RF-8 a RF-12, RF-14, RF-31, RF-32 | `filiacion.ts`, casos de uso, `AnadirProgenitor`, `QuitarProgenitor` | unit 5 y 7, integración 5, E2E 1 y 2 |
| RF-28 a RF-30 | `ficha.ts`, `Ficha`, `AnadirProgenitor` | unit 6, integración 5 |
| RF-13 | Sustituido el 2026-12-29: se retira | — |
| RF-34, RF-31 | [Cambio 2026-12-29] `fecha-parcial.ts`, `filiacion.ts`, `textos.ts`, `AnadirProgenitor` | 7.4: 1, 2, 5, 6 y 8 |
| RF-35, RF-24 | [Cambio 2026-12-29] `filiacion.ts`, `persona.ts`, `edicion.ts`, `editar-persona`, `textos.ts`, `FormularioPersona` | 7.4: 2 a 8 |
| RF-15 | `AvisoTemporal`, `(arbol)/layout.tsx` | integración 2, `e2e/home.spec.ts` |
| RF-16, RF-33 | Adaptador en memoria, UUID | unit 7, manual |
| RF-17 | `ver-ficha`, casos de uso, `FichaNoDisponible` | unit 5 y 7, integración 2, 4 y 5, E2E 4 |
| RF-18 | `actualizar`, reglas en el servidor | unit 7 y 10; 7.4: 4 y 6 |
| RF-25 | `useEnvio` | integración 4 y 5 |
| RF-26 | `editar-persona` | unit 7 |

## 6. Riesgos y marcha atrás
- **R1. Rutas en funciones distintas de Vercel (alto).** Si Vercel sirve el formulario y la ficha desde funciones distintas, cada una tiene su memoria y una ficha recién creada no aparecería nunca, no solo de vez en cuando. No se puede comprobar en local; hay que verlo en la preview. Si pasa, no se publica en `main` y se propone juntar las pantallas en una sola ruta con parámetros en la URL.
- **R2. Pérdida de datos por inactividad.** Vercel apaga las copias sin uso, así que los datos pueden durar minutos. Aceptado en la spec.
- **R3. Contenido público.** Cualquiera puede escribir textos ofensivos o datos reales y no hay forma de borrarlos desde la app. Un despliegue nuevo vacía la memoria.
- **R4. Identificadores en las URL.** Sentry registra la dirección de las páginas, que incluye el UUID de la ficha. Es aleatorio y temporal, y no se añade a métricas ni a errores.
- **R5. `composition.ts` importado desde el cliente.** No hay un control automático. El paquete `server-only` lo daría, pero sería una dependencia nueva. Lo comprueba el reviewer.
- **Marcha atrás:** revertir el merge. No hay datos ni esquema que recuperar.

## 7. Cambio del 2026-12-29: 12 años de diferencia (issue #13)
**Estado: Aprobada.** Cubre RF-34 y RF-35, y los cambios en RF-18, RF-24 y RF-31. Retira el aviso de RF-13. Sin dependencias, esquema ni variables nuevas.

### 7.1 Regla
`primerDiaTrasAnios(progenitor, 12) <= ultimoDia(hijo)`; si falta un nacimiento, se cumple. Se escribe una sola vez, en `filiacion.ts`, y la usan el alta del vínculo y la edición.

### 7.2 Decisiones
| # | Decisión | Por qué | Alternativa descartada |
|---|---|---|---|
| P11 | Sumar los años sobre el texto ISO, con el año rellenado a cuatro cifras y el 29 de febrero pasado al 1 de marzo si el año de destino no es bisiesto | Sigue P9. Sin el relleno, `0001` más 12 años daría `13-01-01` y la comparación de textos fallaría | `Date`: ver P9 |
| P12 | `editarFicha(arbol, id, { entrada, hoy })` (ESLint admite tres parámetros como máximo), en el fichero nuevo `domain/edicion.ts`, valida los campos, comprueba los vínculos y edita. El caso de uso solo la llama dentro de `actualizar` | RF-24 pide juntos los errores de campos y el de 12 años, y este depende del árbol. Dentro de `actualizar`, ninguna petición simultánea cambia el árbol entre la comprobación y la escritura (RF-18) | Comprobar los vínculos con `leer()` antes de `actualizar`: abre esa ventana. Ponerlo en `arbol.ts`: dependería de `filiacion.ts`, que ya depende de él |
| P13 | El rechazo al editar es `datos_no_validos` con un `vinculo` opcional, `{ progenitor, hijo }`, con solo nombre y apellidos. `errores` no cambia y puede ir vacío | Los nombres guardados solo los conoce el servidor. No puede haber un código sin sus nombres, y crear una ficha no arrastra un error imposible | Un código `edad_minima` en `ErroresPersona`: necesitaría los nombres aparte |
| P14 | Al añadir, los nombres del mensaje son los que tiene la pantalla; `AnadirProgenitor` recibe `hijo` en vez de `hijoId` | Es lo que ya se hace con `progenitor_no_disponible`, y el motivo sigue siendo un código | Devolver los nombres desde el servidor: cambia el tipo de todos los rechazos para un solo motivo |

### 7.3 Cambios por fichero
| Fichero | Cambio |
|---|---|
| `domain/fecha-parcial.ts` | `primerDiaTrasAnios(fecha, anios)` |
| `domain/filiacion.ts` | `EDAD_MINIMA_PROGENITOR = 12`, la regla de 7.1, el motivo `edad_minima` después de `ciclo`, y `primerVinculoIncompatible(arbol, id, nacimiento)` |
| `domain/persona.ts` | `nacimientoValido(entrada, hoy)`: la fecha, o `null` si falta, no es válida o es futura. `validarPersona` no cambia |
| `domain/edicion.ts` | Nuevo: `editarFicha` y `ResultadoEdicion`, que hoy está en `application/editar-persona.ts` |
| `domain/ficha.ts` | Se quitan `avisos` y `noNacioAntes` |
| `application/editar-persona.ts` | Pasa a llamar a `editarFicha` dentro de `actualizar` |
| `presentation/textos.ts` | Los dos mensajes, con la parte común en una función y los 12 años tomados de la constante |
| `presentation/actions.ts` | Si hay `vinculo`, cuenta `nacimiento.edad_minima`, sin nombres |
| `presentation/AnadirProgenitor.tsx`, `FormularioPersona.tsx` | Muestran los mensajes |
| `presentation/Ficha.tsx`, `SeccionFicha.tsx` | Se quitan el aviso y el atributo `aviso_fechas` |

Detalles de `primerVinculoIncompatible`:
- Compara con el nacimiento nuevo, pero devuelve los nombres guardados.
- Mira primero los progenitores y después los hijos, cada grupo con `ordenarPersonas`. Los dos grupos se sacan filtrando `arbol.personas`, no con `progenitoresDe`: el último desempate de RF-22 es el orden de creación, y `progenitoresDe` devuelve el orden de los vínculos.

Si la ficha ya no existe y además hay campos no válidos, se siguen mostrando los errores de los campos, como hasta ahora.

### 7.4 Tests
Los valores son los ejemplos de la spec. Clasificación: TESTEAR, como el resto.

1. **Unit `domain/fecha-parcial`:** año, mes y día; `1888-02-29` más 12 años es `1900-03-01`; `1840-02-29` más 12 es `1852-02-29`; `0001` más 12 es `0013-01-01`.
2. **Unit `domain/filiacion`:** la tabla de RF-34; las precedencias nuevas de RF-31; el mismo árbol al rechazar. `primerVinculoIncompatible`: con un progenitor, con un hijo, progenitor antes que hijo, orden entre hijos, homónimos por orden de creación, sin fecha, ficha inexistente.
3. **Unit `domain/edicion` y `domain/persona`:** la tabla de RF-35; los tres ejemplos nuevos de RF-24; nombres guardados y no los escritos; el mismo árbol al rechazar.
4. **Unit `application/editar-persona`:** añadir a Luis y cambiar su nacimiento a `1900` a la vez, en los dos órdenes: se acepta la primera y se rechaza la segunda.
5. **Unit `presentation/textos` y `presentation/actions`:** los dos mensajes exactos; `edad_minima` y `nacimiento.edad_minima`; las métricas no llevan los nombres del `vinculo`.
6. **Unit `presentation/actions-con-memoria`:** RF-34 y RF-35 desde la acción hasta la memoria, sin cambios en el árbol al rechazar. Sustituyen al caso de RF-13.
7. **Integración `FormularioPersona`:** el mensaje asociado al campo de nacimiento, junto a un error de otro campo y con lo escrito conservado; desaparece al volver a enviar.
8. **Integración `AnadirProgenitor` y E2E:** el mensaje con los dos nombres junto a la acción. Un solo E2E: rechazo al añadir y, después, al editar.

### 7.5 Riesgos
- Entre T11 y T13 no hay ni aviso ni rechazo, y entre T17 y T19 el rechazo al editar no se ve en pantalla. Solo ocurre en la rama: se publica todo junto.
- Los vínculos creados en `npm run dev` antes del cambio pueden incumplir la regla y bloquear una edición. Se arregla reiniciando el servidor. En producción no pasa: cada despliegue empieza con el árbol vacío.

## Documentación a actualizar al cerrar
- `spec.md`, `plan.md` y `tasks.md`: estado y tareas.
- `MEMORY.md`: estado funcional, modelo de datos en memoria, y la limitación y las excepciones temporales.
