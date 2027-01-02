// Las decisiones del responsable: un fichero de texto, una por línea (P7).
import { esFechaParcial } from "@/features/arbol/domain/fecha-parcial";
import type { Propuesta } from "./comprobar";
import type { Referencia } from "./tipos";

export type Linea = { readonly numero: number; readonly clave: string; readonly valor: string };
export type ErrorDeLinea = { readonly numero: number; readonly motivo: string };

const HUELLA = "excel";

/** `clave = valor`; las líneas en blanco y las que empiezan por `#` no dicen nada. */
export function leerDecisiones(texto: string) {
  const lineas: Linea[] = [];
  const errores: ErrorDeLinea[] = [];
  const vistas = new Map<string, number>();
  let huella: string | null = null;
  for (const [i, escrita] of texto.split(/\r?\n/).entries()) {
    const [numero, limpia] = [i + 1, escrita.trim()];
    if (!limpia || limpia.startsWith("#")) continue;
    const igual = limpia.indexOf("=");
    const [clave, valor] = [limpia.slice(0, igual).trim(), limpia.slice(igual + 1).trim()];
    const antes = vistas.get(clave);
    if (igual < 0) errores.push({ numero, motivo: "No se entiende: falta «=»." });
    else if (antes) errores.push({ numero, motivo: `Está repetida: ya se dice en la línea ${antes}.` });
    else {
      vistas.set(clave, numero);
      if (clave === HUELLA) huella = valor;
      else lineas.push({ numero, clave, valor });
    }
  }
  return { huella, lineas, errores };
}

// ---- Qué dice cada línea ----

/** Lo propuesto, que es sobre lo único que se puede decidir: no se añaden personas (RF-13). */
export type Base = {
  readonly personas: ReadonlySet<Referencia>;
  readonly vinculos: readonly Vinculo[];
  readonly parejas: readonly ParejaPropuesta[];
  /** Las claves de las dudas que hace el informe. */
  readonly dudas: ReadonlySet<string>;
};

type Vinculo = Propuesta["progenitores"][number];
type ParejaPropuesta = Propuesta["parejas"][number];
type Datos = Pick<ParejaPropuesta, "tipo" | "inicio" | "fin">;
export type Campo = "nombre" | "apellidos" | "nacimiento" | "defuncion";
export type Partido = { readonly nombre: string; readonly apellidos: string };

export type Decision = Linea & (
  | { readonly tipo: "respuesta" }
  | { readonly tipo: "campo"; readonly ref: Referencia; readonly campo: Campo; readonly dato: string | null }
  | { readonly tipo: "omitir ficha"; readonly ref: Referencia }
  /** `partido` es `null` cuando se acepta el corte propuesto. */
  | { readonly tipo: "corte"; readonly ref: Referencia; readonly partido: Partido | null }
  | { readonly tipo: "progenitores"; readonly hijo: Referencia; readonly refs: readonly Referencia[] | null }
  | { readonly tipo: "vinculo"; readonly hijo: Referencia; readonly progenitor: Referencia; readonly anadir: boolean }
  | { readonly tipo: "pareja"; readonly una: Referencia; readonly otra: Referencia; readonly cambio: Datos | "aceptar" | "omitir" }
);

type SinLinea<T> = T extends unknown ? Omit<T, keyof Linea> : never;
/** La decisión, o por qué la línea no vale. */
type Leida = SinLinea<Decision> | string;

const SIN_GRUPO = String.raw`(?:F\d+|C:[A-Z]+\d+)`;
const REF = String.raw`(F\d+|C:[A-Z]+\d+)`;
const NO_SE_ENTIENDE = "No se entiende.";
const NO_EXISTE = "Se refiere a algo que no está en el informe. No se pueden añadir personas.";
const RESPUESTA: Leida = { tipo: "respuesta" };

export const clavePareja = (una: string, otra: string) => `pareja:${[una, otra].sort().join("+")}`;
/** La clave tal como la escribe el informe: en una pareja da igual el orden. */
export function canonica(clave: string): string {
  const [, una, otra] = new RegExp(`^pareja:${REF}\\+${REF}$`).exec(clave) ?? [];
  return una && otra ? clavePareja(una, otra) : clave;
}

