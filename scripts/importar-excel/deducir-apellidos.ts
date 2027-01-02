import { comparable, primero, unidades } from "./apellidos";
import type { FichaPropuesta, unirFichas } from "./fichas";
import type { Partido } from "./decisiones";
import { SIN_SEPARAR, type Progenitores } from "./progenitores";
import { proponerCortes, type Corte } from "./proponer-cortes";
import type { Referencia } from "./tipos";

type Familia = {
  readonly progenitores: readonly Referencia[];
  readonly hijos: readonly { readonly ref: Referencia; readonly reparos: readonly string[] }[];
};

const textoDe = ({ nombre, apellidos }: FichaPropuesta) => `${nombre} ${apellidos}`;
// Con guion, sin él o con tildes es el mismo apellido
const piezas = (texto: string) => comparable(texto).split(/[\s-]+/).filter(Boolean);
const mismo = (uno: string, otro: string) => piezas(uno).join(" ") === piezas(otro).join(" ");
const sinRepetir = (apellidos: readonly string[]) => [...new Map(apellidos.map((a) => [piezas(a).join(" "), a])).values()];
/** De un progenitor, cualquier palabra tras la primera puede ser su apellido: el listado no siempre las separa. */
const candidatos = (progenitor: FichaPropuesta) => unidades(textoDe(progenitor)).slice(1);

/** Un apellido de cada progenitor, en el orden en que alguien los lleva escritos: el primero es el del padre. */
type Encaje = { readonly padre: FichaPropuesta; readonly suyo: string; readonly madre: FichaPropuesta; readonly deElla: string };

const juntos = ({ suyo, deElla }: Encaje) => `${suyo} ${deElla}`;

/** Cómo terminan el nombre y los apellidos de alguien en un apellido de cada uno de sus progenitores. */
function encajes(persona: FichaPropuesta, [uno, otro]: Pareja): Encaje[] {
  const escrito = piezas(textoDe(persona));
  const terminaEn = (encaje: Encaje) => {
    const buscadas = piezas(juntos(encaje));
    return escrito.length > buscadas.length && escrito.slice(-buscadas.length).join(" ") === buscadas.join(" ");
  };
  return [
    [uno, otro],
    [otro, uno],
  ]
    .flatMap(([padre, madre]) =>
      candidatos(padre!).flatMap((suyo) =>
        candidatos(madre!).map((deElla) => ({ padre: padre!, suyo, madre: madre!, deElla })),
      ),
    )
    .filter(terminaEn);
}

type Pareja = readonly [FichaPropuesta, FichaPropuesta];
type Hijo = { readonly persona: FichaPropuesta; readonly progenitores: Pareja };

type Deducido = {
  readonly nombre: string;
  readonly apellidos: string;
  readonly via: "hermano" | "padre y madre" | "en el nombre";
  /** En qué se basa, en lenguaje llano. */
  readonly base: string;
};
type SinDeducir = { readonly ref: Referencia; readonly motivo: string; readonly propuesta: string };
type Resultado = { readonly deducido: Deducido } | Omit<SinDeducir, "ref">;

const citar = (apellidos: readonly string[]) => apellidos.map((a) => `«${a}»`).join(" o ");

/** Los progenitores de alguien, si el dibujo no deja dudas de quiénes son; si no, por qué no se sabe. */
function progenitoresDe(ref: Referencia, familias: readonly Familia[]) {
  const suyas = familias.flatMap((f) => f.hijos.filter((h) => h.ref === ref).map((h) => ({ ...h, refs: f.progenitores })));
  const distintos = new Map(suyas.map((s) => [[...s.refs].sort().join("+"), s.refs]));
  const [refs = []] = distintos.values();
  if (distintos.size > 1 || suyas.some((s) => s.reparos.length > 0)) return { motivo: "progenitores dudosos" };
  if (refs.length === 0) return { motivo: "sin progenitores" };
  return refs.length === 1 ? { motivo: "un solo progenitor" } : { refs };
}

/** Quienes tienen a sus dos progenitores claros y, aparte, por qué no los demás. */
function hijosDe(personas: readonly FichaPropuesta[], familias: readonly Familia[]) {
  const porRef = new Map(personas.map((p) => [p.ref, p]));
  const hijos: Hijo[] = [];
  const sinClaros: SinDeducir[] = [];
  for (const persona of personas) {
    const { motivo = "", refs = [] } = progenitoresDe(persona.ref, familias);
    const [uno, otro] = refs.flatMap((r) => porRef.get(r) ?? []);
    if (uno && otro) hijos.push({ persona, progenitores: [uno, otro] });
    else if (!persona.apellidos) sinClaros.push({ ref: persona.ref, motivo, propuesta: "" });
  }
  return { hijos, sinClaros };
}

/** Lo que dicen los apellidos escritos de todos los hijos sobre quién es padre o madre y cómo se apellida. */
type Saber = ReturnType<typeof saberDe>;

