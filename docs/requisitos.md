# Documento de requisitos: Árbol genealógico (app multi-familia)

Es el *qué* de toda la aplicación. El *cómo* vive en `docs/adr/` y `docs/modelo-dominio.md`. Cada spec de `specs/` detalla una o varias HU de este documento y las cita en su campo «Origen».

## 1. Introducción

Aplicación web **de uso general**: cualquier familia puede crear su propio árbol genealógico, editarlo y compartirlo con sus familiares. La familia Martínez es solo el primer caso real: existe como Excel hecho a mano (383 fichas) y se aprovecha como datos semilla del sistema, sin que la app dependa de ella. Es el TFM de un máster de IA, evaluado por un profesor que debe poder lanzarla desde Docker, y además será una app real publicada en Vercel (arbolgenealogico.kintela.es).

## 2. Actores

| Actor | Descripción |
| --- | --- |
| Usuario registrado | Cualquier persona con cuenta. Puede crear un árbol propio (D8) y aceptar invitaciones a los de otros. |
| Propietario | Usuario que creó un árbol concreto: lo edita, invita familiares y asigna roles. El rol es por árbol, no por cuenta. |
| Editor | Invitado con permiso para modificar personas, parentescos y fotos. |
| Lector | Invitado que solo consulta el árbol. |
| Invitado pendiente | Persona con una invitación por email aún sin aceptar. |
| Evaluador (profesor) | Lanza la app en Docker con cuentas demo. |
| Sistema | Valida reglas, envía correos desde info@kintela.es, protege fotos. |

## 3. Glosario

- **Persona**: ficha de un miembro de la familia.
- **Filiación**: vínculo progenitor → hijo.
- **Pareja**: vínculo simétrico entre dos personas.
- **Árbol**: conjunto de personas y vínculos, compartible con varias cuentas.
- **Miembro**: cuenta con acceso a un árbol y un rol.

## 4. Restricciones

- Next.js + React + TypeScript; Supabase (Auth, Postgres, Storage); React Flow para el diagrama.
- Arquitectura hexagonal y SOLID; desarrollo con SDD y TDD completo (Vitest, integración contra Supabase local, Playwright).
- Migraciones obligatorias para la base de datos.
- Entrega: `docker compose up --build` con Supabase self-hosted completo.
- Producción: Vercel, dominio arbolgenealogico.kintela.es, correo desde info@kintela.es (Hostalia).
- El Excel Martínez es una carga única de datos semilla; la app no ofrece importar Excels a los usuarios.
- Aislamiento total entre familias: un usuario nunca ve árboles de los que no es miembro.

## 5. Dudas y decisiones

### Decididas (2026-12-28)

| # | Duda | Impacto | Decisión |
| --- | --- | --- | --- |
| D1 | ¿Un Editor puede invitar a otros? | Permisos, RLS | No; solo el Propietario. |
| D2 | ¿Qué pasa con la foto y los vínculos al borrar una persona? | Integridad, Storage | Borrado en cascada de vínculos y foto, con confirmación. |
| D3 | ¿Puede un usuario ser miembro de árboles ajenos? | Modelo de datos, UI | Sí: lista «Mis árboles» con el propio (máx. 1) y los compartidos con él. |
| D4 | ¿Las parejas pueden ser varias a la vez o sucesivas? | Regla 4 del modelo | Varias, también a la vez, con tipo (casados, separados, pareja de hecho, pareja) y fechas opcionales de inicio y de fin. |
| D5 | ¿Cuánto caduca una invitación? | `Invitacion.caduca` | 7 días. |
| D6 | ¿Quién puede ver las fotos de personas fallecidas hace mucho? | Privacidad | Igual que el resto: solo miembros. |
| D7 | ¿Se permite autoregistro sin invitación? | Seguridad | Sí, abierto a cualquiera: crea su propio árbol o acepta una invitación. |
| D8 | ¿Hay límite de árboles por cuenta? | Almacenamiento, coste Supabase | 1 árbol propio por cuenta, de momento. Los árboles compartidos no cuentan. El modelo admite varios; el límite es una regla configurable. |
| D9 | ¿Cómo se protegen los datos de personas vivas (RGPD)? | Legal, privacidad | Árboles privados por defecto; aviso de uso responsable y borrado de árbol y cuenta. |
| D10 | ¿Qué árbol ve el profesor en su Docker? El repositorio es público y el árbol real contiene datos de personas vivas. | Privacidad, entrega | Un árbol ficticio en el repositorio; el real se carga en producción y, para probar antes, en la base local del responsable. Nunca entra en el repositorio. |

