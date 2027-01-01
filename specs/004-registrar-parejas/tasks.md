# Tareas — 004 Registrar parejas
- **Plan:** [plan.md](plan.md)
- **Issue:** #23
- **Estado:** Aprobada (2026-12-31)

Reglas comunes:
- Cada tarea sigue el ciclo Rojo-Verde-Refactor, un test cada vez. Los valores están en «Ejemplos por requisito» de la spec.
- **Al acabar cada tarea se para** y se espera el visto bueno del usuario.
- «En verde» incluye siempre `npm test`, `npm run test:coverage`, `npm run typecheck` y `npm run quality`. Las tareas que tocan la base de datos o un adaptador añaden `npm run test:integration`, que necesita Docker.
- **Sin código sin usar:** solo se exporta lo que ya usan `src/` o un test de la misma tarea. Un tipo que nadie importa no se exporta.
- Migraciones con `npm run db:new`, probadas con `npm run db:reset`, y tipos con `npm run db:types`. Nunca se edita una migración anterior a esta spec ni se toca la base de datos remota.
- Para probar en pantalla, `npm run dev:local`: `npm run dev` usa la base de datos real, que no tendrá la tabla hasta U1.
- Rutas: `domain/`, `application/`, `infrastructure/` y `presentation/` están en `src/features/arbol/`; los tests unitarios, en `test/unit/` con la misma ruta.

## Reglas

- [x] T1 — Tabla de parejas, con sus permisos · Plan: P1, P2, P4, 2 (Base de datos) · RF: RF-28, RF-29, RF-30; base de RF-39
  - Ficheros: migración `crear_parejas`, `src/lib/supabase/database.types.ts`, `test/integration/soporte/arboles.ts`, `test/integration/bd/aislamiento.test.ts`
  - Tests (en orden):
    1. Los miembros leen la pareja; quien no es miembro y quien no tiene sesión, no.
    2. Propietario y Editor añaden, cambian y quitan; Lector, no miembro y sin sesión no cambian nada.
    3. Nadie elige el `id` ni `creada_en`, ni cambia el árbol o las personas.
    4. No se unen personas de árboles distintos.
    5. Borrar una cuenta borra las parejas de su árbol y respeta las ajenas.
    6. La consulta de la versión publicada (`personas` y `filiaciones` desde `arboles`) sigue funcionando.
  - Nota: hasta T3, la tabla exige recibir las dos personas ya ordenadas.
  - Hecho cuando: esos tests están en verde y la cabecera explica cómo revertir.

- [x] T2 — Reglas de una pareja en el dominio · Plan: P8, P13, 1.3 (Value Objects), 3b · RF: RF-8 a RF-13, RF-15 a RF-18, RF-33, RF-37, RF-46
  - Ficheros: `domain/{pareja-id,pareja,emparejar}.ts` (nuevos), `domain/{fecha-parcial,persona,filiacion}.ts`, `test/casos/parejas.ts` (nuevo) y sus tests
  - Tests (en orden):
    1. `ParejaId`: válido, en mayúsculas, vacío y mal formado.
    2. Los cuatro tipos; vacío y «amigos».
    3. Pareja sin fechas → uno mismo → repetida, en los dos órdenes → varias parejas.
    4. Ascendiente a una y a dos generaciones, en los dos sentidos; hermanos, admitido.
    5. No coincidieron en vida, con fechas parciales, iguales y ausentes.
    6. Fechas: precisión, espacios, no válida, futura, fin anterior al inicio, no encaja.
    7. Orden de RF-33 y varios errores a la vez; sin persona elegida (RF-46).
  - Nota: `leerFecha` y `ascendientesDe` se sacan de donde están sin cambiar su comportamiento.
  - Hecho cuando: esos tests y los de fichas y progenitores están en verde, y `domain/` tiene el 100 % de cobertura. La aplicación no cambia.

