-- Motivo: spec 004 (#23). Que las reglas de las parejas (ficha no disponible, uno mismo, repetida, ascendiente y
--   descendiente, coincidir en vida, tipo y fechas) se cumplan también en Postgres, con peticiones directas y
--   simultáneas, y que cada par se guarde ordenado (RF-28, RF-31 y RF-32).
-- Efecto sobre los datos existentes: ninguno. La tabla parejas aún no existe en la base de datos real y la versión
--   publicada no la usa.
-- Cómo revertir (antes hay que revertir las migraciones posteriores que usen estas funciones):
--   drop trigger validar_pareja on public.parejas;
--   drop function privado.validar_pareja();
--   drop function privado.ascendientes(uuid);
--   drop function privado.es_seguro_anterior(text, text);
--   drop collation privado.alfabetico;

-- El orden de la lista (001/RF-22), como en domain/orden.ts: en español, sin distinguir tildes ni mayúsculas.
create collation privado.alfabetico (provider = icu, locale = 'es-u-ks-level1', deterministic = false);

-- La misma comparación que domain/fecha-parcial.ts. Si falta una de las dos, es null: no se sabe.
create function privado.es_seguro_anterior(a text, b text) returns boolean
language sql immutable set search_path = ''
as $$ select privado.ultimo_dia(a) < privado.primer_dia(b) collate "C" $$;

-- Los antepasados de una persona, a cualquier distancia. UNION visita a cada uno una sola vez.
create function privado.ascendientes(persona uuid) returns setof uuid
language sql stable set search_path = ''
as $$
  with recursive antepasados (id) as (
    select f.progenitor_id from public.filiaciones f where f.hijo_id = persona
    union
    select f.progenitor_id from public.filiaciones f join antepasados a on f.hijo_id = a.id
  )
  select id from antepasados
$$;

create function privado.validar_pareja() returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  otra uuid;
  una_ficha public.personas;
  otra_ficha public.personas;
  hoy text := privado.hoy_madrid();
  motivo text;
  nombrada uuid;
begin
  -- Como en validar_ficha: a quien no puede escribir no se le valida nada, lo rechaza RLS (P3).
  if auth.uid() is not null and not exists (
    select 1 from public.miembros m
    where m.arbol_id = new.arbol_id and m.usuario_id = auth.uid() and m.rol in ('propietario', 'editor')
  ) then
    return new;
  end if;

  -- La misma clave que fichas y progenitores: una escritura por árbol cada vez, y cada consulta ve lo que ya
  -- guardaron las demás (RF-32).
  perform pg_advisory_xact_lock(hashtextextended('arbol:' || new.arbol_id, 0));

  new.inicio := nullif(privado.recortar(new.inicio), '');
  new.fin := nullif(privado.recortar(new.fin), '');

  if tg_op = 'INSERT' then
    -- El par no tiene orden: se guarda con la persona de id menor primero (P2).
    if new.persona_a_id > new.persona_b_id then
      otra := new.persona_a_id;
      new.persona_a_id := new.persona_b_id;
      new.persona_b_id := otra;
    end if;

    -- Primero los motivos por las personas, en el orden de RF-33. Las dos fichas, del árbol de la pareja (RF-28).
    select * into una_ficha from public.personas p where p.arbol_id = new.arbol_id and p.id = new.persona_a_id;
    if not found then
      raise exception 'ficha_no_disponible';
    end if;
    select * into otra_ficha from public.personas p where p.arbol_id = new.arbol_id and p.id = new.persona_b_id;
    if not found then
      raise exception 'ficha_no_disponible';
    end if;
    if new.persona_a_id = new.persona_b_id then
      raise exception 'uno_mismo';
    end if;
    if exists (
      select 1 from public.parejas p where p.persona_a_id = new.persona_a_id and p.persona_b_id = new.persona_b_id
    ) then
      raise exception 'pareja_repetida';
    end if;
    if new.persona_a_id in (select privado.ascendientes(new.persona_b_id))
      or new.persona_b_id in (select privado.ascendientes(new.persona_a_id)) then
      raise exception 'parentesco';
    end if;
    if privado.es_seguro_anterior(una_ficha.defuncion, otra_ficha.nacimiento)
      or privado.es_seguro_anterior(otra_ficha.defuncion, una_ficha.nacimiento) then
      raise exception 'no_coincidieron';
    end if;
  end if;

  -- Después, los campos: con varios que fallan basta con el motivo de uno (RF-31).
  if new.tipo not in ('casados', 'separados', 'pareja_de_hecho', 'pareja') then
    raise exception 'tipo.no_admitido';
  end if;
  if not privado.es_fecha_parcial(new.inicio) then
    raise exception 'inicio.no_valida';
  end if;
  if privado.primer_dia(new.inicio) > hoy collate "C" then
    raise exception 'inicio.futura';
  end if;
  if not privado.es_fecha_parcial(new.fin) then
    raise exception 'fin.no_valida';
  end if;
  if privado.primer_dia(new.fin) > hoy collate "C" then
    raise exception 'fin.futura';
  end if;
  if privado.es_seguro_anterior(new.fin, new.inicio) then
    raise exception 'fin.anterior_al_inicio';
  end if;

  -- El encaje con las fichas (RF-18): antes el inicio que el fin, antes los nacimientos que las defunciones y,
  -- entre las dos personas, la primera de la lista (001/RF-22), cuyo id va en el detalle.
  select e.motivo, p.id into motivo, nombrada
  from public.personas p
  cross join lateral (values
    (1, 'inicio.antes_de_nacer', privado.es_seguro_anterior(new.inicio, p.nacimiento)),
    (2, 'inicio.tras_morir', privado.es_seguro_anterior(p.defuncion, new.inicio)),
    (3, 'fin.antes_de_nacer', privado.es_seguro_anterior(new.fin, p.nacimiento)),
    (4, 'fin.tras_morir', privado.es_seguro_anterior(p.defuncion, new.fin))
  ) as e (orden, motivo, ocurre)
  where p.id in (new.persona_a_id, new.persona_b_id) and e.ocurre
  order by e.orden, p.apellidos = '', p.apellidos collate privado.alfabetico, p.nombre collate privado.alfabetico,
    privado.primer_dia(p.nacimiento), p.creada_en
  limit 1;

  if found then
    raise exception '%', motivo using detail = nombrada::text;
  end if;
  return new;
end
$$;

create trigger validar_pareja
  before insert or update on public.parejas
  for each row execute function privado.validar_pareja();