### Abiertas

Ninguna por ahora.

## 6. Requisitos funcionales (historias y criterios)

Prioridad MoSCoW: M = Must, S = Should, C = Could, W = Won't (por ahora). Los identificadores no se reutilizan ni se renumeran: una HU nueva toma el siguiente número libre.

### Cuentas y acceso

**HU-01 (M).** Como visitante, quiero registrarme e iniciar sesión con email y password, para acceder a mis árboles.
- DADO un email sin cuenta, CUANDO me registro solo con ese email, ENTONCES recibo un correo con un enlace y todavía no accedo.
- DADO un enlace válido, CUANDO lo abro y elijo una contraseña válida, ENTONCES la cuenta queda completa y accedo.
- DADA una cuenta pendiente de completar, CUANDO vuelvo a registrarme o pido otro enlace, ENTONCES recibo uno nuevo con el que elegir la contraseña.
- DADO un email que ya tiene cuenta, CUANDO alguien intenta registrarse con él, ENTONCES la pantalla muestra «Revisa tu correo», igual que con un email nuevo (para no revelar quién tiene cuenta), y la cuenta existente no cambia.
- DADO credenciales incorrectas, CUANDO intento entrar, ENTONCES veo un error genérico sin revelar qué campo falla.

**HU-02 (S).** Como visitante, quiero iniciar sesión con mi cuenta de Google, para no recordar otra contraseña. Solo en Vercel; en Docker solo email+password.
- DADO el despliegue en Vercel, CUANDO pulso «Entrar con Google», ENTONCES accedo con mi cuenta.
- DADO el despliegue Docker, CUANDO abro el login, ENTONCES no aparece el botón de Google.


**HU-20 (S).** Como usuario registrado, quiero borrar mi cuenta, para que no se conserven mis datos.
- DADO que tengo un árbol propio, CUANDO confirmo el borrado de mi cuenta, ENTONCES se borran la cuenta y ese árbol con sus fichas, vínculos, fotos y accesos, y no puedo volver a entrar.
- DADO que soy miembro de árboles ajenos, CUANDO borro mi cuenta, ENTONCES pierdo el acceso y esos árboles no cambian.
- DADO que no confirmo el borrado, CUANDO lo cancelo, ENTONCES no cambia nada.

**HU-21 (M).** Como usuario registrado, quiero recuperar el acceso si olvido la contraseña, para no perder mi árbol.
- DADO un email con cuenta, CUANDO pido recuperar la contraseña, ENTONCES recibo un enlace para elegir otra.
- DADO un email sin cuenta, CUANDO pido recuperar la contraseña, ENTONCES veo la misma respuesta, sin revelar que no existe.
- DADO un enlace válido, CUANDO elijo una contraseña nueva, ENTONCES entro con ella y la anterior deja de servir.

### Árboles

**HU-17 (M).** Como usuario registrado, quiero crear un árbol propio vacío, para empezar el de mi familia.
- DADO que he iniciado sesión, CUANDO creo un árbol con un nombre, ENTONCES soy su Propietario y está vacío.
- DADO que ya tengo un árbol propio, CUANDO intento crear otro, ENTONCES se rechaza con un mensaje claro (límite de 1 por cuenta).
- DADO que soy miembro de árboles ajenos, CUANDO creo mi primer árbol propio, ENTONCES se permite: los compartidos no cuentan para el límite.
- DADO que soy miembro de otros árboles, CUANDO abro «Mis árboles», ENTONCES veo el mío y los compartidos conmigo, con mi rol en cada uno.
- DADO que soy Propietario de un árbol, CUANDO cambio su nombre por otro válido, ENTONCES el árbol muestra el nombre nuevo y conserva sus personas y miembros.

