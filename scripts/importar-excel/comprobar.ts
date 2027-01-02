// Lo que no encaja en el conjunto (RF-10, RF-11 y RF-22). Las reglas son las del dominio: aquí no se escribe ninguna.
import { anadirPersona, ARBOL_VACIO, MAX_PERSONAS } from "@/features/arbol/domain/arbol";
import type { FechaParcial } from "@/features/arbol/domain/fecha-parcial";
import { anadirPareja, type ResultadoAlta } from "@/features/arbol/domain/emparejar";
import { anadirProgenitor, type MotivoRechazo } from "@/features/arbol/domain/filiacion";
import type { ArbolConParejas, TipoDePareja } from "@/features/arbol/domain/pareja";
import { leerParejaId } from "@/features/arbol/domain/pareja-id";
import { validarPersona } from "@/features/arbol/domain/persona";
import { leerPersonaId, type PersonaId } from "@/features/arbol/domain/persona-id";
import { comparable } from "./apellidos";
import type { FichaPropuesta } from "./fichas";
import type { FilaListado } from "./hoja";
import { COLUMNAS_ENTRE_APILADAS } from "./margenes";
import type { Parejas } from "./parejas";
import { progenitoresPropuestos, type Progenitores } from "./progenitores";
import type { Duda, Referencia } from "./tipos";

/** Lo que se cargaría: las personas y sus vínculos, sin ids todavía. */
export type Propuesta = {
  readonly personas: readonly FichaPropuesta[];
  readonly progenitores: readonly { readonly hijo: Referencia; readonly progenitor: Referencia }[];
  readonly parejas: readonly {
    readonly una: Referencia;
    readonly otra: Referencia;
    readonly tipo: TipoDePareja;
    readonly inicio: FechaParcial | null;
    readonly fin: FechaParcial | null;
  }[];
};

/** Qué regla de la aplicación no se cumple: bloquea la carga (RF-40). */
export type Regla = "ficha" | "máximo de progenitores" | "ciclo" | "edad mínima" | "ascendiente y descendiente" | "no coincidieron en vida" | "fechas de la relación" | "otro vínculo" | "límite de fichas";

export type Hallazgo = Duda & { readonly regla?: Regla; readonly implicadas: readonly Referencia[] };

const incumple = (regla: Regla, sujeto: string, detalle: string, posicion: string, implicadas: readonly Referencia[]) => ({
  clave: `regla:${sujeto}`,
  motivo: "regla" as const,
  regla,
  posicion,
  detalle,
  implicadas,
});

/** Lo deducido del dibujo, dudoso incluido: es lo que hay que comprobar antes de que nadie decida. */
export function propuestaDeducida(
  fichas: readonly FichaPropuesta[],
  { parejas }: Parejas,
  { personas, familias }: Progenitores,
): Propuesta {
  const refs = new Map(fichas.map((f) => [f.posicion, f.ref]));
  return {
    personas: [...fichas, ...personas],
    progenitores: progenitoresPropuestos(familias),
    parejas: parejas.map(({ posicion, otraPosicion, tipo, inicio, fin }) => ({
      una: refs.get(posicion)!,
      otra: refs.get(otraPosicion)!,
      tipo,
      inicio,
      fin,
    })),
  };
}

const DIRECTO = "Familiar directo";
const CONYUGE = "Cónyuge/pareja";

type Listado = readonly FilaListado[];

const ausencia = ({ ref, posicion }: FichaPropuesta, falta: "pareja" | "progenitores", detalle: string): Hallazgo => ({
  clave: `ausencia:${ref}:${falta}`,
  motivo: falta === "pareja" ? "cónyuge sin pareja" : "sin progenitores",
  posicion,
  detalle,
  implicadas: [ref],
});

function conyugesSinPareja({ personas, parejas }: Propuesta, listado: Listado): Hallazgo[] {
  const conyuges = new Set(listado.filter((f) => f.papel === CONYUGE).map((f) => `F${f.fila}`));
  const emparejados = new Set<string>(parejas.flatMap((p) => [p.una, p.otra]));
  return personas
    .filter(({ ref }) => conyuges.has(ref) && !emparejados.has(ref))
    .map((p) => ausencia(p, "pareja", "Según el listado es cónyuge, pero el dibujo no lo une a nadie."));
}

/** La primera generación es la columna de más a la izquierda: el árbol crece hacia la derecha. */
function directosSinProgenitores({ personas, progenitores }: Propuesta, listado: Listado): Hallazgo[] {
  const primera = Math.min(...listado.map((f) => f.columna));
  const posteriores = new Set(
    listado
      .filter((f) => f.papel === DIRECTO && f.columna - primera > COLUMNAS_ENTRE_APILADAS)
      .map((f) => `F${f.fila}`),
  );
  const conEllos = new Set(progenitores.map((p) => p.hijo));
  const detalle = "Es familiar directo y no es de la primera generación, pero no se le ven progenitores.";
  return personas
    .filter(({ ref }) => posteriores.has(ref) && !conEllos.has(ref))
    .map((p) => ausencia(p, "progenitores", detalle));
}

