-- Motivo: spec 002 (#18). Guardar cada árbol con sus miembros, personas y filiaciones, y que solo lo lean
--   sus miembros y solo lo cambien su Propietario y sus Editores, también con peticiones directas.
-- Efecto sobre los datos existentes: ninguno, solo crea tablas vacías. La versión publicada no las usa.
-- Cómo revertir (en este orden; antes hay que revertir las migraciones posteriores). Borra árboles y fichas:
--   tras el primer uso real solo se corrige hacia delante.
--   drop table public.filiaciones;
--   drop table public.personas;
--   drop table public.miembros;
--   drop table public.arboles;

-- Borrar una cuenta borra en cascada sus árboles propios y sus accesos a árboles ajenos (RF-45).
create table public.arboles (
  id uuid primary key default gen_random_uuid(),
  nombre text not null,
  propietario_id uuid not null references auth.users (id) on delete cascade,
  creado_en timestamptz not null default now()
);

create table public.miembros (
  arbol_id uuid not null references public.arboles (id) on delete cascade,
  usuario_id uuid not null references auth.users (id) on delete cascade,
  rol text not null check (rol in ('propietario', 'editor', 'lector')),
  primary key (arbol_id, usuario_id)
);
create unique index un_propietario_por_arbol on public.miembros (arbol_id) where rol = 'propietario';

create table public.personas (
  id uuid primary key default gen_random_uuid(),
  arbol_id uuid not null references public.arboles (id) on delete cascade,
  nombre text not null,
  apellidos text not null default '',
  nacimiento text,
  defuncion text,
  creada_en timestamptz not null default now(),
  unique (arbol_id, id)
);

-- Las claves compuestas impiden unir personas de árboles distintos. La de arbol_id deja leer el árbol
-- entero en una consulta (P20).
create table public.filiaciones (
  arbol_id uuid not null references public.arboles (id) on delete cascade,
  hijo_id uuid not null,
  progenitor_id uuid not null,
  creada_en timestamptz not null default now(),
  primary key (hijo_id, progenitor_id),
  foreign key (arbol_id, hijo_id) references public.personas (arbol_id, id) on delete cascade,
  foreign key (arbol_id, progenitor_id) references public.personas (arbol_id, id) on delete cascade
);

-- Permisos (P16). Supabase da todos por defecto en public: se revocan y se conceden los justos. Lo que no
-- se concede (borrar, cambiar arbol_id, hacerse miembro) no lo puede hacer nadie.
revoke all on public.arboles, public.miembros, public.personas, public.filiaciones from public, anon, authenticated;

-- propietario_id no se lee: diría quién accede al árbol (P17).
grant select (id, nombre, creado_en), update (nombre) on public.arboles to authenticated;
grant select on public.miembros to authenticated;
-- Sin creada_en al insertar: la pone siempre la base de datos, porque ordena la lista.
grant select, insert (id, arbol_id, nombre, apellidos, nacimiento, defuncion),
  update (nombre, apellidos, nacimiento, defuncion) on public.personas to authenticated;
grant select, insert (arbol_id, hijo_id, progenitor_id), delete on public.filiaciones to authenticated;

-- RLS. Las subconsultas sobre miembros pasan por su política: solo encuentran la fila de quien pregunta.
alter table public.arboles enable row level security;
alter table public.miembros enable row level security;
alter table public.personas enable row level security;
alter table public.filiaciones enable row level security;

create policy "cada uno ve solo su pertenencia" on public.miembros for select to authenticated
  using (usuario_id = (select auth.uid()));

create policy "los miembros leen su árbol" on public.arboles for select to authenticated
  using (exists (select 1 from public.miembros m where m.arbol_id = arboles.id and m.usuario_id = (select auth.uid())));
create policy "el Propietario cambia su árbol" on public.arboles for update to authenticated
  using (exists (select 1 from public.miembros m where m.arbol_id = arboles.id and m.usuario_id = (select auth.uid())
    and m.rol = 'propietario'));

create policy "los miembros leen las personas" on public.personas for select to authenticated
  using (exists (select 1 from public.miembros m where m.arbol_id = personas.arbol_id and m.usuario_id = (select auth.uid())));
create policy "Propietario y Editor crean personas" on public.personas for insert to authenticated
  with check (exists (select 1 from public.miembros m where m.arbol_id = personas.arbol_id and m.usuario_id = (select auth.uid())
    and m.rol in ('propietario', 'editor')));
create policy "Propietario y Editor cambian personas" on public.personas for update to authenticated
  using (exists (select 1 from public.miembros m where m.arbol_id = personas.arbol_id and m.usuario_id = (select auth.uid())
    and m.rol in ('propietario', 'editor')));

create policy "los miembros leen las filiaciones" on public.filiaciones for select to authenticated
  using (exists (select 1 from public.miembros m where m.arbol_id = filiaciones.arbol_id and m.usuario_id = (select auth.uid())));
create policy "Propietario y Editor añaden progenitores" on public.filiaciones for insert to authenticated
  with check (exists (select 1 from public.miembros m where m.arbol_id = filiaciones.arbol_id and m.usuario_id = (select auth.uid())
    and m.rol in ('propietario', 'editor')));
create policy "Propietario y Editor quitan progenitores" on public.filiaciones for delete to authenticated
  using (exists (select 1 from public.miembros m where m.arbol_id = filiaciones.arbol_id and m.usuario_id = (select auth.uid())
    and m.rol in ('propietario', 'editor')));
