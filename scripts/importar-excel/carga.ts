// El SQL de la carga y de la comparación. Son textos: quien los ejecuta es `conexion.ts`.
import type { Aprobacion } from "./aprobacion";

export const ARBOL = "LosMartinez";

const literal = (texto: string) => `'${texto.replaceAll("'", "''")}'`;

/** El árbol de la cuenta cuyo correo da `correo`, que es una expresión de SQL. */
const arbolDe = (correo: string) =>
  `select a.id from public.arboles a join auth.users u on u.id = a.propietario_id ` +
  `where a.nombre = ${literal(ARBOL)} and lower(u.email) = lower(${correo})`;

const dato = (clave: string) => `(select valor from carga where clave = ${literal(clave)})`;

// En el formato de texto de COPY, la barra invertida, el tabulador y los saltos de línea se escapan
const ESCAPES: Readonly<Record<string, string>> = { "\\": "\\\\", "\t": "\\t", "\n": "\\n", "\r": "\\r" };
const paraCopiar = (texto: string) => texto.replace(/[\\\t\n\r]/g, (caracter) => ESCAPES[caracter]!);

/**
 * Los datos entran por COPY a una tabla temporal: así no forman parte del texto de ninguna orden, que
 * PostgreSQL puede guardar en sus estadísticas (pg_stat_statements) o en su registro (RF-28).
 */
const copiar = (valores: Readonly<Record<string, string>>) => [
  "create temp table carga (clave text primary key, valor text) on commit drop;",
  "copy carga from stdin;",
  ...Object.entries(valores).map(([clave, valor]) => `${clave}\t${paraCopiar(valor)}`),
  "\\.",
];

// Fila a fila, para saber a quién nombrar si una regla rechaza algo. El fallo se vuelve a lanzar como
// «carga|código|referencias»: el código nunca lleva datos; el texto de PostgreSQL, que puede llevarlos, va en DETAIL.
const CARGA = `
do $carga$
declare
  datos jsonb := (select valor from carga where clave = 'datos')::jsonb;
  arboles jsonb := (select valor from carga where clave = 'arboles')::jsonb;
  arbol uuid := (arboles->>0)::uuid;
  fila jsonb;
  orden bigint;
  refs text := '';
  detalle text;
begin
  if jsonb_array_length(arboles) <> 1 then
    raise exception '%', case when arbol is null then 'arbol_no_encontrado' else 'varios_arboles' end;
  end if;
  -- El mismo bloqueo que las escrituras de la aplicación: nadie añade nada entre la comprobación y el final
  perform pg_advisory_xact_lock(hashtextextended('arbol:' || arbol, 0));
  if exists (select 1 from public.personas p where p.arbol_id = arbol) then
    raise exception 'arbol_con_personas';
  end if;
  for fila, orden in select * from jsonb_array_elements(datos->'personas') with ordinality loop
    refs := fila->>'ref';
    insert into public.personas (id, arbol_id, nombre, apellidos, nacimiento, defuncion, creada_en)
    values ((fila->>'id')::uuid, arbol, fila->>'nombre', fila->>'apellidos', fila->>'nacimiento', fila->>'defuncion',
      now() + orden * interval '1 millisecond');
  end loop;
  for fila in select * from jsonb_array_elements(datos->'progenitores') loop
    refs := fila->>'refs';
    insert into public.filiaciones (arbol_id, hijo_id, progenitor_id)
    values (arbol, (fila->>'hijo')::uuid, (fila->>'progenitor')::uuid);
  end loop;
  for fila in select * from jsonb_array_elements(datos->'parejas') loop
    refs := fila->>'refs';
    insert into public.parejas (arbol_id, persona_a_id, persona_b_id, tipo, inicio, fin)
    values (arbol, (fila->>'una')::uuid, (fila->>'otra')::uuid, fila->>'tipo', fila->>'inicio', fila->>'fin');
  end loop;
  refs := '';
  -- Antes de confirmar: tiene que haber exactamente lo aprobado (plan 2.4)
  if (select count(*) from public.personas where arbol_id = arbol) <> jsonb_array_length(datos->'personas')
    or (select count(*) from public.filiaciones where arbol_id = arbol) <> jsonb_array_length(datos->'progenitores')
    or (select count(*) from public.parejas where arbol_id = arbol) <> jsonb_array_length(datos->'parejas') then
    raise exception 'recuento_no_cuadra';
  end if;
exception when others then
  get stacked diagnostics detalle = pg_exception_detail;
  raise exception 'carga|%|%', case when sqlerrm ~ '^[a-z_]+([.][a-z_]+)*$' then sqlerrm else 'SQLSTATE ' || sqlstate end, refs
    using detail = sqlerrm || ' ' || detalle;
end
$carga$;`;

/** Los vínculos aprobados, con los ids de las personas en lugar de sus referencias. */
function conIds({ personas, progenitores, parejas }: Aprobacion) {
  const ids = new Map<string, string>(personas.map((p) => [p.ref, p.id]));
  const id = (ref: string) => ids.get(ref)!;
  return {
    personas,
    progenitores: progenitores.map((v) => ({
      refs: `${v.hijo}, ${v.progenitor}`,
      hijo: id(v.hijo),
      progenitor: id(v.progenitor),
    })),
    parejas: parejas.map((p) => ({ ...p, refs: `${p.una}, ${p.otra}`, una: id(p.una), otra: id(p.otra) })),
  };
}