export const claveVinculo = ({ hijo, progenitor }: Vinculo) => `progenitor:${hijo}<${progenitor}`;

/** La respuesta a una duda que el informe hace: solo valen las palabras que se dicen. */
const responder = (clave: string, valor: string, admitidas: readonly string[], base: Base): Leida => {
  if (!base.dudas.has(clave)) return NO_EXISTE;
  return admitidas.includes(valor) ? RESPUESTA : `No se entiende: aquí se contesta «${admitidas.join("» o «")}».`;
};

const estan = (base: Base, ...refs: readonly string[]) => refs.every((ref) => base.personas.has(ref as Referencia));

function valorDeCampo(campo: Campo, valor: string): string | null | undefined {
  if (valor === "omitir") return campo === "nombre" ? undefined : null;
  const esFecha = campo === "nacimiento" || campo === "defuncion";
  return esFecha && !esFechaParcial(valor) ? undefined : valor;
}

function corregir(ref: string, campo: Campo, valor: string, base: Base): Leida {
  if (!estan(base, ref)) return NO_EXISTE;
  const nuevo = valorDeCampo(campo, valor);
  if (nuevo === undefined) return "No se entiende el valor: una fecha se escribe AAAA, AAAA-MM o AAAA-MM-DD.";
  return { tipo: "campo", ref: ref as Referencia, campo, dato: nuevo };
}

/** La decisión sobre un corte de nombre: «aceptar» o, para corregirlo, «Nombre | Apellidos». */
function deCorte([ref = ""]: readonly string[], valor: string, base: Base): Leida {
  if (!estan(base, ref)) return NO_EXISTE;
  const corte = { tipo: "corte" as const, ref: ref as Referencia };
  if (valor === "aceptar") return { ...corte, partido: null };
  const [nombre = "", apellidos = "", ...demas] = valor.split("|").map((parte) => parte.trim());
  if (!nombre || !apellidos || demas.length > 0) return "No se entiende: «aceptar», o «Nombre | Apellidos».";
  return { ...corte, partido: { nombre, apellidos } };
}

// «casados», «separados inicio 1890 fin 1895»…
const DATOS_DE_PAREJA = /^(casados|separados|pareja)(?: inicio (\S+))?(?: fin (\S+))?$/;

function datosDePareja(valor: string): Datos | null {
  const [, tipo, inicio, fin] = DATOS_DE_PAREJA.exec(valor) ?? [];
  const fechas = [inicio, fin].filter((f) => f !== undefined);
  if (!tipo || !fechas.every(esFechaParcial)) return null;
  return { tipo: tipo as Datos["tipo"], inicio: (inicio ?? null) as Datos["inicio"], fin: (fin ?? null) as Datos["fin"] };
}

function dePareja([una = "", otra = ""]: readonly string[], valor: string, base: Base): Leida {
  if (!estan(base, una, otra) || una === otra) return NO_EXISTE;
  const pareja = { tipo: "pareja" as const, una: una as Referencia, otra: otra as Referencia };
  if (valor === "aceptar" || valor === "omitir") {
    const existe = base.parejas.some((p) => clavePareja(p.una, p.otra) === clavePareja(una, otra));
    return existe ? { ...pareja, cambio: valor } : NO_EXISTE;
  }
  const datos = datosDePareja(valor);
  return datos ? { ...pareja, cambio: datos } : "No se entiende: «casados», «separados» o «pareja», con «inicio» y «fin» si los hay.";
}

function deProgenitores([hijo = ""]: readonly string[], valor: string, base: Base): Leida {
  const refs = valor === "ninguno" ? [] : valor.split(/\s+/);
  const elegidos = valor === "aceptar" ? null : (refs as Referencia[]);
  if (!estan(base, hijo, ...(elegidos ?? []))) return NO_EXISTE;
  return { tipo: "progenitores", hijo: hijo as Referencia, refs: elegidos };
}

