-- Motivo: spec 002 (#18). Crear un árbol con su Propietario en un solo paso, con el límite de árboles
--   propios y un nombre válido, también con peticiones directas y simultáneas.
-- Efecto sobre los datos existentes: ninguno se modifica. Añade el límite, con valor 1. La tabla arboles
--   aún está vacía en la base de datos real.
-- Cómo revertir (en este orden; antes hay que revertir las migraciones posteriores que usen privado.recortar):
--   drop function public.crear_arbol(text);
--   drop trigger validar_nombre on public.arboles;
--   drop function privado.validar_arbol();
--   drop function privado.recortar(text);
--   drop function public.limite_arboles_propios();
--   drop table privado.ajustes;  -- se pierde el límite configurado
-- Para cambiar el límite, sin migración de esquema: update privado.ajustes set limite_arboles_propios = 2;

-- Una sola fila. El límite es el mismo para la aplicación y para crear_arbol (P18, RF-16).
create table privado.ajustes (
  unica boolean primary key default true check (unica),
  limite_arboles_propios integer not null check (limite_arboles_propios > 0)
);
alter table privado.ajustes enable row level security;
insert into privado.ajustes (limite_arboles_propios) values (1);

create function public.limite_arboles_propios() returns integer
language sql stable security definer set search_path = ''
as $$ select limite_arboles_propios from privado.ajustes $$;

-- Lo mismo que quita trim() de JavaScript (RF-52). La clase \s de Postgres no coincide.
create function privado.recortar(texto text) returns text
language sql immutable set search_path = ''
as $$
  select btrim(texto, E'\u0009\u000A\u000B\u000C\u000D\u0020\u00A0\u1680\u2000\u2001\u2002\u2003\u2004\u2005\u2006\u2007\u2008\u2009\u200A\u2028\u2029\u202F\u205F\u3000\uFEFF')
$$;

-- security definer: authenticated no tiene acceso al esquema privado, y el trigger lo usa.
create function privado.validar_arbol() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  new.nombre := privado.recortar(new.nombre);
  if new.nombre = '' then
    raise exception 'nombre.obligatorio';
  end if;
  if char_length(new.nombre) > 100 then
    raise exception 'nombre.demasiado_largo';
  end if;
  return new;
end
$$;

create trigger validar_nombre
  before insert or update of nombre on public.arboles
  for each row execute function privado.validar_arbol();

create function public.crear_arbol(nombre text) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  nuevo uuid;
begin
  if not public.mi_cuenta_completa() then
    raise exception 'cuenta_pendiente';
  end if;
  -- Una petición por usuario cada vez: la segunda cuenta cuando la primera ya ha guardado (RF-14, RF-31).
  perform pg_advisory_xact_lock(hashtextextended('arboles:' || auth.uid(), 0));
  if (select count(*) from public.arboles a where a.propietario_id = auth.uid()) >= public.limite_arboles_propios() then
    raise exception 'limite_de_arboles';
  end if;
  insert into public.arboles (nombre, propietario_id) values (crear_arbol.nombre, auth.uid()) returning id into nuevo;
  insert into public.miembros (arbol_id, usuario_id, rol) values (nuevo, auth.uid(), 'propietario');
  return nuevo;
end
$$;

revoke all on function public.crear_arbol(text), public.limite_arboles_propios() from public, anon, authenticated;
grant execute on function public.crear_arbol(text), public.limite_arboles_propios() to authenticated;
