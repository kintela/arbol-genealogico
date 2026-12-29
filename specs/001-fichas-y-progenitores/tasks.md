# Tareas — 001 Fichas de personas y progenitores
- **Plan:** [plan.md](plan.md)
- **Issue:** #13
- **Estado:** Aprobadas T1 a T20. T11 a T20 corresponden al cambio del 2026-12-29 (RF-34 y RF-35); se supera el máximo de 10 tareas con autorización.

Reglas comunes:
- Cada tarea sigue el ciclo Rojo-Verde-Refactor, un test cada vez. Los valores exactos están en «Ejemplos por requisito» de la spec; los bordes añadidos, en el apartado 3b del plan.
- «En verde» incluye `npm run lint`, `npm run typecheck` y los tests de la tarea.
- `npm run quality` completo se exige en V1: antes, knip avisaría de código que aún no se usa.
- Rutas de código dentro de `src/features/arbol/` y de tests dentro de `test/unit/features/arbol/`, salvo que se indique otra.

## Implementación

- [x] T1 — Fechas parciales y «hoy» en Madrid · Plan: 2 (Dominio), P9 · RF: RF-3, RF-4, base de RF-13, RF-19 y RF-20
  - Ficheros: `domain/fecha-parcial.ts`, `domain/fecha-parcial.node.test.ts`
  - Tests (en orden): `1867` es válida → `1867-03` y `1867-03-12` → formatos y fechas que no existen → años `0000` y `0001` → 29 de febrero en 1867, 1868, 1900 y 2000 → primer y último día → `esSeguroAnterior` en la frontera → `fechaEnMadrid` en invierno y en verano
  - Hecho cuando: esos tests están en verde y el fichero tiene el 100 % de cobertura.

- [x] T2 — Validar los datos de una persona · Plan: 2 (Dominio) · RF: RF-5, RF-19, RF-20, RF-23, RF-24
  - Ficheros: `domain/persona.ts`, `domain/persona.node.test.ts`
  - Tests (en orden): solo nombre → recorte de espacios → nombre vacío → 100 y 101 caracteres → fecha no válida → fecha futura → defunción anterior al nacimiento → varios errores a la vez → un solo motivo por campo y en su orden
  - Hecho cuando: esos tests están en verde y el fichero tiene el 100 % de cobertura.

- [x] T3 — Añadir, editar y ordenar personas del árbol · Plan: 2 (Dominio) · RF: RF-1, RF-2, RF-17, RF-21, RF-22
  - Ficheros: `domain/arbol.ts`, `domain/orden.ts` y sus `*.node.test.ts`
  - Tests (en orden): añadir a un árbol vacío → a otro con personas → tope con 499 y 500 → editar conserva vínculos y posición → editar con 500 → ficha inexistente → no se muta la entrada → ejemplos de orden → tildes y mayúsculas → homónimos y empates
  - Hecho cuando: esos tests están en verde y los dos ficheros tienen el 100 % de cobertura.

- [x] T4 — Vínculos con progenitores y datos de la ficha · Plan: 2 (Dominio) · RF: RF-8 a RF-14, RF-17, RF-28 a RF-32
  - Ficheros: `domain/filiacion.ts`, `domain/ficha.ts` y sus `*.node.test.ts`
  - Tests (en orden): primer y segundo progenitor → uno mismo → repetido → tercero → ciclo directo y de tres niveles → antepasado común → ficha inexistente → precedencia de RF-31 → quitar y quitar lo ya quitado → ficha con progenitores → tabla completa de avisos de RF-13 → candidatos y si se puede añadir
  - Hecho cuando: esos tests están en verde y los dos ficheros tienen el 100 % de cobertura.

- [x] T5 — Casos de uso, puerto, memoria del servidor y composición · Plan: 2 (Aplicación, Infraestructura), P1, P2, P5, P8 · RF: RF-1, RF-2, RF-6, RF-8, RF-14, RF-16, RF-17, RF-18, RF-21, RF-26, RF-33
  - Ficheros: `application/ports/arbol-repository.ts`, los seis casos de uso de `application/`, `infrastructure/in-memory-arbol-repository.ts`, `composition.ts` y los `*.node.test.ts` de `application/` y del adaptador
  - Tests (en orden): crear y listar → datos no válidos no guardan → editar y última edición → ver ficha y ficha inexistente → añadir y quitar progenitor → rechazo sin cambios → dos altas a la vez con 499 → Eva y Juan a la vez → repositorio nuevo vacío e `id` anterior → el almacén compartido sobrevive a `vi.resetModules()`
  - Hecho cuando: esos tests están en verde, `application/` tiene el 100 % de cobertura y `actualizar` no tiene ningún `await` entre leer y escribir.

