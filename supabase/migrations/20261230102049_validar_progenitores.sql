-- Motivo: spec 002 (#18). Que las reglas de los progenitores de la spec 001 (dos como máximo, uno mismo, vínculo
--   repetido, ciclos y 12 años de diferencia) se cumplan también en Postgres, al añadir un vínculo y al editar un
--   nacimiento, con peticiones directas y simultáneas (RF-21, RF-30 y RF-31).
-- Efecto sobre los datos existentes: ninguno se modifica. La tabla filiaciones aún está vacía en la base de datos
--   real. Las filas anteriores solo se revisan cuando alguien las cambia.
-- Cómo revertir (antes hay que revertir las migraciones posteriores que usen estas funciones):
--   drop trigger validar_vinculos on public.personas;
--   drop function privado.validar_vinculos();
--   drop trigger validar_filiacion on public.filiaciones;
--   drop function privado.validar_filiacion();
--   drop function privado.cumple_edad_minima(text, text);

-- La misma regla que domain/filiacion.ts: si falta alguno de los dos nacimientos, no hay nada que comprobar.
create function privado.cumple_edad_minima(progenitor text, hijo text) returns boolean
language sql immutable set search_path = ''
as $$
  select coalesce(privado.mas_anios(progenitor, 12) <= privado.ultimo_dia(hijo) collate "C", true)
$$;

create function privado.validar_filiacion() returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  nacimiento_hijo text;
  nacimiento_progenitor text;
begin
  -- Como en validar_ficha: a quien no puede escribir no se le valida nada, lo rechaza RLS (P15).
  if auth.uid() is not null and not exists (
    select 1 from public.miembros m
    where m.arbol_id = new.arbol_id and m.usuario_id = auth.uid() and m.rol in ('propietario', 'editor')
  ) then
    return new;
  end if;

  -- La misma clave que las fichas: un vínculo y un cambio de nacimiento tampoco se cruzan (RF-31).
  perform pg_advisory_xact_lock(hashtextextended('arbol:' || new.arbol_id, 0));

  -- Los motivos, en el orden de RF-31 de la spec 001.
  select p.nacimiento into nacimiento_hijo from public.personas p where p.arbol_id = new.arbol_id and p.id = new.hijo_id;
  if not found then
    raise exception 'ficha_no_disponible';
  end if;
  select p.nacimiento into nacimiento_progenitor from public.personas p
    where p.arbol_id = new.arbol_id and p.id = new.progenitor_id;
  if not found then
    raise exception 'ficha_no_disponible';
  end if;
  if new.hijo_id = new.progenitor_id then
    raise exception 'uno_mismo';
  end if;
  if exists (select 1 from public.filiaciones f where f.hijo_id = new.hijo_id and f.progenitor_id = new.progenitor_id) then
    raise exception 'vinculo_repetido';
  end if;
  if (select count(*) from public.filiaciones f where f.hijo_id = new.hijo_id) >= 2 then
    raise exception 'maximo_progenitores';
  end if;
  -- Hay ciclo si el hijo ya es antepasado de quien va a ser su progenitor. UNION visita a cada uno una sola vez.
  if exists (
    with recursive antepasados (id) as (
      select new.progenitor_id
      union
      select f.progenitor_id from public.filiaciones f join antepasados a on f.hijo_id = a.id
    )
    select 1 from antepasados where id = new.hijo_id
  ) then
    raise exception 'ciclo';
  end if;
  if not privado.cumple_edad_minima(nacimiento_progenitor, nacimiento_hijo) then
    raise exception 'edad_minima';
  end if;
  return new;
end
$$;

create trigger validar_filiacion
  before insert on public.filiaciones
  for each row execute function privado.validar_filiacion();

-- Los 12 años al cambiar el nacimiento de una persona ya vinculada (RF-35 de la spec 001). Los triggers del mismo
-- momento van por orden alfabético: este va después de validar_ficha, que ya ha comprobado el rol y los datos,
-- recortado la fecha y tomado el bloqueo del árbol. A quien no puede escribir, RLS no le deja llegar a la fila.
create function privado.validar_vinculos() returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  par text;
begin
  -- Antes los progenitores que los hijos. El detalle lleva los dos id, para poder nombrarlos.
  select v.progenitor_id || ' ' || v.hijo_id into par
  from (
    select 1 as orden, f.progenitor_id, f.hijo_id, p.nacimiento as del_progenitor, new.nacimiento as del_hijo
    from public.filiaciones f join public.personas p on p.id = f.progenitor_id
    where f.hijo_id = new.id
    union all
    select 2, f.progenitor_id, f.hijo_id, new.nacimiento, p.nacimiento
    from public.filiaciones f join public.personas p on p.id = f.hijo_id
    where f.progenitor_id = new.id
  ) as v
  where not privado.cumple_edad_minima(v.del_progenitor, v.del_hijo)
  order by v.orden
  limit 1;

  if found then
    raise exception 'edad_minima' using detail = par;
  end if;
  return new;
end
$$;

create trigger validar_vinculos
  before update on public.personas
  for each row execute function privado.validar_vinculos();
