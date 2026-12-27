# 0001. Monolito modular con arquitectura hexagonal

- **Estado:** aceptado
- **Fecha:** 2026-12-26
- **Decide:** Kintela

## Contexto

La aplicación permite consultar y editar un árbol genealógico, y compartirlo con familiares que tienen rol de lector o de editor. Es el TFM de un máster de IA y, a la vez, una aplicación real.

Lo que condiciona la arquitectura:

- **Equipo:** una sola persona, con fecha de entrega.
- **Despliegue:** el mismo código se ejecuta en Vercel y en el Docker que usará el evaluador.
- **Reglas propias:** un vínculo no puede crear ciclos, la pareja es simétrica y la colocación en el diagrama debe respetar los parentescos.
- **Tecnología variable en los bordes:** Supabase remoto o local, y correo real o de prueba. Los datos se crean y editan desde la interfaz; el Excel familiar solo se usa en una carga inicial única, con un script.
- **Método:** SDD y TDD. Las reglas deben poder probarse antes de tener interfaz o base de datos.

## Decisión

1. **Monolito modular.** Una sola aplicación Next.js, dividida por dominio funcional: `arbol`, `fotos`, `compartir` y `auth`.
2. **Arquitectura hexagonal dentro de cada módulo que tenga reglas propias.** El núcleo define puertos (interfaces) y la tecnología los implementa con adaptadores.
3. **Casos de uso explícitos** en `application/`, uno por operación, como `vincular-hijo` o `mover-persona`.

### Estructura de un módulo

```
src/features/arbol/
├─ domain/           # reglas puras en TypeScript
├─ application/      # casos de uso
│  └─ ports/         # interfaces que necesita el núcleo
├─ infrastructure/   # adaptadores: Supabase y memoria
└─ presentation/     # Server Actions y componentes React
```

### Correspondencia con la arquitectura hexagonal

| Pieza | Dónde está | Ejemplo |
| --- | --- | --- |
| Núcleo | `domain/` y `application/` | `creaCiclo`, `vincularHijo` |
| Puertos de entrada | Las funciones de los casos de uso | `vincularHijo` |
| Puertos de salida | `application/ports/` | `RepositorioArbol` |
| Adaptadores de entrada | `presentation/` y `scripts/` | Server Action, script de carga inicial |
| Adaptadores de salida | `infrastructure/` | Repositorio de Supabase, repositorio en memoria |

### Reglas de dependencia

| Capa | Puede importar |
| --- | --- |
| `domain` | Nada externo |
| `application` | `domain` |
| `infrastructure` | `application`, `domain`, `src/lib` |
| `presentation` | `application`, `domain`, `src/shared` |

- `src/app` contiene solo rutas. Los adaptadores se conectan con los casos de uso en el servidor, en un único punto de composición por módulo.
- Un módulo no importa otro. Lo común va a `src/shared`.
- Un módulo sin reglas propias, como `auth`, no necesita las cuatro capas.

### Ejemplo

```ts
// application/ports/repositorio-arbol.ts
export interface RepositorioArbol {
  vinculos(arbol: Id): Promise<Vinculo[]>
  guardarVinculo(arbol: Id, padre: Id, hijo: Id): Promise<void>
}

// application/vincular-hijo.ts
export const vincularHijo =
  (repo: RepositorioArbol) =>
  async (arbol: Id, padre: Id, hijo: Id): Promise<void> => {
    if (creaCiclo(await repo.vinculos(arbol), padre, hijo)) throw new CicloError()
    await repo.guardarVinculo(arbol, padre, hijo)
  }
```

Los tests unitarios pasan un repositorio en memoria. La aplicación pasa el de Supabase.

## Alternativas consideradas

| Alternativa | Por qué no |
| --- | --- |
| **Clean Architecture estricta** | Comparte la regla de dependencia, pero añade controladores, presenters y modelos de vista. Next.js y React ya cubren ese papel, así que serían capas que solo pasan datos. |
| **Monolito por capas técnicas** | Cada cambio funcional se reparte por controladores, servicios y repositorios de toda la aplicación. |
| **Microservicios** | Aportan autonomía entre equipos, y aquí hay una sola persona. Añaden red, despliegues y consistencia distribuida. |
| **Arquitectura orientada a eventos** | No hay procesos asíncronos que la justifiquen y complica la depuración. |

## Consecuencias

**A favor**

- Las reglas del árbol se prueban sin navegador ni Supabase.
- Cambiar un proveedor afecta a su adaptador, no al dominio.
- Los cambios son localizables. Añadir un tipo de vínculo toca `arbol` y una migración, no `auth` ni `fotos`.
- La carga inicial del Excel, que se hace una sola vez, reutiliza los mismos casos de uso y pasa por las mismas reglas.

**En contra**

- Hay más ficheros que llamando a Supabase directamente desde los componentes.
- Exige disciplina: un puerto con un adaptador que no aporta nada es ceremonia.
- Las reglas de integridad se comprueban también en PostgreSQL, así que hay que mantener las dos versiones alineadas.

## Cómo se verifica

- Una regla de ESLint hace fallar el análisis si `domain` importa React, Next.js o Supabase, o si un módulo importa otro.
- Los tests de `domain` y `application` se ejecutan sin servicios externos.
- Los mismos casos de negocio se prueban contra el dominio y contra PostgreSQL.

## Cuándo revisarla

- Si un módulo necesita desplegarse o escalar por separado.