/** El rechazo de una regla: su código y a quién afecta. `null` si el fallo es otro. */
export function rechazoEn(salidaDeError: string): { codigo: string; refs: string } | null {
  const [, codigo, refs] = /ERROR:\s+carga\|([^|\n]+)\|([^\n]*)/.exec(salidaDeError) ?? [];
  return codigo === undefined ? null : { codigo, refs: refs!.trim() };
}

/** Una sola transacción: o se guarda todo lo aprobado, o nada (RF-19). */
export function sqlDeCarga(aprobacion: Aprobacion, correo: string): string {
  return [
    "set client_encoding = 'UTF8';",
    "begin;",
    ...copiar({ correo, datos: JSON.stringify(conIds(aprobacion)) }),
    `insert into carga select 'arboles', coalesce(jsonb_agg(id), '[]')::text from (${arbolDe(dato("correo"))}) a;`,
    CARGA,
    "commit;",
  ].join("\n");
}

/** Lo que hay en el árbol, en una línea de JSON, sin poder escribir nada. */
export function sqlDeLectura(correo: string): string {
  const filas = (tabla: string) =>
    `(select coalesce(jsonb_agg(to_jsonb(t)), '[]') from public.${tabla} t where t.arbol_id in (select id from arbol))`;
  return [
    "set client_encoding = 'UTF8';",
    "begin read only;",
    `with arbol as (${arbolDe(literal(correo))})`,
    `select jsonb_build_object('arboles', (select count(*) from arbol), 'personas', ${filas("personas")}, 'progenitores', ${filas("filiaciones")}, 'parejas', ${filas("parejas")});`,
    "commit;",
  ].join("\n");
}

export type Guardado = {
  readonly arboles: number;
  readonly personas: readonly { id: string; nombre: string; apellidos: string; nacimiento: string | null; defuncion: string | null }[];
  readonly progenitores: readonly { hijo_id: string; progenitor_id: string }[];
  readonly parejas: readonly { persona_a_id: string; persona_b_id: string; tipo: string; inicio: string | null; fin: string | null }[];
};

type Ficha = Pick<Guardado["personas"][number], "nombre" | "apellidos" | "nacimiento" | "defuncion">;
// La base recorta los textos al guardarlos
const datosDe = ({ nombre, apellidos, nacimiento, defuncion }: Ficha) =>
  JSON.stringify([nombre.trim(), apellidos.trim(), nacimiento, defuncion]);
const relacionDe = ({ tipo, inicio, fin }: { tipo: string; inicio: string | null; fin: string | null }) =>
  JSON.stringify([tipo, inicio, fin]);
const parDe = (una: string, otra: string) => [una, otra].sort().join(" ");

type Vinculo = { readonly clave: string; readonly refs: string; readonly datos: string };

/** Lo que falta o es distinto, de lo aprobado, y cuánto hay guardado de más. */
function cotejar(aprobados: readonly Vinculo[], guardados: ReadonlyMap<string, string>, nombre: string, plural: string) {
  const distintos = aprobados.flatMap(({ clave, refs, datos }) => {
    const hay = guardados.get(clave);
    if (hay === undefined) return [`${refs}: falta ${nombre}`];
    return hay === datos ? [] : [`${refs}: ${nombre} es distinta`];
  });
  const claves = new Set(aprobados.map((v) => v.clave));
  const demas = [...guardados.keys()].filter((clave) => !claves.has(clave)).length;
  return { distintos, demas: demas > 0 ? [`${demas} ${plural} que no están en lo aprobado`] : [] };
}

/** Una línea por diferencia, con su posición en el informe y sin ningún dato (RF-28). */
export function diferencias(aprobacion: Aprobacion, guardado: Guardado): string[] {
  const { personas, progenitores, parejas } = conIds(aprobacion);
  const partes = [
    cotejar(
      personas.map((p) => ({ clave: p.id, refs: p.ref, datos: datosDe(p) })),
      new Map(guardado.personas.map((p) => [p.id, datosDe(p)])),
      "la ficha",
      "fichas",
    ),
    cotejar(
      progenitores.map((v) => ({ clave: `${v.hijo} ${v.progenitor}`, refs: v.refs, datos: "" })),
      new Map(guardado.progenitores.map((v) => [`${v.hijo_id} ${v.progenitor_id}`, ""])),
      "el progenitor",
      "progenitores",
    ),
    cotejar(
      parejas.map((p) => ({ clave: parDe(p.una, p.otra), refs: p.refs, datos: relacionDe(p) })),
      new Map(guardado.parejas.map((p) => [parDe(p.persona_a_id, p.persona_b_id), relacionDe(p)])),
      "la pareja",
      "parejas",
    ),
  ];
  return [...partes.flatMap((p) => p.distintos), ...partes.flatMap((p) => p.demas)];
}
