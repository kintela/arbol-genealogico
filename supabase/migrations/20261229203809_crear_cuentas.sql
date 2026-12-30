-- Motivo: spec 002 (#18). Distinguir las cuentas completas (con contraseña elegida) de las pendientes, y
--   dejar al servidor mirar el estado de un email y la vigencia de un enlace sin gastarlo.
-- Efecto sobre los datos existentes: ninguno se modifica. Las cuentas que ya hubiera en auth.users quedan
--   pendientes y se completan pidiendo un enlace y eligiendo contraseña.
-- Cómo revertir (en este orden; antes hay que revertir las migraciones posteriores que usen privado):
--   drop trigger al_cambiar_la_contrasena on auth.users;  -- basta esta línea si el trigger fallara
--   drop function public.mi_cuenta_completa();
--   drop function public.enlace_vigente(text);
--   drop function public.estado_para_enlace(text);
--   drop function privado.completar_cuenta();
--   drop table privado.cuentas;  -- se pierde qué cuentas estaban completas
--   drop schema privado;

-- Fuera de la API: PostgREST solo expone public y graphql_public.
create schema privado;

create table privado.cuentas (
  usuario_id uuid primary key references auth.users (id) on delete cascade,
  completada_en timestamptz not null default now()
);
alter table privado.cuentas enable row level security;

-- Completa = ha elegido contraseña DESPUÉS de crearse la cuenta. Las de signInWithOtp ya nacen con una
-- en encrypted_password, y una puesta al crearla no cuenta: solo vale que cambie.
create function privado.completar_cuenta() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  insert into privado.cuentas (usuario_id) values (new.id) on conflict do nothing;
  return null;
end
$$;

create trigger al_cambiar_la_contrasena
  after update of encrypted_password on auth.users
  for each row
  when (old.encrypted_password is distinct from new.encrypted_password)
  execute function privado.completar_cuenta();

create function public.mi_cuenta_completa() returns boolean
language sql stable security definer set search_path = ''
as $$ select exists (select 1 from privado.cuentas where usuario_id = auth.uid()) $$;

create function public.estado_para_enlace(email text) returns text
language sql stable security definer set search_path = ''
as $$
  select case
    when u.id is null then 'nueva'
    when c.usuario_id is not null then 'completa'
    when greatest(u.confirmation_sent_at, u.recovery_sent_at) > now() - interval '1 minute' then 'reciente'
    else 'pendiente'
  end
  from (select 1) as una
  left join auth.users u on u.email = lower(estado_para_enlace.email)
  left join privado.cuentas c on c.usuario_id = u.id
$$;

create function public.enlace_vigente(codigo text) returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from auth.users u
    where enlace_vigente.codigo <> ''
      and not exists (select 1 from privado.cuentas c where c.usuario_id = u.id)
      and ((u.confirmation_token = enlace_vigente.codigo and u.confirmation_sent_at > now() - interval '1 hour')
        or (u.recovery_token = enlace_vigente.codigo and u.recovery_sent_at > now() - interval '1 hour'))
  )
$$;

-- Supabase deja ejecutar toda función de public a anon y authenticated: se revoca y se concede lo justo.
-- Las dos primeras responden lo que no se puede revelar (A1): solo el servidor, con la clave secreta.
revoke all on function public.estado_para_enlace(text), public.enlace_vigente(text), public.mi_cuenta_completa()
  from public, anon, authenticated;
grant execute on function public.estado_para_enlace(text), public.enlace_vigente(text) to service_role;
grant execute on function public.mi_cuenta_completa() to authenticated;