function deVinculo([hijo = "", progenitor = ""]: readonly string[], valor: string, base: Base): Leida {
  if (valor !== "añadir" && valor !== "omitir") return "No se entiende: aquí se contesta «añadir» u «omitir».";
  const vinculo = { hijo: hijo as Referencia, progenitor: progenitor as Referencia };
  const existe = base.vinculos.some((v) => claveVinculo(v) === claveVinculo(vinculo));
  const anadir = valor === "añadir";
  if (!estan(base, hijo, progenitor) || (!anadir && !existe)) return NO_EXISTE;
  return anadir && existe ? "Ese vínculo ya está." : { tipo: "vinculo", ...vinculo, anadir };
}

type Lector = (refs: readonly string[], valor: string, base: Base, clave: string) => Leida;

const dudaDe =
  (...admitidas: readonly string[]): Lector =>
  (_, valor, base, clave) =>
    responder(clave, valor, admitidas, base);

// Una ausencia o una repetición pueden aparecer a raíz de las propias decisiones: basta con que las fichas existan
const estaBien: Lector = (refs, valor, base) => {
  if (!estan(base, ...refs)) return NO_EXISTE;
  return valor === "bien" ? RESPUESTA : "No se entiende: aquí se contesta «bien».";
};

const CAMPO = "(nombre|apellidos|nacimiento|defuncion)";

/** Qué forma tiene cada clave y cómo se lee su valor. */
const LECTORES: readonly (readonly [RegExp, Lector])[] = [
  [new RegExp(`^ficha:${REF}:${CAMPO}$`), ([ref = "", campo], valor, base) => corregir(ref, campo as Campo, valor, base)],
  [
    new RegExp(`^ficha:${REF}$`),
    ([ref = ""], valor, base, clave) => {
      if (valor !== "omitir") return responder(clave, valor, ["aceptar", "omitir"], base);
      if (base.dudas.has(clave) && !estan(base, ref)) return RESPUESTA;
      return estan(base, ref) ? { tipo: "omitir ficha", ref: ref as Referencia } : NO_EXISTE;
    },
  ],
  [
    new RegExp(`^fecha:${REF}:(nacimiento|defuncion)$`),
    ([ref = "", campo], valor, base, clave) =>
      valor === "aceptar" ? responder(clave, valor, ["aceptar"], base) : corregir(ref, campo as Campo, valor, base),
  ],
  [new RegExp(`^fecha:${REF}$`), dudaDe("aceptar", "ignorar")],
  [new RegExp(`^nombre:${REF}$`), dudaDe("aceptar")],
  [new RegExp(`^(?:texto|anotacion):${REF}$`), dudaDe("ignorar")],
  [
    new RegExp(`^persona:${REF}$`),
    ([ref = ""], valor, base, clave) => {
      const leida = responder(clave, valor, ["aceptar", "omitir"], base);
      return valor === "omitir" && leida === RESPUESTA ? { tipo: "omitir ficha", ref: ref as Referencia } : leida;
    },
  ],
  [new RegExp(`^ausencia:${REF}:(?:pareja|progenitores)$`), (refs, ...resto) => estaBien(refs, ...resto)],
  // Dos fichas o más: «repetida:F2+F3+F4»
  [new RegExp(`^repetida:(${SIN_GRUPO}(?:\\+${SIN_GRUPO})+)$`), ([todas = ""], ...resto) => estaBien(todas.split("+"), ...resto)],
  [/^regla:/, () => "Lo que incumple una regla no se puede aceptar: hay que corregir u omitir (RF-40)."],
  [new RegExp(`^corte:${REF}$`), deCorte],
  [new RegExp(`^progenitores:${REF}$`), deProgenitores],
  [new RegExp(`^progenitor:${REF}<${REF}$`), deVinculo],
  [new RegExp(`^pareja:${REF}\\+${REF}$`), dePareja],
];

function leerLinea({ numero, clave, valor }: Linea, base: Base): Decision | ErrorDeLinea {
  const [patron, lector] = LECTORES.find(([p]) => p.test(clave)) ?? [];
  const leida = patron && lector ? lector(patron.exec(clave)!.slice(1), valor, base, clave) : NO_SE_ENTIENDE;
  return typeof leida === "string" ? { numero, motivo: leida } : ({ numero, clave, valor, ...leida } as Decision);
}

