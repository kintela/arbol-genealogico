-- Datos de prueba para Supabase LOCAL: se cargan en cada `supabase db reset` (y antes de cada npm run test:e2e).
-- Nunca se aplican al proyecto remoto: `npm run db:push` solo sube migraciones.
--
-- Tres cuentas ficticias y completas, con la contraseña robles-1867, una por cada rol sobre «Familia Robles»:
--   ana.prueba@example.com   Propietaria
--   eva.prueba@example.com   Editora
--   luis.prueba@example.com  Lector, sin árbol propio

-- Auth no admite nulos en los códigos y cambios de email pendientes: van vacíos.
insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data,
  created_at, updated_at, confirmation_token, recovery_token, email_change_token_new, email_change
)
select
  '00000000-0000-0000-0000-000000000000', cuenta.id::uuid, 'authenticated', 'authenticated', cuenta.email,
  extensions.crypt('robles-1867', extensions.gen_salt('bf')), now(),
  '{"provider":"email","providers":["email"]}', '{}', now(), now(), '', '', '', ''
from (values
  ('5eed0000-0000-4000-8000-00000000000a', 'ana.prueba@example.com'),
  ('5eed0000-0000-4000-8000-00000000000e', 'eva.prueba@example.com'),
  ('5eed0000-0000-4000-8000-000000000010', 'luis.prueba@example.com')
) as cuenta (id, email);

insert into auth.identities (provider_id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
select id::text, id, jsonb_build_object('sub', id::text, 'email', email), 'email', now(), now(), now()
from auth.users where email like '%.prueba@example.com';

-- Completas: han elegido contraseña (lo que en la aplicación apunta el trigger).
insert into privado.cuentas (usuario_id) select id from auth.users where email like '%.prueba@example.com';

insert into public.arboles (id, nombre, propietario_id)
values ('5eed0000-0000-4000-8000-0000000000a1', 'Familia Robles', '5eed0000-0000-4000-8000-00000000000a');

insert into public.miembros (arbol_id, usuario_id, rol) values
  ('5eed0000-0000-4000-8000-0000000000a1', '5eed0000-0000-4000-8000-00000000000a', 'propietario'),
  ('5eed0000-0000-4000-8000-0000000000a1', '5eed0000-0000-4000-8000-00000000000e', 'editor'),
  ('5eed0000-0000-4000-8000-0000000000a1', '5eed0000-0000-4000-8000-000000000010', 'lector');

insert into public.personas (id, arbol_id, nombre, apellidos, nacimiento) values
  ('5eed0000-0000-4000-8000-0000000000f1', '5eed0000-0000-4000-8000-0000000000a1', 'Juan', 'Robles', '1842'),
  ('5eed0000-0000-4000-8000-0000000000f2', '5eed0000-0000-4000-8000-0000000000a1', 'Marta', 'Robles', '1867-03'),
  ('5eed0000-0000-4000-8000-0000000000f3', '5eed0000-0000-4000-8000-0000000000a1', 'Elena', 'Gil', '1845');

insert into public.filiaciones (arbol_id, hijo_id, progenitor_id) values
  ('5eed0000-0000-4000-8000-0000000000a1', '5eed0000-0000-4000-8000-0000000000f2', '5eed0000-0000-4000-8000-0000000000f1');

-- El par se guarda con la persona de id menor primero.
insert into public.parejas (arbol_id, persona_a_id, persona_b_id, tipo, inicio) values
  ('5eed0000-0000-4000-8000-0000000000a1', '5eed0000-0000-4000-8000-0000000000f1', '5eed0000-0000-4000-8000-0000000000f3', 'casados', '1866-05');