- [x] T6 — Server Actions, textos y métricas · Plan: 2 (Presentación), 3a, P3, P6 · RF: RF-3, RF-17, RF-18, RF-23
  - Ficheros: `presentation/actions.ts`, `presentation/entrada.ts`, `presentation/textos.ts` y sus `*.node.test.ts`
  - Tests (en orden): formato de fechas y de años → lectura del `FormData`, con campos ausentes o de tipo fichero → crear en éxito (resultado, métrica y `revalidatePath`) → crear con rechazo → editar → añadir y quitar → ficha no disponible en cada paso → las métricas no llevan datos personales
  - Hecho cuando: esos tests están en verde y ninguna acción usa `redirect` ni `notFound`.

- [x] T7 — Lista, advertencia y límite de errores · Plan: 2 (Presentación, Compartido), 3c · RF: RF-6, RF-7, RF-15, RF-17, RF-27
  - Ficheros: `presentation/ListaPersonas.tsx`, `SeccionLista.tsx`, `AvisoTemporal.tsx`, `FichaNoDisponible.tsx`, `LimiteArbol.tsx`, `src/shared/components/FeatureBoundary.tsx`, los `*.test.tsx` de los que pintan y `test/unit/shared/components/FeatureBoundary.test.tsx`
  - Tests (en orden): lista vacía → lista con años y enlaces → `<b>Ana</b>` literal → los tres mensajes de la advertencia → ficha no disponible con enlace → `FeatureBoundary` llama a `onRetry` → `LimiteArbol` muestra el error y pide los datos de nuevo
  - Hecho cuando: esos tests están en verde y los que ya tenía `FeatureBoundary` siguen pasando sin cambios.

- [x] T8 — Formulario de ficha · Plan: 2 (Presentación), P7 · RF: RF-1, RF-2, RF-4, RF-5, RF-17, RF-19 a RF-21, RF-24, RF-25
  - Ficheros: `presentation/hooks/useEnvio.ts`, `presentation/FormularioPersona.tsx`, `presentation/SeccionEdicion.tsx`, `presentation/FormularioPersona.test.tsx`
  - Tests (en orden): crear y navegar → edición con los datos cargados → tres errores junto a su campo y texto conservado → tope → ficha no disponible → fallo de red y reintento → en curso → doble pulsación con un solo envío → el formulario queda vacío tras crear
  - Hecho cuando: esos tests están en verde, con búsquedas por rol y etiqueta.

- [x] T9 — Ficha y gestión de progenitores · Plan: 2 (Presentación) · RF: RF-3, RF-6, RF-8 a RF-14, RF-17, RF-25, RF-28 a RF-32
  - Ficheros: `presentation/Ficha.tsx`, `SeccionFicha.tsx`, `AnadirProgenitor.tsx`, `QuitarProgenitor.tsx` y los `*.test.tsx` de `Ficha`, `AnadirProgenitor` y `QuitarProgenitor`
  - Tests (en orden): datos y progenitores → dos avisos con nombre → selector con sus opciones → sin acción de añadir con 2 → «no hay a quién elegir» → un mensaje por motivo → progenitor no disponible con su nombre → fallo de red al añadir y al quitar → en curso y un solo envío
  - Hecho cuando: esos tests están en verde, con búsquedas por rol y etiqueta.

- [x] T10 — Rutas y E2E · Plan: 2 (Rutas, Tests existentes), 3b (E2E), P4, P10 · RF: RF-1, RF-2, RF-6 a RF-8, RF-10, RF-15, RF-17
  - Ficheros: `src/app/layout.tsx`, `src/app/(arbol)/layout.tsx`, las cuatro `page.tsx` del grupo, `e2e/arbol.spec.ts`, `e2e/home.spec.ts`, `e2e/pages/HomePage.ts`, `e2e/pages/FormularioPersonaPage.ts`, `e2e/pages/FichaPage.ts`, `e2e/fixtures.ts`, `e2e/visual/formulario.spec.ts` y sus imágenes
  - Se eliminan: `src/app/page.tsx`, `test/unit/home.test.tsx`, `e2e/visual/home.spec.ts` y sus dos imágenes
  - Tests (en orden): la portada muestra la lista y la advertencia → crear dos fichas, vincularlas y recargar → ciclo desde la interfaz → editar y ver el cambio en la lista → ficha inexistente → visual del formulario en escritorio y móvil
  - Hecho cuando: `npm run test:e2e` está en verde dos veces seguidas y `npm run build` termina con las rutas parcialmente prerenderizadas.

### Cambio del 2026-12-29: 12 años de diferencia
Lo que T1, T4 y T9 dicen del aviso de RF-13 queda sustituido por estas tareas. Van en orden.

