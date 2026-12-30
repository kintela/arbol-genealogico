-- Motivo: spec 002 (#18). Que las reglas de las fichas de la spec 001 (nombre, longitudes, espacios, fechas y
--   500 fichas por árbol) se cumplan también en Postgres, con peticiones directas y simultáneas (RF-40, RF-52).
-- Efecto sobre los datos existentes: ninguno se modifica. La tabla personas aún está vacía en la base de datos
--   real. Las filas anteriores solo se revisan cuando alguien las cambia.
-- Cómo revertir (en este orden; antes hay que revertir las migraciones posteriores que usen estas funciones):
--   drop trigger validar_ficha on public.personas;
--   drop function privado.validar_ficha();
--   drop function privado.hoy_madrid(timestamptz);
--   drop function privado.mas_anios(text, integer);
--   drop function privado.ultimo_dia(text);
--   drop function privado.primer_dia(text);
--   drop function privado.es_fecha_parcial(text);

-- Las fechas parciales son texto AAAA, AAAA-MM o AAAA-MM-DD, como en domain/fecha-parcial.ts, y se comparan
-- con COLLATE "C" para que no dependa del idioma de la base de datos. [0-9] y no \d, que admite otros dígitos.
create function privado.es_fecha_parcial(fecha text) returns boolean
language plpgsql immutable set search_path = ''
as $$
declare
  anio integer;
  mes integer;
begin
  if fecha !~ '^[0-9]{4}(-[0-9]{2}(-[0-9]{2})?)?$' then
    return false;
  end if;
  anio := left(fecha, 4)::integer;
  mes := nullif(substr(fecha, 6, 2), '')::integer;
  if anio = 0 or mes not between 1 and 12 then
    return false;
  end if;
  -- Sin mes o sin día, no queda nada que comprobar
  return length(fecha) < 10
    or right(fecha, 2)::integer between 1
      and extract(day from make_date(anio, mes, 1) + interval '1 month' - interval '1 day');
end
$$;

create function privado.primer_dia(fecha text) returns text
language sql immutable set search_path = ''
as $$ select left(fecha || '-01-01', 10) $$;

create function privado.ultimo_dia(fecha text) returns text
language sql immutable set search_path = ''
as $$
  select case length(fecha)
    when 10 then fecha
    else to_char(
      make_date(left(fecha, 4)::integer, coalesce(nullif(substr(fecha, 6, 2), '')::integer, 12), 1)
        + interval '1 month' - interval '1 day',
      'YYYY-MM-DD')
  end
$$;

-- El primer día en que se cumplen esos años: quien nació un 29 de febrero, el 1 de marzo si no es bisiesto.
create function privado.mas_anios(fecha text, anios integer) returns text
language sql immutable set search_path = ''
as $$
  select lpad(anio::text, greatest(4, length(anio::text)), '0') || case
    when dia = '-02-29' and not (anio % 4 = 0 and anio % 100 <> 0 or anio % 400 = 0) then '-03-01'
    else dia
  end
  from (select left(fecha, 4)::integer + anios as anio, substr(privado.primer_dia(fecha), 5) as dia) as partes
$$;

-- El instante entra por parámetro para poder probar las noches de invierno y de verano.
create function privado.hoy_madrid(ahora timestamptz default now()) returns text
language sql stable set search_path = ''
as $$ select to_char(ahora at time zone 'Europe/Madrid', 'YYYY-MM-DD') $$;

create function privado.validar_ficha() returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  hoy text := privado.hoy_madrid();
begin
  -- En un alta, los triggers van antes que RLS (P15). A quien no puede escribir no se le valida nada: lo
  -- rechaza RLS, sin decir nada del árbol. Sin sesión de usuario es SQL de administración, que sí cumple las reglas.
  if auth.uid() is not null and not exists (
    select 1 from public.miembros m
    where m.arbol_id = new.arbol_id and m.usuario_id = auth.uid() and m.rol in ('propietario', 'editor')
  ) then
    return new;
  end if;

  -- Una escritura por árbol cada vez (P15): cada consulta ve lo que ya guardaron las demás (RF-31).
  perform pg_advisory_xact_lock(hashtextextended('arbol:' || new.arbol_id, 0));

  new.nombre := coalesce(privado.recortar(new.nombre), '');
  new.apellidos := privado.recortar(new.apellidos);
  new.nacimiento := nullif(privado.recortar(new.nacimiento), '');
  new.defuncion := nullif(privado.recortar(new.defuncion), '');

  if new.nombre = '' then
    raise exception 'nombre.obligatorio';
  end if;
  if char_length(new.nombre) > 100 then
    raise exception 'nombre.demasiado_largo';
  end if;
  if char_length(new.apellidos) > 100 then
    raise exception 'apellidos.demasiado_largo';
  end if;
  if not privado.es_fecha_parcial(new.nacimiento) then
    raise exception 'nacimiento.no_valida';
  end if;
  -- Futura es la que es seguro posterior a hoy: ni su primer día ha llegado
  if privado.primer_dia(new.nacimiento) > hoy collate "C" then
    raise exception 'nacimiento.futura';
  end if;
  if not privado.es_fecha_parcial(new.defuncion) then
    raise exception 'defuncion.no_valida';
  end if;
  if privado.primer_dia(new.defuncion) > hoy collate "C" then
    raise exception 'defuncion.futura';
  end if;
  if privado.ultimo_dia(new.defuncion) < privado.primer_dia(new.nacimiento) collate "C" then
    raise exception 'defuncion.anterior_al_nacimiento';
  end if;
  -- Después de los datos, como la aplicación. En varias filas de golpe, cada una ve las anteriores.
  if tg_op = 'INSERT' and (select count(*) from public.personas p where p.arbol_id = new.arbol_id) >= 500 then
    raise exception 'limite_de_fichas';
  end if;
  return new;
end
$$;

create trigger validar_ficha
  before insert or update on public.personas
  for each row execute function privado.validar_ficha();