// ---- Las que se contradicen ----

/** Lo que una decisión da por hecho que va a existir. */
function fichasQueUsa(d: Decision): readonly Referencia[] {
  if (d.tipo === "campo" || d.tipo === "corte") return [d.ref];
  if (d.tipo === "progenitores") return d.refs ? [d.hijo, ...d.refs] : [];
  if (d.tipo === "vinculo") return d.anadir ? [d.hijo, d.progenitor] : [];
  return d.tipo === "pareja" && typeof d.cambio !== "string" ? [d.una, d.otra] : [];
}

function chocanLosVinculos(a: Decision, b: Decision): boolean {
  if (a.tipo !== "vinculo" || b.tipo !== "progenitores" || a.hijo !== b.hijo || !b.refs) return false;
  return a.anadir ? b.refs.length === 0 : b.refs.includes(a.progenitor);
}

function chocan(a: Decision, b: Decision): boolean {
  if (a.tipo === "omitir ficha") return fichasQueUsa(b).includes(a.ref) || b.clave === `persona:${a.ref}`;
  if (a.tipo === "campo") return b.tipo === "campo" && a.ref === b.ref && a.campo === b.campo;
  if (a.tipo === "corte") return b.tipo === "campo" && a.ref === b.ref && ["nombre", "apellidos"].includes(b.campo);
  if (a.tipo === "pareja") return b.tipo === "pareja" && clavePareja(a.una, a.otra) === clavePareja(b.una, b.otra);
  return chocanLosVinculos(a, b);
}

// Se señala la línea de más abajo, se escriban en el orden que se escriban
function contradicciones(decisiones: readonly Decision[]): ErrorDeLinea[] {
  return decisiones.flatMap((b, i) => {
    const a = decisiones.slice(0, i).find((antes) => chocan(antes, b) || chocan(b, antes));
    return a ? [{ numero: b.numero, motivo: `Contradice a la línea ${a.numero}.` }] : [];
  });
}

/** Todas las líneas con respuesta. Si alguna no vale, no se aplica ninguna (RF-15). */
export function interpretar(lineas: readonly Linea[], base: Base) {
  const leidas = lineas.filter((l) => l.valor !== "").map((l) => leerLinea(l, base));
  const decisiones = leidas.filter((l): l is Decision => "tipo" in l);
  const errores = [...leidas.filter((l): l is ErrorDeLinea => "motivo" in l), ...contradicciones(decisiones)];
  return { decisiones: errores.length > 0 ? [] : decisiones, errores };
}

// ---- Lo que añade el script ----

const CABECERA = [
  "# Una decisión por línea. Las líneas sin respuesta están pendientes; lo que escribas no se cambia.",
  "# aceptar · omitir · bien (ausencias y repetidas) · ignorar (textos) · corregir: ficha:F41:apellidos = …",
  "# progenitores:F52 = F12 F13 · progenitor:F52<F80 = añadir · pareja:F12+F13 = casados inicio 1890-01-02",
  "# corte de nombre: corte:F41 = aceptar, o corte:F41 = Nombre | Apellidos para corregirlo",
];

const pendienteDe = (clave: string) =>
  clave.startsWith("regla:") ? `# Pendiente ${clave}: corrige u omite (no se puede aceptar).` : `${clave} =`;

/** Lo escrito, tal cual, y detrás lo pendiente que todavía no esté. */
export function anadirPendientes(texto: string | null, huella: string, pendientes: readonly { clave: string }[]) {
  const escrito = texto ?? [...CABECERA, `${HUELLA} = ${huella}`].join("\n");
  const dichas = new Set(leerDecisiones(escrito).lineas.map((l) => canonica(l.clave)));
  const nuevas = pendientes
    .filter(({ clave }) => !dichas.has(canonica(clave)))
    .map(({ clave }) => pendienteDe(clave))
    .filter((linea) => !escrito.includes(linea));
  const cierre = escrito.endsWith("\n") ? "" : "\n";
  return nuevas.length > 0 ? `${escrito}${cierre}${nuevas.join("\n")}\n` : escrito;
}