- [x] T11 — Retirar el aviso de fechas · Plan: 7.3 · RF: RF-13 (sustituido)
  - Ficheros: `domain/ficha.ts`, `presentation/Ficha.tsx`, `presentation/SeccionFicha.tsx` y los tests `domain/ficha.node.test.ts`, `presentation/Ficha.test.tsx`, `presentation/SeccionFicha.node.test.ts`, `presentation/SeccionEdicion.node.test.ts`, `presentation/actions-con-memoria.node.test.ts`
  - Tests: se eliminan los casos del aviso y se quita `avisos` de los datos de prueba → primero en rojo: `arbol.ficha_abierta` se cuenta sin atributos
  - Hecho cuando: los tests están en verde y no queda `avisos`, `aviso_fechas` ni `noNacioAntes` en `src/` ni en `test/`. `AvisoTemporal` (RF-15) no se toca.

- [x] T12 — Sumar años a una fecha parcial · Plan: 7.4 (1), P11 · RF: base de RF-34 y RF-35
  - Ficheros: `domain/fecha-parcial.ts`, `domain/fecha-parcial.node.test.ts`
  - Tests (en orden): `1855` más 12 → con mes y con día → 29 de febrero a año no bisiesto y a bisiesto → `0001` da `0013-01-01`
  - Hecho cuando: esos tests están en verde y el fichero tiene el 100 % de cobertura.

- [x] T13 — Rechazar al añadir un progenitor sin 12 años más · Plan: 7.1, 7.4 (2 y 5) · RF: RF-31, RF-34
  - Ficheros: `domain/filiacion.ts`, `presentation/textos.ts` y sus `*.node.test.ts`
  - Tests (en orden): `1900` y `1867` se rechaza con el mismo árbol → el resto de la tabla de RF-34 → sin alguna fecha se permite → `ciclo` y `maximo_progenitores` van antes → mensaje exacto con los dos nombres
  - Nota: el texto va aquí porque el `Record` de mensajes no compila sin el motivo nuevo. `mensajeDeRechazo` recibe un tercer parámetro opcional, `hijo`.
  - Hecho cuando: esos tests están en verde y `filiacion.ts` tiene el 100 % de cobertura.

- [x] T14 — Mostrar el rechazo al añadir, con los dos nombres · Plan: 7.4 (8), P14 · RF: RF-34
  - Ficheros: `presentation/AnadirProgenitor.tsx`, `presentation/Ficha.tsx`, `presentation/AnadirProgenitor.test.tsx`
  - Tests: `edad_minima` muestra «No se puede añadir: Luis Gil tiene que ser al menos 12 años mayor que Ana Robles.», asociado al botón
  - Hecho cuando: ese test y los anteriores están en verde, con `hijo` en lugar de `hijoId`.

- [x] T15 — Encontrar el primer vínculo que incumple la regla · Plan: 7.3, 7.4 (2) · RF: RF-35
  - Ficheros: `domain/filiacion.ts`, `domain/filiacion.node.test.ts`
  - Tests (en orden): ninguno → con un hijo → con un progenitor → progenitor antes que hijo → orden de RF-22 entre hijos → homónimos por orden de creación, aunque se vincularan al revés → nacimiento `null` → ficha inexistente
  - Hecho cuando: esos tests están en verde, devuelve solo nombres y apellidos guardados, y el fichero tiene el 100 % de cobertura.

- [x] T16 — Editar una ficha con todas sus reglas · Plan: 7.3, 7.4 (3), P12, P13 · RF: RF-2, RF-17, RF-24, RF-35
  - Ficheros: `domain/edicion.ts`, `domain/persona.ts`, `domain/edicion.node.test.ts`, `domain/persona.node.test.ts`
  - Tests (en orden): edición válida → ficha inexistente → tabla de RF-35 → nombre vacío y 12 años a la vez → nacimiento futuro sin error de 12 años → 12 años y defunción anterior a la vez → un rechazo devuelve el mismo árbol
  - Hecho cuando: esos tests están en verde, los que ya tenía `validarPersona` pasan sin cambios y los dos ficheros tienen el 100 % de cobertura.

- [x] T17 — Aplicar las reglas de edición dentro de `actualizar` · Plan: 7.4 (4), P12 · RF: RF-18, RF-35
  - Ficheros: `application/editar-persona.ts`, `application/editar-persona.node.test.ts`
  - Tests (en orden): el rechazo no cambia lo guardado → añadir a Luis y editarlo a `1900` a la vez → las mismas peticiones en el orden contrario
  - Hecho cuando: esos tests y los anteriores están en verde, la regla se comprueba dentro de `actualizar` y `application/` tiene el 100 % de cobertura.

