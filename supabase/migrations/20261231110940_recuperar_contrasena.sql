-- Motivo: spec 003 (#21). Recuperar la contraseña: contar el minuto entre envíos también en las cuentas
--   completas y dejar al servidor saber, sin gastarlo, de qué tipo es un enlace (registro o recuperación).
--   Además corrige que una cuenta pendiente quedara como completa al pedir otro enlace: Auth le vacía la
--   contraseña, y el trigger de 20261229203809_crear_cuentas.sql lo contaba como haber elegido una.
-- Efecto sobre los datos existentes: ninguno se modifica (las cuentas ya marcadas por ese fallo siguen
--   como completas y entran recuperando la contraseña). La columna nueva queda vacía. Compatible con la
--   versión publicada: estado_para_enlace conserva firma y valores, y enlace_vigente no cambia (se retira
--   en una migración posterior).
-- Cómo revertir (antes hay que revertir el código; en este orden, sin perder cuentas ni árboles):
--   1. Ejecutar de nuevo, como `create or replace`, privado.completar_cuenta() y
--      public.estado_para_enlace(text) tal como están en 20261229203809_crear_cuentas.sql.
--   2. drop function public.con_enlace_vigente(text);
--      drop function public.tipo_de_enlace(text);
--      drop view privado.enlaces_vigentes;
--      alter table privado.cuentas drop column ultimo_envio_en;
--   El trigger corregido puede quedarse: vale para las dos versiones.

-- Auth borra la hora del último envío al cambiar la contraseña: se guarda aquí para no perder el minuto.
alter table privado.cuentas add column ultimo_envio_en timestamptz;

create or replace function privado.completar_cuenta() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  insert into privado.cuentas as c (usuario_id, ultimo_envio_en)
  values (new.id, greatest(old.confirmation_sent_at, old.recovery_sent_at))
  -- greatest ignora los nulos: un segundo cambio sin envío entre medias no borra la hora guardada.
  on conflict (usuario_id) do update
    set ultimo_envio_en = greatest(c.ultimo_envio_en, excluded.ultimo_envio_en);
  return null;
end
$$;

-- Completa = ha elegido una contraseña. Si Auth la vacía (cuenta sin confirmar que pide otro enlace), no.
drop trigger al_cambiar_la_contrasena on auth.users;
create trigger al_cambiar_la_contrasena
  after update of encrypted_password on auth.users
  for each row
  when (old.encrypted_password is distinct from new.encrypted_password and coalesce(new.encrypted_password, '') <> '')
  execute function privado.completar_cuenta();

-- El minuto entre envíos vale también para las cuentas completas, que ahora reciben el de recuperación.
create or replace function public.estado_para_enlace(email text) returns text
language sql stable security definer set search_path = ''
as $$
  select case
    when u.id is null then 'nueva'
    when greatest(u.confirmation_sent_at, u.recovery_sent_at, c.ultimo_envio_en) > now() - interval '1 minute' then 'reciente'
    when c.usuario_id is not null then 'completa'
    else 'pendiente'
  end
  from (select 1) as una
  left join auth.users u on u.email = lower(estado_para_enlace.email)
  left join privado.cuentas c on c.usuario_id = u.id
$$;

-- Enlaces enviados hace menos de 1 hora. La regla se escribe una sola vez; la vista no se concede a nadie.
create view privado.enlaces_vigentes as
  select u.id as usuario_id, u.email, e.codigo,
    case when c.usuario_id is null then 'registro' else 'recuperacion' end as tipo
  from auth.users u
  cross join lateral (values
    (u.confirmation_token, u.confirmation_sent_at),
    (u.recovery_token, u.recovery_sent_at)) as e (codigo, enviado_en)
  left join privado.cuentas c on c.usuario_id = u.id
  where e.codigo <> '' -- Auth deja vacíos los ya gastados
    and e.enviado_en > now() - interval '1 hour';

create function public.tipo_de_enlace(codigo text) returns text
language sql stable security definer set search_path = ''
as $$ select tipo from privado.enlaces_vigentes e where e.codigo = tipo_de_enlace.codigo $$;

create function public.con_enlace_vigente(email text) returns boolean
language sql stable security definer set search_path = ''
as $$ select exists (select 1 from privado.enlaces_vigentes e where e.email = lower(con_enlace_vigente.email)) $$;

-- Responden lo que no se puede revelar: solo el servidor, con la clave secreta (como en crear_cuentas).
revoke all on function public.tipo_de_enlace(text), public.con_enlace_vigente(text) from public, anon, authenticated;
grant execute on function public.tipo_de_enlace(text), public.con_enlace_vigente(text) to service_role;
