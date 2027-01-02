// Lo decidido, puesto sobre lo propuesto. Funciones puras: no cambian lo que reciben.
import type { Propuesta } from "./comprobar";
import { claveVinculo, clavePareja, type Campo, type Decision, type Partido } from "./decisiones";
import type { FichaPropuesta } from "./fichas";
import { progenitoresPropuestos, type Familia } from "./progenitores";
import type { Referencia } from "./tipos";

type Vinculo = Propuesta["progenitores"][number];
type Corregidos = Partial<Record<Campo, string | null>>;

const deTipo = <T extends Decision["tipo"]>(decisiones: readonly Decision[], tipo: T) =>
  decisiones.filter((d): d is Extract<Decision, { tipo: T }> => d.tipo === tipo);

export const fichasOmitidas = (decisiones: readonly Decision[]): ReadonlySet<Referencia> =>
  new Set(deTipo(decisiones, "omitir ficha").map((d) => d.ref));

export function camposCorregidos(decisiones: readonly Decision[]): ReadonlyMap<Referencia, Corregidos> {
  const porRef = new Map<Referencia, Corregidos>();
  for (const { ref, campo, dato } of deTipo(decisiones, "campo")) {
    porRef.set(ref, { ...porRef.get(ref), [campo]: campo === "apellidos" ? (dato ?? "") : dato });
  }
  return porRef;
}

export const corregida = (campos: ReturnType<typeof camposCorregidos>) => (persona: FichaPropuesta) =>
  ({ ...persona, ...campos.get(persona.ref) }) as FichaPropuesta;

/**
 * Lo decidido sobre los cortes de nombre: cómo se parte cada uno o, con `null`, que no se corta porque se ha
 * corregido su nombre o sus apellidos. Quien solo acepta el propuesto no aparece.
 */
export function cortesDecididos(decisiones: readonly Decision[]): ReadonlyMap<Referencia, Partido | null> {
  const corregidos = Array.from(camposCorregidos(decisiones))
    .filter(([, campos]) => campos.nombre !== undefined || campos.apellidos !== undefined)
    .map(([ref]) => [ref, null] as const);
  const partidos = deTipo(decisiones, "corte").flatMap((d) => (d.partido ? [[d.ref, d.partido] as const] : []));
  return new Map<Referencia, Partido | null>([...corregidos, ...partidos]);
}

/**
 * La corrección, otra vez, tras deducir: manda sobre lo deducido. Si se corrigió el nombre y la deducción lo
 * ha partido, los apellidos se quedan como estaban, para no escribirlos dos veces.
 */
export function corregidaTrasDeducir(campos: ReturnType<typeof camposCorregidos>, antes: readonly FichaPropuesta[]) {
  const porRef = new Map(antes.map((p) => [p.ref, p]));
  return (persona: FichaPropuesta): FichaPropuesta => {
    const corregidos = campos.get(persona.ref);
    const original = porRef.get(persona.ref);
    const partido = corregidos?.nombre !== undefined && original !== undefined && persona.nombre !== corregidos.nombre;
    return corregida(campos)(partido ? { ...persona, apellidos: original.apellidos } : persona);
  };
}

/** Los hijos cuyos progenitores se han decidido. */
function hijosDecididos(decisiones: readonly Decision[]): ReadonlySet<Referencia> {
  const porDuda = deTipo(decisiones, "progenitores").map((d) => d.hijo);
  return new Set([...porDuda, ...deTipo(decisiones, "vinculo").map((d) => d.hijo)]);
}

export function vinculosDecididos(propuestos: readonly Vinculo[], decisiones: readonly Decision[]): Vinculo[] {
  const elegidos = deTipo(decisiones, "progenitores").flatMap((d) => (d.refs ? [{ hijo: d.hijo, refs: d.refs }] : []));
  const sustituidos = new Set(elegidos.map((e) => e.hijo));
  const sueltos = deTipo(decisiones, "vinculo");
  const quitados = new Set(sueltos.filter((d) => !d.anadir).map(claveVinculo));
  const todos = [
    ...propuestos.filter((v) => !sustituidos.has(v.hijo)),
    ...elegidos.flatMap(({ hijo, refs }) => refs.map((progenitor) => ({ hijo, progenitor }))),
    ...sueltos.filter((d) => d.anadir).map(({ hijo, progenitor }) => ({ hijo, progenitor })),
  ];
  return [...new Map(todos.map((v) => [claveVinculo(v), v])).values()].filter((v) => !quitados.has(claveVinculo(v)));
}

/** Las familias con lo decidido ya claro, para deducir apellidos de los progenitores que de verdad son. */
export function familiasDecididas(familias: readonly Familia[], decisiones: readonly Decision[]): Familia[] {
  const decididos = hijosDecididos(decisiones);
  const vinculos = vinculosDecididos(progenitoresPropuestos(familias), decisiones);
  const intactas = familias.map((f) => ({ ...f, hijos: f.hijos.filter((h) => !decididos.has(h.ref)) }));
  const propias = Array.from(decididos, (ref) => ({
    posicion: "",
    progenitores: vinculos.filter((v) => v.hijo === ref).map((v) => v.progenitor),
    alternativas: [],
    base: "",
    hijos: [{ ref, posicion: "", reparos: [] }],
  }));
  return [...intactas, ...propias];
}

export function parejasDecididas(
  propuestas: Propuesta["parejas"],
  decisiones: readonly Decision[],
): Propuesta["parejas"] {
  const porClave = new Map(propuestas.map((p) => [clavePareja(p.una, p.otra), p]));
  for (const { una, otra, cambio } of deTipo(decisiones, "pareja")) {
    const clave = clavePareja(una, otra);
    if (cambio === "omitir") porClave.delete(clave);
    else if (cambio !== "aceptar") porClave.set(clave, { una, otra, ...porClave.get(clave), ...cambio });
  }
  return [...porClave.values()];
}
