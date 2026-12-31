# 0002. Clave secreta en el servidor y estado propio de las cuentas

- **Estado:** aceptado (por el usuario el 2026-12-30) <!-- propuesto | aceptado | sustituido por NNNN. Solo el usuario lo acepta -->
- **Fecha:** 2026-12-30
- **Decide:** el usuario

## Contexto

La spec 002 (#18) pide registrarse solo con el email y elegir la contraseña desde un enlace, sin revelar
nunca si un email tiene cuenta (RF-3 y RF-35). Supabase Auth guarda las cuentas y las contraseñas, pero:

- no distingue una cuenta que ya eligió contraseña de una que no terminó el registro;
- saber en qué estado está un email es justo lo que no se puede responder a quien pregunta: si lo
  contestara una función accesible con la clave pública, cualquiera podría consultarlo;
- no ofrece forma de comprobar si un enlace sigue vigente sin gastarlo.

## Decisión

1. **El servidor usa la clave secreta de Supabase** (`SUPABASE_SECRET_KEY`), sin prefijo `NEXT_PUBLIC_`.
   Solo la lee `src/lib/supabase/admin.ts`, con un cliente sin cookies ni sesión guardada: nunca actúa como
   el usuario. Se usa solo para Auth y para las funciones `estado_para_enlace` y `enlace_vigente`, que solo
   puede ejecutar `service_role`.
2. **El estado «cuenta completa» es nuestro:** una fila en `privado.cuentas`, fuera de la API, que crea un
   trigger de `auth.users` cuando cambia la contraseña. Se guarda en la misma transacción que la contraseña.
3. **Registrar y reenviar usan `signInWithOtp`**, después de preguntar el estado (`nueva`, `pendiente`,
   `reciente` o `completa`). Solo se envía a `nueva` y `pendiente`; al pedir otro enlace, solo a
   `pendiente`. El envío sale del cliente de la clave secreta, que no usa PKCE, para que el enlace sirva en
   otro navegador. Se hace con `after()`, después de responder.

## Alternativas consideradas

| Alternativa | Por qué no |
| --- | --- |
| `signUp` con una contraseña aleatoria, sin clave secreta | No reenvía a quien confirmó y no terminó: esa cuenta quedaría perdida |
| Una función de estado accesible con la clave pública | Revelaría qué emails tienen cuenta |
| Dar la cuenta por completa con `email_confirmed_at` | Se rellena al gastar el enlace, aunque la contraseña no llegue a guardarse |
| Guardar el estado en `user_metadata` | Lo puede cambiar el propio usuario |

## Consecuencias

**A favor**

- La misma respuesta, en contenido y en tiempo, para cualquier email.
- No hay estados a medias entre la contraseña y la cuenta completa.

**En contra**

- Hay un acceso privilegiado en el servidor: quien obtuviera la clave saltaría RLS. Hay que configurarla en
  cada entorno y rotarla si se filtra.
- Las dos funciones leen `auth.users`, una tabla interna: una actualización de Supabase podría romperlas.
- La API de Auth sigue siendo pública: quien tenga la URL y la clave pública puede llamarla sin pasar por
  la aplicación. Se reduce no enviando la clave pública al navegador.
- `after()` no reintenta si el servidor se corta, y dos peticiones simultáneas podrían enviar dos correos
  (solo sirve el último).

## Cómo se verifica

- Búsqueda de `SUPABASE_SECRET_KEY` en `src/`: solo aparece en `src/lib/supabase/admin.ts`.
- Tras el build, la clave no aparece en `.next/static`.
- `test/integration/auth/` comprueba los permisos de las funciones y lo que se da por hecho de Auth.

## Cuándo revisarla

- Si Supabase ofrece el estado de la cuenta o la vigencia de un enlace sin leer `auth.users`.
- Si aparece otro uso para la clave secreta, por ejemplo las invitaciones (HU-11).
- Si el abuso del registro o los envíos perdidos obligan a usar una cola.

## Nota (2026-12-31, spec 003, #21)

La decisión no cambia; se amplía su uso. La clave secreta llama además a `tipo_de_enlace` y
`con_enlace_vigente` (solo `service_role`), y `enlace_vigente` queda sin uso, pendiente de retirar.
La recuperación de contraseña no usa la API de administración: gasta el enlace y cambia la contraseña
con la sesión del propio usuario.