- [x] T3 — Las mismas reglas en Postgres · Plan: P2, P3, 2 (orden de comprobación) · RF: RF-8 a RF-13, RF-15 a RF-18, RF-28, RF-31, RF-32, RF-37
  - Ficheros: migración `validar_parejas`, tipos, `test/integration/bd/{parejas,concurrencia}.test.ts`
  - Tests (en orden):
    1. Los casos de T2 contra Postgres, con la sesión de un Propietario.
    2. (Juan, Marta) y (Marta, Juan) guardan la misma fila.
    3. Varias filas en una petición: cada una ve las anteriores.
    4. A quien no puede escribir, el rechazo no le revela nada.
    5. (Juan, Marta) y (Marta, Juan) a la vez, 20 veces: queda una.
  - Hecho cuando: las dos capas coinciden en todos los casos.

## En la ficha

- [x] T4 — Ver las parejas · Plan: P7, A2, 2 (Compartido, Árbol), 3c · RF: RF-1 a RF-4, RF-25, RF-27, RF-41 (al ver), RF-42, RF-43
  - Ficheros: `domain/parejas-de-ficha.ts`, `application/ver-parejas.ts`, `application/aplicar.ts` (`abrirArbol`), `application/ports/arbol-repository.ts`, `infrastructure/{supabase-arbol-repository,in-memory-arbol-repository,filas}.ts`, `composition.ts`, `presentation/{SeccionParejas,Parejas,SeccionFicha,Ficha,LimiteArbol}.tsx`, `presentation/textos-parejas.ts`, `src/shared/components/{FeatureBoundary,ErrorFallback}.tsx`, `supabase/seed.sql`, `test/integration/bd/seed.test.ts` y sus tests
  - Tests (en orden):
    1. Sin parejas → una, vista desde las dos fichas → dos, ordenadas.
    2. Leer el árbol con sus parejas desde Supabase; un dato no válido es un fallo nuestro.
    3. La sección muestra años, tipo y fechas con su precisión, y enlaza a cada ficha.
    4. Cargando: lo dice, sin decir que no tiene.
    5. Fallo: su mensaje y «Reintentar», sin ofrecer añadir; el resto de la ficha sigue a la vista.
    6. Sin sesión y árbol no disponible.
  - Hecho cuando: esos tests están en verde y, en local, los tres roles ven la pareja de `seed.sql`. Quitando en local el permiso de lectura sobre `parejas` aparece el fallo, y al devolverlo «Reintentar» la muestra.

- [x] T5 — Añadir una pareja · Plan: P7, P9, P10, 3a · RF: RF-5 a RF-13, RF-15 a RF-18, RF-25 a RF-28, RF-31, RF-33 a RF-37, RF-41, RF-44, RF-46
  - Ficheros: `domain/parejas-de-ficha.ts` (candidatos), `application/{anadir-pareja,aplicar}.ts`, `application/ports/arbol-repository.ts`, `infrastructure/{supabase-arbol-repository,in-memory-arbol-repository,errores}.ts`, `composition.ts`, `presentation/{actions,entrada,textos-parejas}.ts`, `presentation/{Parejas,FormularioPareja}.tsx` y sus tests, con `test/unit/features/arbol/composition.node.test.ts` y `test/integration/arbol/supabase-arbol-repository.test.ts`
  - Tests (en orden):
    1. Candidatos y su orden; nadie a quien elegir.
    2. Caso de uso: guarda → orden de los rechazos → persona elegida o ficha abierta que no existen → rechazo simultáneo → desacuerdo.
    3. Adaptador: guarda y traduce cada código de Postgres.
    4. Acción: qué rechazos repintan y cuáles no; métricas sin datos personales.
    5. Formulario: nada elegido de antemano → éxito → varios errores, cada uno en su campo → repetida, con la pareja guardada a la vista → persona que ya no está, conservando tipo y fechas → sin sesión → pasa a Lector → sin conexión → doble pulsación.
  - Nota: es la tarea más grande. Desde aquí, todas las escrituras leen el árbol con sus parejas.
  - Hecho cuando: esos tests están en verde y, en local, se añade una pareja y se ve en las dos fichas. **Si al repintar se pierde lo escrito, se para y se revisa el plan (R1).**
  - Hecha (2026-12-31): 1164 tests y 370 de integración en verde; cobertura, typecheck, quality, build, E2E en Chromium (20/20), mutación (98,77 %) y `snyk code test` (0 hallazgos) correctos. R1 comprobado en navegador contra Supabase local, en desarrollo y en un build de producción: al repintar se conservan el tipo y las fechas, y el aviso sigue a la vista.

