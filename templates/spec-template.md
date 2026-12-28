# Spec NNN — <Nombre de la funcionalidad> 
- **Estado:** Borrador <Borrador, Aprobada, Implementada o Descartada. Solo el usuario la aprueba.>
- **Issue:** #<n>
- **Origen:** <HU y RNF de `docs/requisitos.md` que cubre, p. ej. HU-07, RNF-2>
## Contexto y objetivo 
<Qué problema resuelve y por qué merece la pena. Un párrafo.> 
## Usuarios / actores 
<Quién lo usa.> 
## Historias de usuario 
<Copiadas de `docs/requisitos.md`, con su mismo ID. Si solo se cubre una parte, decir cuál.>
- HU-NN: Como <rol> quiero <acción> para <beneficio>. 
## Requisitos funcionales (criterios de aceptación en EARS) 
<Cada criterio Dado/Cuando/Entonces de la HU queda cubierto por al menos un RF; anotar la HU entre paréntesis al final.>
- RF-1: CUANDO <evento>, EL SISTEMA <respuesta> (salida/resultado esperado) (HU-NN). 
- RF-2: SI <condición no deseada>, ENTONCES EL SISTEMA <respuesta>. 
- RF-3: MIENTRAS <estado>, EL SISTEMA <respuesta>. 
- RF-4: EL SISTEMA <comportamiento permanente>. 
## Ejemplos por requisito (se convierten en tests, TDD)
<Cada RF con 2–4 ejemplos concretos con valores reales: el caso más simple, el general y los límites. Son los criterios de éxito definidos antes de construir.>
| RF | Dado | Cuando | Entonces |
|---|---|---|---|
| RF-1 | <estado/datos concretos> | <acción o llamada> | <resultado exacto> |
## Qué queremos aprender en producción (observabilidad)
<Preguntas de negocio que los datos reales deben responder: ¿se usa?, ¿dónde abandonan?, ¿cuánto tarda? Y la decisión que tomaremos con la respuesta (p. ej. adopción < 5 % en 4 semanas → retirar).>
## Errores esperados y degradación
<Qué puede fallar en producción y qué ve el usuario. Tipos: red, lógica de negocio, carga de chunks, terceros (skill observability). Lo que no puede romperse nunca (dinero, reglas) es `BusinessError`.>
| Qué falla | Tipo | Severidad | Qué ve el usuario | Pasos del recorrido (`trail`) |
|---|---|---|---|---|
| <p. ej. la API de precios no responde> | red | baja | «No hemos podido conectar» + Reintentar; el resto de la página sigue | `cart: Añadido al carrito` |
## Requisitos no funcionales 
<Solo los que apliquen: rendimiento, seguridad, plataformas, idioma... Citar el RNF-N de `docs/requisitos.md` y concretarlo para esta funcionalidad.> 
## Casos límite 
<Vacíos, duplicados, datos corruptos, límites, concurrencia...> 
## Dependencias 
<Tablas, columnas, políticas RLS, endpoints, variables de entorno u otras specs que hacen falta y aún no existen. No inventarlos.> 
## Fuera de alcance 
<Lo que explícitamente NO se hace en esta iteración.> 
## Criterios de finalización 
<Ej.: todos los RF con test en verde + demo manual del flujo principal.> 
## Dudas abiertas 
<Las ya decididas en `docs/requisitos.md` (D-N) no se repiten.>
- [NECESITA ACLARACIÓN] <duda> 