function saberDe(hijos: readonly Hijo[]) {
  const vistos = hijos
    .flatMap(({ persona, progenitores }) => encajes(persona, progenitores))
    // Si los dos se apellidan igual, el orden no dice nada
    .filter(({ suyo, deElla }) => !mismo(suyo, deElla));
  const padres = new Set(vistos.map((e) => e.padre.ref));
  const madres = new Set(vistos.map((e) => e.madre.ref));
  const escritos = new Map<Referencia, string[]>();
  for (const { padre, suyo, madre, deElla } of vistos) {
    escritos.set(padre.ref, [...(escritos.get(padre.ref) ?? []), suyo]);
    escritos.set(madre.ref, [...(escritos.get(madre.ref) ?? []), deElla]);
  }
  return {
    soloPadre: (ref: Referencia) => padres.has(ref) && !madres.has(ref),
    soloMadre: (ref: Referencia) => madres.has(ref) && !padres.has(ref),
    /** El que ya usa un hijo suyo; si no, el primero de su columna, cuando el nombre no puede llevar otro. */
    primerApellido({ ref, nombre, apellidos }: FichaPropuesta, deducidos: ReadonlyMap<Referencia, unknown>): string {
      const usados = sinRepetir(escritos.get(ref) ?? []);
      if (usados.length > 0) return usados.length === 1 ? usados[0]! : "";
      return deducidos.has(ref) || unidades(nombre).length === 1 ? primero(apellidos).join(" ") : "";
    },
  };
}

type Contexto = { readonly saber: Saber; readonly deducidos: ReadonlyMap<Referencia, Deducido> };

function dePadreYMadre(persona: FichaPropuesta, [uno, otro]: Pareja, { saber, deducidos }: Contexto): Resultado {
  const ordenes = [
    [uno, otro] as const,
    [otro, uno] as const,
  ].filter(([padre, madre]) => saber.soloPadre(padre.ref) || saber.soloMadre(madre.ref));
  const [deUno = "", deOtro = ""] = [uno, otro].map((p) => saber.primerApellido(p, deducidos));
  const conocidos = Boolean(deUno && deOtro);
  const [orden] = ordenes;
  if (ordenes.length !== 1 || !orden) {
    const propuesta = conocidos ? citar(sinRepetir([`${deUno} ${deOtro}`, `${deOtro} ${deUno}`])) : "";
    return { motivo: "no se sabe cuál es el padre", propuesta };
  }
  if (!conocidos) return { motivo: "no se sabe el primer apellido de un progenitor", propuesta: "" };
  const [padre, madre] = orden;
  const apellidos = orden.map((p) => saber.primerApellido(p, deducidos)).join(" ");
  const base = `El primero de su padre, ${padre.nombre}, y el primero de su madre, ${madre.nombre}; quién es quién lo dicen los apellidos de otros hijos.`;
  return { deducido: { nombre: persona.nombre, apellidos, via: "padre y madre", base } };
}

/** Si el nombre ya termina en uno de cada progenitor, solo hay que pasarlos a su campo. */
function delNombre(persona: FichaPropuesta, progenitores: Pareja): Deducido | null {
  const [encaje] = encajes(persona, progenitores);
  if (!encaje) return null;
  const grupos = unidades(persona.nombre);
  const largo = piezas(juntos(encaje)).length;
  let desde = grupos.length;
  while (piezas(grupos.slice(desde).join(" ")).length < largo) desde--;
  return {
    nombre: grupos.slice(0, desde).join(" "),
    apellidos: grupos.slice(desde).join(" "),
    via: "en el nombre",
    base: "Ya estaban escritos al final del nombre y cuadran con sus dos progenitores.",
  };
}

function deducir(
  { persona, progenitores }: Hijo,
  hermanos: readonly FichaPropuesta[],
  contexto: Contexto & { readonly conocidos: ReadonlySet<string> },
): Resultado {
  const propios = delNombre(persona, progenitores);
  if (propios) return { deducido: propios };
  const detras = unidades(persona.nombre).slice(1).flatMap(piezas);
  if (detras.some((p) => contexto.conocidos.has(p))) return { motivo: "el nombre ya lleva apellidos que no cuadran", propuesta: "" };

  const cuadran = hermanos.flatMap((hermano) => encajes(hermano, progenitores).slice(0, 1).map((e) => ({ hermano, e })));
  const distintos = sinRepetir(cuadran.map(({ e }) => juntos(e)));
  const [apellidos] = distintos;
  const [primera] = cuadran;
  if (distintos.length > 1) return { motivo: "los hermanos no coinciden", propuesta: citar(distintos) };
  if (apellidos && primera) {
    const base = `Los mismos que su hermano o hermana ${primera.hermano.nombre}.`;
    return { deducido: { nombre: persona.nombre, apellidos, via: "hermano", base } };
  }
  const resultado = dePadreYMadre(persona, progenitores, contexto);
  const escritos = sinRepetir(hermanos.map((h) => h.apellidos).filter(Boolean));
  return "deducido" in resultado || escritos.length === 0 ? resultado : { ...resultado, propuesta: citar(escritos) };
}

const sonHermanos = (uno: Hijo, otro: Hijo) =>
  uno.persona !== otro.persona && uno.progenitores.every((p) => otro.progenitores.includes(p));