**HU-18 (M).** Como usuario, quiero que mis datos estén aislados de los de otras familias.
- DADO un árbol del que no soy miembro, CUANDO intento acceder por URL o API, ENTONCES se deniega.

**HU-19 (S).** Como Propietario, quiero borrar mi árbol completo con sus fotos, para ejercer el control de mis datos.

### Personas y parentescos

**HU-04 (M).** Como Propietario o Editor, quiero crear y editar fichas de personas, para mantener el árbol al día.
- DADO que soy Editor, CUANDO guardo nombre, apellidos y fechas parciales (`1867`, `1867-03`), ENTONCES la ficha se guarda con esa precisión.
- DADO que soy Lector, CUANDO abro una ficha, ENTONCES no veo opciones de edición.
- DADO un nacimiento o una defunción que no encajan con una pareja de la persona, CUANDO guardo la ficha, ENTONCES se rechaza y no se guarda nada.

**HU-05 (M).** Como Editor, quiero definir progenitores de una persona, para construir el árbol.
- DADO una persona con 2 progenitores, CUANDO añado un tercero, ENTONCES se rechaza.
- DADO A ascendiente de B, CUANDO intento hacer a A hijo de B, ENTONCES se rechaza por ciclo (en TS y en Postgres).
- DADO un progenitor que no puede ser al menos 12 años mayor que el hijo, CUANDO guardo el vínculo o una fecha de nacimiento, ENTONCES se rechaza y no se guarda nada.
- DADO un progenitor que convertiría a dos personas que son pareja en ascendiente y descendiente, CUANDO lo añado, ENTONCES se rechaza.

**HU-06 (M).** Como Editor, quiero registrar parejas, para reflejar uniones.
- DADO la pareja (A,B), CUANDO registro (B,A), ENTONCES se trata como la misma pareja.
- DADO una persona, CUANDO la emparejo consigo misma, ENTONCES se rechaza.
- DADO dos personas del árbol, CUANDO registro su pareja con un tipo (casados, separados, pareja de hecho o pareja) y, si las conozco, las fechas de inicio y de fin, ENTONCES se guarda y aparece en las dos fichas.
- DADO una fecha de fin anterior a la de inicio, o fechas que no encajan con un nacimiento o una defunción, CUANDO la guardo, ENTONCES se rechaza.
- DADO dos personas que son ascendiente y descendiente, o que seguro no coincidieron en vida, CUANDO las emparejo, ENTONCES se rechaza.
- DADO personas de árboles distintos, CUANDO intento emparejarlas, ENTONCES se rechaza.
- DADO una pareja registrada, CUANDO pido quitarla, ENTONCES se me pide confirmación antes de borrarla.
- DADO que soy Lector, CUANDO abro una ficha, ENTONCES veo sus parejas pero no puedo modificarlas.

**HU-07 (M).** Como Editor, quiero corregir un parentesco puesto al revés, para arreglar errores sin borrar y recrear.
- DADO A padre de B por error, CUANDO uso «invertir vínculo», ENTONCES B pasa a ser padre de A en una operación atómica y se revalidan los ciclos.
- DADO que la inversión crearía un ciclo, CUANDO la intento, ENTONCES no cambia nada.

**HU-08 (M).** Como usuario con acceso, quiero ver el árbol como diagrama, para entender la familia.
- DADO un árbol, CUANDO lo abro, ENTONCES veo las personas con padres sobre hijos y parejas a la misma altura.
- DADO que arrastro una ficha, CUANDO la suelto, ENTONCES su posición se guarda.