// Un nacimiento completo es «AAAA-MM-DD»
const LARGO_DE_FECHA_COMPLETA = "AAAA-MM-DD".length;

function repetidas({ personas }: Propuesta): Hallazgo[] {
  const iguales = new Map<string, FichaPropuesta[]>();
  for (const persona of personas) {
    const { nombre, apellidos, nacimiento } = persona;
    if (nacimiento?.length !== LARGO_DE_FECHA_COMPLETA) continue;
    const clave = [comparable(nombre), comparable(apellidos), nacimiento].join("|");
    iguales.set(clave, [...(iguales.get(clave) ?? []), persona]);
  }
  return Array.from(iguales.values())
    .filter((grupo) => grupo.length > 1)
    .map((grupo) => {
      const implicadas = grupo.map((p) => p.ref);
      return {
        clave: `repetida:${implicadas.join("+")}`,
        motivo: "persona repetida",
        posicion: grupo[0]!.posicion,
        detalle: "Podrían ser la misma persona: mismo nombre, mismos apellidos y mismo nacimiento.",
        implicadas,
      };
    });
}

const DE_LA_FICHA: Readonly<Record<string, string>> = {
  "nombre.obligatorio": "No tiene nombre.",
  "nombre.demasiado_largo": "El nombre pasa de 100 caracteres.",
  "apellidos.demasiado_largo": "Los apellidos pasan de 100 caracteres.",
  "nacimiento.no_valida": "El nacimiento no es una fecha válida.",
  "nacimiento.futura": "El nacimiento es una fecha futura.",
  "defuncion.no_valida": "La defunción no es una fecha válida.",
  "defuncion.futura": "La defunción es una fecha futura.",
  "defuncion.anterior_al_nacimiento": "La defunción es anterior al nacimiento.",
};

const explicar = (errores: object, textos: Readonly<Record<string, string>>) =>
  Object.entries(errores)
    .map(([campo, error]) => textos[`${campo}.${error}`])
    .join(" ");

function fichasRechazadas({ personas }: Propuesta, hoy: FechaParcial): Hallazgo[] {
  return personas.flatMap(({ ref, posicion, nombre, apellidos, nacimiento, defuncion }) => {
    const entrada = { nombre, apellidos, nacimiento: nacimiento ?? "", defuncion: defuncion ?? "" };
    const validada = validarPersona(entrada, hoy);
    return validada.ok ? [] : [incumple("ficha", `ficha:${ref}`, explicar(validada.errores, DE_LA_FICHA), posicion, [ref])];
  });
}

// El dominio pide UUID: estos solo sirven para comprobar y no se cargan
const idDePrueba = (orden: number) => `00000000-0000-4000-8000-${String(orden).padStart(12, "0")}`;

type Montaje = { readonly arbol: ArbolConParejas; readonly hallazgos: readonly Hallazgo[] };
type Nodos = ReadonlyMap<Referencia, { readonly id: PersonaId; readonly persona: FichaPropuesta }>;

function montarArbol(personas: readonly FichaPropuesta[]) {
  const nodos: Nodos = new Map(personas.map((persona, i) => [persona.ref, { id: leerPersonaId(idDePrueba(i))!, persona }]));
  const arbol: ArbolConParejas = {
    ...ARBOL_VACIO,
    parejas: [],
    personas: Array.from(nodos.values(), ({ id, persona }) => ({ ...persona, id })),
  };
  return { arbol, nodos };
}

const DE_PROGENITOR: Readonly<Record<MotivoRechazo, readonly [Regla, string]>> = {
  edad_minima: ["edad mínima", "La primera persona no le saca 12 años a la segunda, así que no puede ser su progenitor."],
  maximo_progenitores: ["máximo de progenitores", "Sería el tercer progenitor de la misma persona."],
  ciclo: ["ciclo", "El vínculo haría a alguien antepasado de sí mismo."],
  uno_mismo: ["otro vínculo", "Nadie puede ser su propio progenitor."],
  vinculo_repetido: ["otro vínculo", "El vínculo está repetido."],
  ficha_no_disponible: ["otro vínculo", "Una de las dos personas no está."],
  pareja_parentesco: ["otro vínculo", "Dejaría a una pareja como ascendiente y descendiente."],
};

function conProgenitores(inicial: Montaje, progenitores: Propuesta["progenitores"], nodos: Nodos): Montaje {
  return progenitores.reduce<Montaje>((montaje, { hijo, progenitor }) => {
    const [deHijo, deProgenitor] = [nodos.get(hijo), nodos.get(progenitor)];
    const filiacion = { hijoId: deHijo!.id, progenitorId: deProgenitor!.id };
    const { arbol, resultado } = anadirProgenitor(montaje.arbol, filiacion);
    if (resultado.ok) return { ...montaje, arbol: { ...montaje.arbol, ...arbol } };
    const [regla, detalle] = DE_PROGENITOR[resultado.motivo];
    // En el tercero se enseñan también los dos que ya tiene
    const otros =
      resultado.motivo === "maximo_progenitores"
        ? progenitores.filter((p) => p.hijo === hijo && p.progenitor !== progenitor).map((p) => p.progenitor)
        : [];
    const implicadas = [progenitor, hijo, ...otros];
    const hallazgo = incumple(regla, `progenitor:${hijo}<${progenitor}`, detalle, deHijo!.persona.posicion, implicadas);
    return { ...montaje, hallazgos: [...montaje.hallazgos, hallazgo] };
  }, inicial);
}

