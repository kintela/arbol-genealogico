-- Motivo: spec 004 (#23). Guardar las parejas de cada árbol, y que solo las lean sus miembros y solo las cambien
--   su Propietario y sus Editores, también con peticiones directas (RF-28 a RF-30).
-- Efecto sobre los datos existentes: ninguno, solo crea una tabla vacía. La versión publicada no la usa.
-- Cómo revertir (antes hay que revertir las migraciones posteriores). Borra las parejas: tras el primer uso real
--   solo se corrige hacia delante.
--   drop table public.parejas;

-- Las claves compuestas impiden unir personas de árboles distintos (RF-28). La clave primaria no lleva arbol_id a
-- propósito (P1): Supabase vería una segunda forma de unir arboles con personas y la consulta del árbol entero
-- fallaría por ambigua. El id distingue una pareja de otra posterior entre las mismas personas (RF-39).
-- Cada par se guarda una vez, con la persona de id menor primero (P2).
create table public.parejas (
  id uuid primary key default gen_random_uuid(),
  arbol_id uuid not null references public.arboles (id) on delete cascade,
  persona_a_id uuid not null,
  persona_b_id uuid not null,
  tipo text not null check (tipo in ('casados', 'separados', 'pareja_de_hecho', 'pareja')),
  inicio text,
  fin text,
  creada_en timestamptz not null default now(),
  check (persona_a_id < persona_b_id),
  unique (persona_a_id, persona_b_id),
  foreign key (arbol_id, persona_a_id) references public.personas (arbol_id, id) on delete cascade,
  foreign key (arbol_id, persona_b_id) references public.personas (arbol_id, id) on delete cascade
);

-- Permisos por columnas (P4): el id y creada_en los pone la base de datos, y no se cambian el árbol ni las personas.
revoke all on public.parejas from public, anon, authenticated;
grant select, insert (arbol_id, persona_a_id, persona_b_id, tipo, inicio, fin), update (tipo, inicio, fin), delete
  on public.parejas to authenticated;

-- RLS, como en las filiaciones: las subconsultas sobre miembros solo encuentran la fila de quien pregunta.
alter table public.parejas enable row level security;

create policy "los miembros leen las parejas" on public.parejas for select to authenticated
  using (exists (select 1 from public.miembros m where m.arbol_id = parejas.arbol_id and m.usuario_id = (select auth.uid())));
create policy "Propietario y Editor añaden parejas" on public.parejas for insert to authenticated
  with check (exists (select 1 from public.miembros m where m.arbol_id = parejas.arbol_id and m.usuario_id = (select auth.uid())
    and m.rol in ('propietario', 'editor')));
create policy "Propietario y Editor cambian parejas" on public.parejas for update to authenticated
  using (exists (select 1 from public.miembros m where m.arbol_id = parejas.arbol_id and m.usuario_id = (select auth.uid())
    and m.rol in ('propietario', 'editor')));
create policy "Propietario y Editor quitan parejas" on public.parejas for delete to authenticated
  using (exists (select 1 from public.miembros m where m.arbol_id = parejas.arbol_id and m.usuario_id = (select auth.uid())
    and m.rol in ('propietario', 'editor')));
