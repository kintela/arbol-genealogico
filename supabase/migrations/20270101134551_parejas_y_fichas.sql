-- Motivo: spec 004 (#23). Que un nacimiento o una defunción que no encajan con una pareja de esa persona (con el inicio
--   o el fin de la relación, o porque es seguro que nunca coincidieron en vida) se rechacen también en Postgres al
--   editar la ficha, con peticiones directas y simultáneas (RF-19, RF-31, RF-32, RF-38 y RF-45).
-- Efecto sobre los datos existentes: ninguno. La versión publicada sigue igual: sin parejas, la regla nueva no
--   rechaza nada.
-- Cómo revertir:
--   drop trigger validar_vinculos_de_pareja on public.personas;
--   drop function privado.validar_vinculos_de_pareja();

-- Los triggers del mismo momento van por orden alfabético: este va después de validar_ficha, que ya ha comprobado
-- los datos, recortado las fechas y tomado el bloqueo del árbol, y de validar_vinculos, el de los 12 años. Es el
-- orden de RF-45. A quien no puede escribir, RLS no le deja llegar a la fila.
create function privado.validar_vinculos_de_pareja() returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  motivo text;
  nombrada uuid;
begin
  -- Basta con el motivo de un campo (RF-31): antes el nacimiento; en él, antes no haber coincidido en vida que las
  -- fechas de la relación; entre varias parejas, la primera de la lista (001/RF-22), y en ella antes el inicio.
  -- El detalle lleva el id de la pareja, para poder nombrarla.
  select e.motivo, p.id into motivo, nombrada
  from public.parejas r
  join public.personas p on p.id = case when r.persona_a_id = new.id then r.persona_b_id else r.persona_a_id end
  cross join lateral (values
    (1, 1, 1, 'nacimiento.tras_morir_pareja', privado.es_seguro_anterior(p.defuncion, new.nacimiento)),
    (1, 2, 1, 'nacimiento.tras_inicio', privado.es_seguro_anterior(r.inicio, new.nacimiento)),
    (1, 2, 2, 'nacimiento.tras_fin', privado.es_seguro_anterior(r.fin, new.nacimiento)),
    (2, 1, 1, 'defuncion.antes_de_nacer_pareja', privado.es_seguro_anterior(new.defuncion, p.nacimiento)),
    (2, 2, 1, 'defuncion.antes_del_inicio', privado.es_seguro_anterior(new.defuncion, r.inicio)),
    (2, 2, 2, 'defuncion.antes_del_fin', privado.es_seguro_anterior(new.defuncion, r.fin))
  ) as e (campo, regla, momento, motivo, ocurre)
  where r.arbol_id = new.arbol_id and new.id in (r.persona_a_id, r.persona_b_id) and e.ocurre
  order by e.campo, e.regla, p.apellidos = '', p.apellidos collate privado.alfabetico, p.nombre collate privado.alfabetico,
    privado.primer_dia(p.nacimiento), p.creada_en, e.momento
  limit 1;

  if found then
    raise exception '%', motivo using detail = nombrada::text;
  end if;
  return new;
end
$$;

create trigger validar_vinculos_de_pareja
  before update on public.personas
  for each row execute function privado.validar_vinculos_de_pareja();