**HU-09 (S).** Como usuario con acceso, quiero buscar personas por nombre, para localizar una ficha rápido.

**HU-10 (S).** Como Editor, quiero adjuntar fotos privadas a una persona, para ilustrar la ficha.
- DADO una foto subida, CUANDO una cuenta sin acceso al árbol pide la URL, ENTONCES se deniega.

**HU-22 (S).** Como Propietario o Editor, quiero borrar fichas de personas, para corregir errores y retirar datos.
- DADA una persona con vínculos, CUANDO confirmo su borrado, ENTONCES se borran su ficha, sus vínculos y su foto, y el resto de personas se conserva (D2).
- DADO que no confirmo el borrado, CUANDO lo cancelo, ENTONCES no cambia nada.
- DADO que soy Lector, CUANDO abro una ficha, ENTONCES no veo la opción de borrarla.

### Compartir

**HU-11 (M).** Como Propietario, quiero invitar a un familiar por email con rol Lector o Editor, para compartir el árbol.
- DADO que soy Propietario, CUANDO introduzco un email y un rol, ENTONCES se envía desde info@kintela.es un enlace de invitación.
- DADO un invitado que abre el enlace, CUANDO se registra o inicia sesión, ENTONCES ve el árbol con su rol.
- DADO un enlace caducado, CUANDO se abre, ENTONCES se rechaza y se ofrece pedir otra invitación.

**HU-12 (S).** Como Propietario, quiero cambiar o revocar el rol de un miembro, para controlar el acceso.

**HU-23 (S).** Como Propietario, quiero traspasar la propiedad de mi árbol a otro usuario, para que su familia lo gestione.
- DADO un árbol mío, CUANDO traspaso la propiedad a otro usuario y este la acepta, ENTONCES pasa a ser su Propietario.
- DADO un destinatario que ya tiene un árbol propio, CUANDO intento el traspaso, ENTONCES se rechaza (D8).

### Carga inicial

**HU-13 (M).** Como desarrollador, quiero cargar una sola vez el Excel Martínez como árbol semilla con un script y revisión manual, para tener datos reales.
- DADO el Excel, CUANDO ejecuto el script, ENTONCES genera un informe de dudas (padres y parejas inferidos por geometría) antes de cargar nada.
- DADO el informe revisado, CUANDO confirmo, ENTONCES las fichas del Excel aprobadas en el informe se cargan en el árbol «LosMartinez», ya creado y vacío, como cualquier otro árbol.
- DADO el repositorio público, CUANDO se revisa su contenido, ENTONCES no contiene el Excel, el informe ni datos reales de la familia: el árbol real vive solo en producción y en la base local del responsable (D10).

### Entrega

**HU-14 (M).** Como Evaluador, quiero lanzar la app con `docker compose up --build`, para evaluarla sin instalar nada más.
- DADO Docker instalado, CUANDO ejecuto el comando, ENTONCES arranca app y Supabase con cuentas demo.
- DADO el entorno Docker recién arrancado, CUANDO entro con una cuenta demo, ENTONCES veo un árbol ficticio de ejemplo (D10).

**HU-15 (W).** Que los usuarios importen Excels o árboles externos (GEDCOM incluido). Solo hay carga semilla.


## 7. Requisitos no funcionales