- [x] T6 — Cambiar el tipo y las fechas · Plan: P1, P9, P10 · RF: RF-15 a RF-18, RF-20, RF-23, RF-24, RF-26, RF-33, RF-34, RF-35, RF-39, RF-41, RF-44
  - Ficheros: `domain/emparejar.ts`, `application/cambiar-pareja.ts`, `application/ports/arbol-repository.ts`, los dos adaptadores y `errores.ts`, `composition.ts`, `presentation/{actions,entrada,textos-parejas}.ts`, `presentation/{Parejas,FormularioPareja}.tsx`, `test/casos/parejas.ts` y sus tests
  - Tests (en orden):
    1. Cambiar solo el tipo → poner, cambiar y borrar cada fecha → cambio no válido, sin guardar nada, en las dos capas.
    2. Pareja que ya no existe: único motivo, aunque las fechas también fallen.
    3. Pareja quitada y vuelta a crear: la nueva no cambia.
    4. Dos cambios seguidos: queda el último.
    5. Formulario: datos actuales al abrirlo, sin campo de persona; el aviso sigue aunque la fila desaparezca.
  - Hecho cuando: esos tests están en verde y, en local, un cambio se ve en las dos fichas.
  - Hecha (2026-12-31): 1212 tests y 380 de integración en verde; cobertura, typecheck, quality, build, E2E en Chromium (20/20), mutación (98,83 %) y `snyk code test` (0 hallazgos) correctos. Comprobado en navegador contra Supabase local, con un build de producción: el cambio se ve en las dos fichas y el aviso de «ya no existe» sigue al repintar.

- [x] T7 — Quitar una pareja, con confirmación · Plan: P11, P12 · RF: RF-21, RF-22, RF-26, RF-34, RF-35, RF-39, RF-40, RF-41, RF-44
  - Ficheros: `domain/emparejar.ts`, `application/quitar-pareja.ts`, `application/ports/arbol-repository.ts`, los dos adaptadores y `errores.ts`, `composition.ts`, `presentation/{actions,textos-parejas}.ts`, `presentation/{Parejas,QuitarPareja}.tsx` y sus tests
  - Tests (en orden):
    1. Pedirlo pregunta y no cambia nada → cancelar → confirmar.
    2. Se conservan personas, progenitores, hijos y las demás parejas.
    3. Ya quitada: sin error. Quitada y vuelta a crear: aviso, y la nueva sigue.
    4. Volver a añadir la misma pareja crea otra.
    5. Con teclado: dónde queda el foco al preguntar, cancelar y confirmar.
    6. Sin conexión: la pareja sigue a la vista, con reintento. Doble pulsación.
  - Hecho cuando: esos tests están en verde.
  - Hecha (2027-01-01): 1249 tests y 383 de integración en verde; cobertura, typecheck, quality, build, E2E en Chromium (20/20), mutación (98,88 %) y `snyk code test` (0 hallazgos) correctos. Comprobado en navegador contra Supabase local, con un build de producción: teclado y foco, sin conexión y reintento, ya quitada, quitada y vuelta a crear, y paso a Lector. También toca `presentation/Ficha.tsx`: el título «Parejas», destino del foco, está allí.

## Reglas en lo que ya existe

