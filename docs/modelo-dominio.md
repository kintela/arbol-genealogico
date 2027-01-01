# Modelo de dominio y ER mínimo (borrador)

Desarrolla las HU de `docs/requisitos.md` y sirve para cualquier familia. Alcance: módulos `arbol` y `compartir`. `fotos` y `auth` se añaden después sin tocar esto.

## Entidades del dominio (TypeScript puro)

| Entidad | Campos | Notas |
| --- | --- | --- |
| `Arbol` | id, nombre, propietario | Un árbol puede compartirse con varias cuentas. Cada cuenta tiene como máximo un árbol propio (D8). |
| `Persona` | id, arbolId, nombre, apellidos, nacimiento?, defuncion?, notas?, posicion {x,y}? | Fechas parciales (solo año, o desconocida). El Excel tiene fichas "sin datos". |
| `Filiacion` | arbolId, padreId, hijoId | Arista dirigida progenitor → hijo. Una persona tiene 0..2 progenitores. |
| `Pareja` | id, arbolId, personaAId, personaBId, tipo (casados, separados, pareja de hecho, pareja), inicio?, fin? | Simétrica. Se guarda con A < B para que (A,B) y (B,A) sean la misma pareja. |
| `Miembro` | arbolId, usuarioId, rol (propietario, editor, lector) | Controla quién puede editar. |
| `Invitacion` | arbolId, email, rol, token, caduca | Para el correo de invitación. |

## Reglas de dominio (cada una con su test)

1. Nadie es su propio progenitor ni su propia pareja.
2. Una filiación no crea ciclos (`creaCiclo`).
3. Una persona tiene como máximo 2 progenitores.
4. La pareja es simétrica y única por par de personas. No puede unir a un ascendiente con su descendiente (tampoco al añadir un progenitor) ni a dos personas que seguro no coincidieron en vida. Sus fechas, parciales y opcionales, se rechazan cuando es seguro que el fin es anterior al inicio o que no encajan con un nacimiento o una defunción (spec 004).
5. El progenitor es al menos 12 años mayor que el hijo, cuando ambos nacimientos se conocen. Con fechas parciales solo se bloquea si no puede cumplirse en ningún caso.
6. Las personas, filiaciones y parejas de un árbol pertenecen todas a ese árbol.
7. Solo propietario y editor modifican. El lector solo consulta.
8. Corregir un parentesco al revés es un caso de uso propio, `invertirFiliacion`, y es atómico: borra y crea en una sola operación y revalida los ciclos.
9. Una cuenta es propietaria de un árbol como máximo (HU-17, D8). Los compartidos con ella no cuentan. El límite es configurable, así que no se modela como relación 1:1.
10. Quien no es miembro de un árbol no puede leerlo ni modificarlo (HU-18).

## ER mínimo

```mermaid
erDiagram
  ARBOL ||--o{ PERSONA : contiene
  ARBOL ||--o{ MIEMBRO : "compartido con"
  ARBOL ||--o{ INVITACION : emite
  PERSONA ||--o{ FILIACION : "es padre en"
  PERSONA ||--o{ FILIACION : "es hijo en"
  PERSONA ||--o{ PAREJA : "A"
  PERSONA ||--o{ PAREJA : "B"
  ARBOL { uuid id PK  text nombre  uuid propietario_id }
  PERSONA { uuid id PK  uuid arbol_id FK  text nombre  text apellidos  text nacimiento  text defuncion  text notas  real pos_x  real pos_y }
  FILIACION { uuid arbol_id FK  uuid padre_id FK  uuid hijo_id FK }
  PAREJA { uuid id PK  uuid arbol_id FK  uuid persona_a FK  uuid persona_b FK  text tipo  text inicio  text fin }
  MIEMBRO { uuid arbol_id FK  uuid usuario_id  text rol }
  INVITACION { uuid id PK  uuid arbol_id FK  text email  text rol  text token  timestamptz caduca }
```

## Tablas internas (esquema `privado`, fuera de la API)

- `privado.cuentas` (usuario_id, completada_en, ultimo_envio_en): la cuenta está completa cuando ha elegido contraseña (spec 002); `ultimo_envio_en` conserva la hora del último correo, que Auth borra al cambiar la contraseña (spec 003).
- `privado.ajustes` (limite_arboles_propios): el límite configurable de árboles propios.

`arboles.propietario_id` no se puede leer desde la API: el rol de cada cuenta sale de `miembros`.

## Restricciones que irán en Postgres (las mismas reglas, segunda capa)

- `FILIACION`: PK (padre_id, hijo_id); CHECK padre_id <> hijo_id; trigger anti-ciclos; trigger de máximo 2 progenitores.
- `PAREJA`: CHECK persona_a < persona_b; UNIQUE (persona_a, persona_b).
- Claves foráneas compuestas (arbol_id, persona_id), para que no se mezclen árboles.
- RLS por `MIEMBRO`: lectura a cualquier miembro, escritura a propietario y editor.
- Límite de árboles propios por cuenta: comprobación al crear el árbol, no un UNIQUE sobre `propietario_id`, para poder ampliarlo sin migrar datos.
- Fechas como texto (`1867`, `1867-03`, `1867-03-12`), para guardar la precisión parcial del Excel.

## Siguiente paso

El orden de trabajo lo marcan las HU de `docs/requisitos.md`. Cada una pasa por spec, plan y TDD (constitución, 4). Este modelo sirve de apoyo para el plan.