/** Las palabras que en alguna ficha están escritas como apellido. */
const apellidosDeLaFamilia = (personas: readonly FichaPropuesta[]) =>
  new Set(personas.flatMap((p) => unidades(p.apellidos).flatMap((u) => piezas(u).slice(-1))));

/** Apellidos para quien no los tiene, a partir de sus dos progenitores (issue #24). Nunca cambia los que hay. */
export function deducirApellidos(personas: readonly FichaPropuesta[], familias: readonly Familia[]) {
  const { hijos, sinClaros } = hijosDe(personas, familias);
  const saber = saberDe(hijos);
  const conocidos = apellidosDeLaFamilia(personas);
  const deducidos = new Map<Referencia, Deducido>();
  // Lo que se le deduce a un progenitor sirve para sus hijos: se repite hasta que no salga nada nuevo
  const alDia = (p: FichaPropuesta) => ({ ...p, ...deducidos.get(p.ref) });
  const pendientes = hijos.filter((h) => !h.persona.apellidos);
  let sinDeducir: SinDeducir[] = [];
  let antes = -1;
  while (antes < deducidos.size) {
    antes = deducidos.size;
    sinDeducir = [...sinClaros];
    for (const hijo of pendientes.filter((h) => !deducidos.has(h.persona.ref))) {
      const [uno, otro] = hijo.progenitores;
      const hermanos = hijos.filter((otroHijo) => sonHermanos(hijo, otroHijo)).map((h) => h.persona);
      const actual = { ...hijo, progenitores: [alDia(uno), alDia(otro)] as const };
      const resultado = deducir(actual, hermanos, { saber, deducidos, conocidos });
      if ("deducido" in resultado) deducidos.set(hijo.persona.ref, resultado.deducido);
      else sinDeducir.push({ ref: hijo.persona.ref, ...resultado });
    }
  }
  return { deducidos, sinDeducir };
}

export type Apellidos = ReturnType<typeof completarApellidos>["apellidos"];

/** Los cortes que se aplican: los propuestos, salvo donde se haya decidido otra cosa. */
function conLoDecidido(
  propuestos: ReadonlyMap<Referencia, Corte>,
  decididos: ReadonlyMap<Referencia, Partido | null>,
  personas: readonly FichaPropuesta[],
): ReadonlyMap<Referencia, Corte> {
  const cortes = new Map(propuestos);
  for (const [ref, partido] of decididos) {
    const persona = personas.find((p) => p.ref === ref);
    if (!partido) cortes.delete(ref);
    else if (persona) cortes.set(ref, { actual: persona.nombre, ...partido });
  }
  return cortes;
}

/** Lo que la duda de una persona escrita en una celda dice de sus apellidos, cuando ya no queda todo en el nombre. */
function anotada(duda: Progenitores["dudas"][number], { deducidos, cortes }: ReturnType<typeof completado>) {
  const ref = duda.clave.replace("persona:", "") as Referencia;
  const corte = cortes.get(ref);
  const deducido = deducidos.get(ref);
  if (!duda.clave.startsWith("persona:") || (!corte && !deducido)) return duda;
  const partido = corte
    ? ` Se propone partirlo en nombre «${corte.nombre}» y apellidos «${corte.apellidos}»: se confirma en «corte:${ref}».`
    : "";
  const apellidos = deducido ? ` Se le deducen los apellidos «${deducido.apellidos}».` : "";
  return { ...duda, detalle: duda.detalle.replace(SIN_SEPARAR, "") + partido + apellidos };
}

function completado(
  personas: readonly FichaPropuesta[],
  familias: readonly Familia[],
  cortes: ReadonlyMap<Referencia, Corte>,
) {
  return { ...deducirApellidos(personas, familias), cortes };
}

/**
 * Pone lo deducido en las fichas y en las personas de las celdas, y lo dice en su duda. A quien lleva los
 * apellidos dentro del nombre y no se le pueden deducir se le propone un corte, y se deduce sobre el resultado.
 */
export function completarApellidos(
  union: ReturnType<typeof unirFichas>,
  progenitores: Progenitores,
  decididos: ReadonlyMap<Referencia, Partido | null> = new Map(),
) {
  const personas = [...union.fichas, ...progenitores.personas];
  const aplicar = (cambios: ReadonlyMap<Referencia, { nombre: string; apellidos: string }>) => (persona: FichaPropuesta) => {
    const cambio = cambios.get(persona.ref);
    return cambio ? { ...persona, nombre: cambio.nombre, apellidos: cambio.apellidos } : persona;
  };
  const primeras = deducirApellidos(personas, progenitores.familias);
  const cortes = conLoDecidido(proponerCortes(personas.map(aplicar(primeras.deducidos))), decididos, personas);
  const apellidos = completado(personas.map(aplicar(cortes)), progenitores.familias, cortes);
  const completar = (persona: FichaPropuesta) => aplicar(apellidos.deducidos)(aplicar(cortes)(persona));
  return {
    union: { ...union, fichas: union.fichas.map(completar) },
    progenitores: {
      ...progenitores,
      personas: progenitores.personas.map(completar),
      dudas: progenitores.dudas.map((d) => anotada(d, apellidos)),
    },
    apellidos,
  };
}