const DE_LAS_FECHAS: Readonly<Record<string, string>> = {
  "inicio.no_valida": "El inicio no es una fecha válida.",
  "inicio.futura": "El inicio es una fecha futura.",
  "inicio.antes_de_nacer": "El inicio es anterior al nacimiento de uno de los dos.",
  "inicio.tras_morir": "El inicio es posterior a la defunción de uno de los dos.",
  "fin.no_valida": "El fin no es una fecha válida.",
  "fin.futura": "El fin es una fecha futura.",
  "fin.anterior_al_inicio": "El fin es anterior al inicio.",
  "fin.antes_de_nacer": "El fin es anterior al nacimiento de uno de los dos.",
  "fin.tras_morir": "El fin es posterior a la defunción de uno de los dos.",
};

type Rechazo = Extract<ResultadoAlta, { ok: false }>;

const DE_PAREJA: Readonly<Record<Exclude<Rechazo["motivo"], "datos_no_validos">, readonly [Regla, string]>> = {
  parentesco: ["ascendiente y descendiente", "Una es antepasada de la otra: no pueden ser pareja."],
  no_coincidieron: ["no coincidieron en vida", "Una murió antes de que naciera la otra."],
  pareja_repetida: ["otro vínculo", "La pareja está repetida."],
  uno_mismo: ["otro vínculo", "Nadie puede ser pareja de sí mismo."],
  ficha_no_disponible: ["otro vínculo", "Una de las dos personas no está."],
  persona_no_disponible: ["otro vínculo", "Una de las dos personas no está."],
};

function motivoDe(rechazo: Rechazo): readonly [Regla, string] {
  if (rechazo.motivo !== "datos_no_validos") return DE_PAREJA[rechazo.motivo];
  return ["fechas de la relación", explicar(rechazo.errores, DE_LAS_FECHAS)];
}

function conParejas(inicial: Montaje, parejas: Propuesta["parejas"], nodos: Nodos, hoy: FechaParcial): Montaje {
  return parejas.reduce<Montaje>((montaje, { una, otra, tipo, inicio, fin }, i) => {
    const [deUna, deOtra] = [nodos.get(una), nodos.get(otra)];
    const entrada = { tipo, inicio: inicio ?? "", fin: fin ?? "" };
    const alta = anadirPareja(montaje.arbol, { personaId: deUna!.id, elegidaId: deOtra!.id, entrada }, hoy);
    if (alta.ok) {
      const admitida = { ...alta.datos, id: leerParejaId(idDePrueba(i))! };
      return { ...montaje, arbol: { ...montaje.arbol, parejas: [...montaje.arbol.parejas, admitida] } };
    }
    const [regla, detalle] = motivoDe(alta);
    const hallazgo = incumple(regla, `pareja:${una}+${otra}`, detalle, deUna!.persona.posicion, [una, otra]);
    return { ...montaje, hallazgos: [...montaje.hallazgos, hallazgo] };
  }, inicial);
}

/** Primero los progenitores y después las parejas, uno a uno sobre un árbol con todas las personas (plan 2.3). */
function vinculosRechazados({ personas, progenitores, parejas }: Propuesta, hoy: FechaParcial): readonly Hallazgo[] {
  const { arbol, nodos } = montarArbol(personas);
  const conSusProgenitores = conProgenitores({ arbol, hallazgos: [] }, progenitores, nodos);
  return conParejas(conSusProgenitores, parejas, nodos, hoy).hallazgos;
}

/** Las añade de una en una, como la aplicación, hasta que alguna no quepa. */
function fueraDeLimite({ personas }: Propuesta): Hallazgo[] {
  let { arbol } = montarArbol([]);
  for (const persona of montarArbol(personas).arbol.personas) {
    const cambio = anadirPersona(arbol, persona);
    if (!cambio.resultado.ok) {
      const detalle = `Son ${personas.length} fichas y el árbol admite ${MAX_PERSONAS}.`;
      return [incumple("límite de fichas", "limite", detalle, personas[0]!.posicion, [])];
    }
    arbol = { ...arbol, ...cambio.arbol };
  }
  return [];
}

export function comprobar(propuesta: Propuesta, listado: Listado, hoy: FechaParcial): Hallazgo[] {
  return [
    ...fueraDeLimite(propuesta),
    ...fichasRechazadas(propuesta, hoy),
    ...vinculosRechazados(propuesta, hoy),
    ...conyugesSinPareja(propuesta, listado),
    ...directosSinProgenitores(propuesta, listado),
    ...repetidas(propuesta),
  ];
}