- [x] T8 — Rechazar el progenitor que convierte a una pareja en ascendiente y descendiente · Plan: P5, R3 · RF: RF-13, RF-14, RF-31, RF-32
  - Ficheros: `domain/filiacion.ts`, `application/anadir-progenitor.ts`, `application/ports/arbol-repository.ts`, los dos adaptadores y `errores.ts`, `presentation/{textos.ts,AnadirProgenitor.tsx}`, migración `parejas_y_progenitores`, `test/casos/progenitores.ts`, `test/integration/bd/{progenitores,concurrencia}.test.ts` y sus tests
  - Tests (en orden):
    1. Los dos son pareja → una pareja que no incluye a ninguno de los dos → progenitores comunes, admitido.
    2. Varias parejas afectadas: a cuál se nombra.
    3. Va el último en el orden de motivos, en las dos capas.
    4. A la vez «es pareja» y «es progenitor», 20 veces: se acepta una.
    5. La ficha muestra el mensaje con los dos nombres.
  - Hecho cuando: esos tests están en verde y los casos de progenitores anteriores siguen en verde sin cambiarlos.
  - Hecha (2027-01-01): 1265 tests y 394 de integración en verde; cobertura, typecheck, quality, build, E2E en Chromium (20/20), mutación (98,93 %) y `snyk code test` (0 hallazgos) correctos. El mensaje se comprobó en navegador contra Supabase local, con un build de producción. Los casos de progenitores anteriores no cambian; en `filiacion.node.test.ts` solo se añade `parejas: []` a los árboles de partida, porque el dominio ahora las exige (P8). La carrera alterna cuál de las dos peticiones sale antes: sin alternar, pasaba aun sin la regla.

- [x] T9 — Rechazar fechas de una ficha que no encajan con sus parejas · Plan: P6, P13 · RF: RF-19, RF-31, RF-32, RF-38, RF-45
  - Ficheros: `domain/edicion.ts`, `application/editar-persona.ts`, `application/ports/arbol-repository.ts`, los dos adaptadores y `errores.ts`, `presentation/{actions,textos}.ts`, `presentation/FormularioPersona.tsx`, migración `parejas_y_fichas`, `test/casos/parejas.ts`, `test/integration/bd/{parejas,concurrencia}.test.ts` y sus tests
  - Tests (en orden):
    1. Nacimiento posterior al inicio o al fin; defunción anterior al inicio o al fin; pareja sin fechas, se guarda.
    2. Nunca coincidieron, por el nacimiento y por la defunción.
    3. Varias parejas: a cuál se nombra. Varios motivos en un campo: cuál se muestra, también frente a los 12 años.
    4. Errores en los dos campos a la vez; no se guarda nada, tampoco el nombre.
    5. Los mismos casos contra Postgres.
    6. A la vez, poner el inicio y cambiar el nacimiento, 20 veces: se acepta una.
    7. El formulario muestra cada mensaje en su campo.
  - Hecho cuando: esos tests están en verde y los de edición anteriores no cambian de resultado.
  - Hecha (2027-01-01): 1302 tests y 420 de integración en verde; cobertura, typecheck, quality, build, E2E en Chromium (20/20), mutación (98,98 %) y `snyk code test` (0 hallazgos) correctos. El mensaje se comprobó en navegador contra Supabase local, con un build de producción. Los casos de edición anteriores no cambian de resultado; en sus tests unitarios solo se añade `parejas: []` a los árboles de partida, porque el dominio ahora las exige. `presentation/actions.ts` no cambia: ya cuenta cada motivo sin nombres; solo se añade su test. Sí toca `application/campos-rechazados.ts`, que ahora vale también para la ficha.

## Flujo completo