- [x] T18 — Mensaje y métrica del rechazo al editar · Plan: 7.4 (5 y 6), P13 · RF: RF-18, RF-34, RF-35
  - Ficheros: `presentation/actions.ts`, `presentation/textos.ts` y los tests `actions.node.test.ts`, `textos.node.test.ts` y `actions-con-memoria.node.test.ts`
  - Tests (en orden): mensaje exacto de RF-35 → cuenta `nacimiento.edad_minima` junto a los demás errores → cuenta `edad_minima` al añadir → ninguna métrica lleva los nombres del `vinculo` → con la memoria real, RF-34 y RF-35 no cambian el árbol
  - Hecho cuando: esos tests están en verde.

- [x] T19 — Mostrar el rechazo en el campo de nacimiento · Plan: 7.4 (7) · RF: RF-24, RF-35
  - Ficheros: `presentation/FormularioPersona.tsx`, `presentation/FormularioPersona.test.tsx`
  - Tests (en orden): mensaje asociado al campo de nacimiento y texto conservado → junto al error del nombre → desaparece al volver a enviar
  - Hecho cuando: esos tests y los anteriores están en verde, con búsquedas por rol y etiqueta.

- [x] T20 — E2E de los 12 años · Plan: 7.4 (8) · RF: RF-34, RF-35
  - Ficheros: `e2e/arbol.spec.ts` (la función `crear` admite un nacimiento opcional)
  - Tests: Luis `1900` y Ana `1867`, añadir a Luis se rechaza → se edita Luis a `1840` y se añade → se edita Luis a `1900` y el campo de nacimiento muestra el error
  - Nota: con fecha, la opción del selector incluye los años («Luis Robles… n. 1900»).
  - Hecho cuando: `npm run test:e2e` está en verde dos veces seguidas.

## Validación
- [x] V1 — (Se repite por el cambio del 2026-12-29; pasó con T1 a T10.) Comprobaciones automáticas: `npm run quality`, `npm run typecheck`, `npm run test:coverage`, `npm run test:mutation`, `npm run build`, `npm run test:e2e` y `snyk code test`; diff revisado, sin secretos ni cambios ajenos.
  - Hecho cuando: todo está en verde y el resultado de mutation y de Snyk consta en el informe.
- [x] V2 — Comprobación manual del usuario con `npm run dev` recién arrancado, con teclado, y en Safari y Firefox. La demostración de la spec:
  1. Crear Luis Robles Mar `1840`, Eva Vega Gil `1842-05`, Ana Robles Vega `1867-03-12` y Juan Robles Gil `1900`.
  2. En Ana, añadir a Juan: se rechaza por los 12 años, con los dos nombres.
  3. En Ana, añadir a Luis y a Eva: desaparece la acción de añadir y no hay ningún aviso de fechas.
  4. En Luis, añadir a Ana: se rechaza por el ciclo.
  5. Editar Luis con nombre «Lucas» y nacimiento `1900`: error en el campo de nacimiento, con «Luis Robles Mar», y no se guarda nada. Con `1841` se guarda.
  6. En Ana, quitar a Eva: vuelve la acción de añadir.
  7. Reiniciar el servidor: la lista está vacía.
  - Hecho cuando: el usuario da la implementación por validada.
- [x] V3 — Comprobación en la preview de Vercel, antes del merge a `main` (riesgo R1): crear una ficha, abrirla, recargarla y volver a la lista, al menos cinco veces.
  - Hecho cuando: las fichas recién creadas se ven en todas las pantallas. Si no, se para y se informa al usuario.
- [x] V4 — Documentación: estado de `spec.md`, `plan.md` y `tasks.md`, y `MEMORY.md`.
  - Hecho cuando: describen lo que hay publicado.

## Correcciones durante la validación (2026-12-29)
- Next conserva ocultas las páginas visitadas: la edición y la ficha se reinician en cada visita nueva (`bfcacheId`), para no mostrar borradores, errores ni datos antiguos. Cubierto en `e2e/arbol.spec.ts`.
- Tests de las Server Actions con la composición y la memoria reales (`actions-con-memoria.node.test.ts`).
- Prueba visual del formulario con `caret: "initial"`: la captura de Playwright provocaba a veces un aviso de hidratación.
- Resultado final: 374 tests, cobertura 97,9 %, mutation 98,64 %, E2E 14/14 tres veces y `snyk code test` sin hallazgos.
- V3 (preview de Vercel, 2026-12-29): cinco fichas ficticias creadas, abiertas, recargadas y visibles en la lista. No descarta que varias instancias muestren datos distintos con más tráfico.

## Dependencias fuera del repositorio
- Ninguna de Supabase ni variables de entorno nuevas.
- V3 necesita subir la rama a GitHub para que Vercel genere la preview.
