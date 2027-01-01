-- Motivo: spec 004 (#23). Que un progenitor que dejaría a dos personas que son pareja como ascendiente y descendiente
--   se rechace también en Postgres, con peticiones directas y simultáneas (RF-14, RF-31 y RF-32). Rehace
--   validar_filiacion: es la de la spec 002, con ese motivo al final.
-- Efecto sobre los datos existentes: ninguno. La versión publicada sigue igual: sin parejas, la regla nueva no
--   rechaza nada.
-- Cómo revertir (el trigger no cambia): ejecutar el `create function privado.validar_filiacion()` de
--   20261230102049_validar_progenitores.sql, entero, cambiando `create function` por `create or replace function`.

create or replace function privado.validar_filiacion() returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  nacimiento_hijo text;
  nacimiento_progenitor text;
  pareja text;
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

  -- Los motivos, en el orden de RF-31 de la spec 001; el de las parejas, el último (004/RF-14).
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
  -- Con el vínculo, los ascendientes del progenitor (y él) pasan a serlo del hijo y de sus descendientes: ninguna
  -- pareja puede tener una persona a cada lado. De las afectadas se nombra la que tenga primero a la primera
  -- persona de la lista (001/RF-22) y, a igualdad, a la segunda. El detalle lleva los dos id.
  with recursive arriba (id) as (
    select new.progenitor_id
    union
    select privado.ascendientes(new.progenitor_id)
  ),
  abajo (id) as (
    select new.hijo_id
    union
    select f.hijo_id from public.filiaciones f join abajo a on f.progenitor_id = a.id
  ),
  lista (id, lugar) as (
    select p.id, row_number() over (
      order by p.apellidos = '', p.apellidos collate privado.alfabetico, p.nombre collate privado.alfabetico,
        privado.primer_dia(p.nacimiento), p.creada_en
    )
    from public.personas p
    where p.arbol_id = new.arbol_id
  )
  select p.persona_a_id || ' ' || p.persona_b_id into pareja
  from public.parejas p
  join lista a on a.id = p.persona_a_id
  join lista b on b.id = p.persona_b_id
  where p.arbol_id = new.arbol_id
    and (
      (p.persona_a_id in (select id from arriba) and p.persona_b_id in (select id from abajo))
      or (p.persona_b_id in (select id from arriba) and p.persona_a_id in (select id from abajo))
    )
  order by least(a.lugar, b.lugar), greatest(a.lugar, b.lugar)
  limit 1;

  if found then
    raise exception 'pareja_parentesco' using detail = pareja;
  end if;
  return new;
end
$$;