- [x] T10 — E2E de las parejas · Plan: 3b (E2E) · RF: RF-1, RF-2, RF-5, RF-20, RF-21, RF-26, RF-34, RF-36, RF-39, RF-40
  - Ficheros: `e2e/parejas.spec.ts`, `e2e/pages/FichaPage.ts`
  - Tests: los cuatro del plan
  - Nota: el cambio de rol y el borrado de la ficha se hacen con SQL en la base de datos local (`test/integration/soporte/sql.ts`): la aplicación aún no lo permite.
  - Hecho cuando: `npm run test:e2e` está en verde dos veces seguidas, sin cambiar las imágenes de referencia.
  - Hecha (2027-01-01): E2E en verde dos veces seguidas (26/26), sin cambiar las imágenes de referencia; 1312 tests y 429 de integración en verde; cobertura, typecheck, quality, build, mutación (98,99 %) y `snyk code test` (0 hallazgos) correctos.

## Validación
- [x] V1 — Comprobaciones automáticas: `npm run quality`, `npm run typecheck`, `npm run test:coverage`, `npm run test:mutation`, `npm run test:integration`, `npm run build`, `npm run test:e2e` y `snyk code test`; diff revisado, sin secretos.
  - Hecho cuando: todo está en verde y cada RF tiene su test señalado.
  - Hecha (2027-01-01): `reviewer` aprueba la spec RF por RF tras corregir «Cancelar» durante el envío y el orden con tildes en Postgres. `npm test` 1312, integración 429, E2E 26/26 dos veces, cobertura 100 % de líneas y 99,47 % de ramas, mutación 98,99 %, `quality`, `typecheck` y `build` en verde, `snyk code test` sin hallazgos.
- [x] V2 — Documentación del apartado final del plan, y la consulta de totales de U3, probada en local.
  - Hecho cuando: describe lo implementado y la consulta solo devuelve totales.

## Tareas del usuario
Los agentes no las hacen.

**Antes del merge a `main`, en este orden:**
- [x] U0 — Prueba manual. Con `npm run dev:local`, la demostración de la spec («Criterios de finalización»), con teclado, y un repaso rápido en Safari y Firefox. Cuentas de `seed.sql`: `ana.prueba@example.com` (Propietaria), `eva.prueba@example.com` (Editora) y `luis.prueba@example.com` (Lector), contraseña `robles-1867`.
  - Hecho cuando: el usuario da la implementación por validada.
  - Hecha (2027-01-01): el usuario da la implementación por validada.
- [x] U1 — Base de datos. Con las migraciones en un commit, ejecuta `npm run db:push`, revisa que lista solo estas cuatro y confirma: `crear_parejas`, `validar_parejas`, `parejas_y_progenitores` y `parejas_y_fichas`.
  - Hecho cuando: están aplicadas y la versión publicada sigue abriendo un árbol y guardando una ficha. **Sin este paso, la versión nueva no podría guardar nada.**
  - Hecha (2027-01-01): el usuario confirma las cuatro migraciones aplicadas en producción.

**Después de publicar:**
- [ ] U2 — En producción, con datos ficticios: añade una pareja, cámbiala, mírala desde la otra ficha y quítala.
- [ ] U3 — A las 4 semanas, ejecuta la consulta de totales de V2 en Supabase. Si hay al menos 10 árboles con 2 o más personas y menos del 20 % tiene parejas, se revisa cómo se ofrecen.
  - Consulta (SQL editor de Supabase; solo lee y solo devuelve totales; probada en local el 2027-01-01):

    ```sql
    begin transaction read only;

    -- 1. De los árboles con 2 o más personas, cuántos tienen alguna pareja (se revisa si es < 20 % con 10 árboles o más).
    with arboles_con_dos as (
      select arbol_id from public.personas group by arbol_id having count(*) >= 2
    )
    select count(*) as arboles_con_2_o_mas_personas,
      count(*) filter (where exists (select 1 from public.parejas p where p.arbol_id = a.arbol_id)) as con_alguna_pareja
    from arboles_con_dos a;

    -- 2. Parejas por tipo, y cuántas tienen inicio y fin.
    select tipo, count(*) as parejas, count(inicio) as con_inicio, count(fin) as con_fin
    from public.parejas group by tipo order by tipo;

    rollback;
    ```