| ID | Categoría | Requisito |
| --- | --- | --- |
| RNF-1 | Seguridad | Las contraseñas las gestiona Supabase Auth (hash). Fotos en bucket privado con RLS por miembro. |
| RNF-2 | Integridad | Las reglas del árbol (ciclos, máx. 2 progenitores, pareja única) se validan en TS y en Postgres, con los mismos tests contra ambas capas. |
| RNF-3 | Rendimiento | El diagrama de 383 personas carga en menos de 3 s y se puede arrastrar con fluidez. |
| RNF-4 | Portabilidad | `docker compose up --build` funciona en una máquina limpia con solo Docker. |
| RNF-5 | Mantenibilidad | Arquitectura hexagonal y SOLID; cada fase empieza con una prueba que falla. |
| RNF-6 | Compatibilidad | Funciona en Chrome, Safari y Firefox actuales. |
| RNF-7 | Multi-tenencia | Todas las tablas llevan `arbol_id` y RLS por miembro; tests que prueban que una familia no accede a otra. |
| RNF-8 | Privacidad | Árboles privados por defecto; borrado de árbol y de cuenta elimina datos y fotos. |
| RNF-9 | Escalabilidad | Soporta muchos árboles; el rendimiento de RNF-3 se mide con árboles de varios cientos de personas. |

## 8. Trazabilidad con las specs

| Aquí | En la spec (`specs/NNN-nombre/spec.md`) |
| --- | --- |
| HU | Campo «Origen» e «Historias de usuario», con el mismo ID |
| Criterios Dado/Cuando/Entonces | Requisitos RF en EARS y su tabla de ejemplos con valores reales |
| RNF | «Requisitos no funcionales»: solo los que apliquen, citados por ID |
| Dudas decididas (D) | Se dan por resueltas; las nuevas van como `[NECESITA ACLARACIÓN]` |

Los RF son propios de cada spec (RF-1, RF-2…) y no se listan aquí. Una spec puede cubrir varias HU, y una HU grande puede repartirse en varias specs.

## 9. Cómo evoluciona este documento

1. **Idea**: se anota en «Ideas pendientes», sin compromiso.
2. **Requisito**: si se decide hacerla, se escribe como HU con criterios y prioridad MoSCoW, y se resuelven sus dudas. La aprueba el responsable.
3. **Spec**: `/sdd-spec` la detalla y cita la HU en «Origen».
4. **TDD**: cada ejemplo de la spec se convierte en un test que falla; después, el código.
5. **ADR**: solo si la decisión cambia la arquitectura o una restricción (`docs/adr/`).

Todo cambio funcional relevante (§4.1 de `docs/constitution.md`) parte de una HU. Los cambios pequeños no la necesitan. Si cambia una HU existente, se edita aquí en la misma rama que su spec.

### Ideas pendientes

- Importar GEDCOM (HU-15, Won't por ahora).
- Varios árboles propios por cuenta (hoy limitado a 1, D8).
- Exportar el árbol a PDF
- Distinguir entre padres biológicos y adoptivos
- Landing Page
- SEO
- Añadir mas de una foto por persona
- PWA

### Registro de cambios

- 2026-12-28: primera versión; alcance multi-familia; límite de 1 árbol propio por cuenta (D8); dudas D1 a D10 decididas.
- 2026-12-28: se retiran HU-03 (Passkey) y HU-16 (email en cada inicio de sesión); sus números no se reutilizan.
- 2026-12-29: HU-05 pasa de avisar a rechazar cuando el progenitor no puede ser al menos 12 años mayor que el hijo (issue #13).
- 2026-12-29: HU-01 pide solo el email al registrarse y la contraseña se elige al abrir el enlace del correo; HU-17 permite al Propietario cambiar el nombre del árbol; se añaden HU-20 (borrar la cuenta), HU-21 (recuperar la contraseña) y HU-22 (borrar fichas) (issue #18).
- 2026-12-31: HU-21 se detalla en la spec 003; se admite elegir como nueva la contraseña que ya se tenía, y en ese caso la anterior sigue sirviendo porque es la misma (issue #21).
- 2026-12-31: D4 y HU-06 cambian el «estado» de la pareja por un tipo y fechas de inicio y de fin; HU-04, HU-05 y HU-06 recogen las reglas de parejas de la spec 004 (issue #23).
- 2027-01-01: HU-13 carga las fichas aprobadas en el árbol «LosMartinez», ya creado y vacío; D10 admite los datos reales en la base local del responsable para probar; se añade HU-23 (traspasar la propiedad de un árbol) (issue #24).
