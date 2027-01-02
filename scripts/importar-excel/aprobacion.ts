// La aprobación guarda el contenido exacto que se cargará y deja de valer si algo cambia (P9, RF-18).
import { createHash } from "node:crypto";
import type { Propuesta } from "./comprobar";
import { ErrorDeImportacion } from "./errores";
import { porFilaYColumna } from "./posiciones";
import type { Revision } from "./revision";

const huellaDe = (dato: unknown) => createHash("sha256").update(JSON.stringify(dato)).digest("hex");

type Persona = Propuesta["personas"][number];

// Primero las del listado, por su fila, y después las demás, de arriba abajo y de izquierda a derecha (RF-35)
const filaDelListado = ({ ref }: Persona) => (ref.startsWith("F") ? Number(ref.slice(1)) : Number.MAX_SAFE_INTEGER);
const enOrdenDeCarga = (a: Persona, b: Persona) =>
  filaDelListado(a) - filaDelListado(b) || porFilaYColumna(a.posicion, b.posicion);

const ordenadas = <T>(lista: readonly T[]) => [...lista].sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b)));

const datosDe = ({ ref, nombre, apellidos, nacimiento, defuncion }: Omit<Persona, "posicion">) => ({
  ref,
  nombre,
  apellidos,
  nacimiento,
  defuncion,
});

function contenidoDe({ personas, progenitores, parejas }: Propuesta) {
  return {
    personas: [...personas].sort(enOrdenDeCarga).map(datosDe),
    progenitores: ordenadas(progenitores.map(({ hijo, progenitor }) => ({ hijo, progenitor }))),
    parejas: ordenadas(parejas.map(({ una, otra, tipo, inicio, fin }) => ({ una, otra, tipo, inicio, fin }))),
  };
}

const huellas = (revision: Pick<Revision, "propuesta" | "claros">) => ({
  huellaDeClaros: huellaDe(revision.claros),
  huellaDeContenido: huellaDe(contenidoDe(revision.propuesta)),
});

/** Por qué no se puede aprobar todavía, sin ningún dato; `null` si se puede. */
export function porQueNoSePuede({ errores, pendientes }: Pick<Revision, "errores" | "pendientes">): string | null {
  if (errores.length > 0) return `Hay ${errores.length} líneas de decisiones.txt que no valen.`;
  if (pendientes.length === 0) return null;
  const cortes = pendientes.filter((d) => d.motivo === "corte de nombre").length;
  const deCortes = cortes > 0 ? `, ${cortes} de ellas cortes de nombre sin confirmar` : "";
  return `Quedan ${pendientes.length} decisiones pendientes${deCortes}.`;
}

type Aprobable = Pick<Revision, "propuesta" | "claros" | "errores" | "pendientes">;

/** De qué sale lo aprobado: las huellas del contenido del Excel y de decisiones.txt, y dónde está el Excel. */
export type Origen = { readonly excel: string; readonly rutaDelExcel: string; readonly decisiones: string };

export function aprobar(revision: Aprobable, origen: Origen, nuevoId: () => string) {
  const impedimento = porQueNoSePuede(revision);
  if (impedimento) throw new ErrorDeImportacion(impedimento);
  const contenido = contenidoDe(revision.propuesta);
  const aprobada = {
    ...origen,
    ...huellas(revision),
    ...contenido,
    personas: contenido.personas.map((persona) => ({ id: nuevoId(), ...persona })),
  };
  // El sello lo cubre todo, también los ids y las huellas
  return { ...aprobada, sello: huellaDe(aprobada) };
}

export type Aprobacion = ReturnType<typeof aprobar>;

/** Que lo que hay en aprobacion.json es lo que se aprobó, sin haber tocado una letra. */
export function estaEntera({ sello, ...aprobada }: Aprobacion): boolean {
  return huellaDe(aprobada) === sello;
}

type Ahora = Pick<Origen, "excel" | "decisiones">;

export function porQueNoVale(aprobacion: Aprobacion, revision: Revision, { excel, decisiones }: Ahora): string | null {
  if (!estaEntera(aprobacion)) return "No es como la dejó «aprobar»: hay que aprobar otra vez.";
  if (aprobacion.excel !== excel) return "Es de otro Excel: hay que aprobar otra vez.";
  const impedimento = porQueNoSePuede(revision);
  if (impedimento) return impedimento;
  const ahora = huellas(revision);
  const cambiado = [
    ["los vínculos claros", aprobacion.huellaDeClaros === ahora.huellaDeClaros] as const,
    ["el contenido", aprobacion.huellaDeContenido === ahora.huellaDeContenido] as const,
    ["decisiones.txt", aprobacion.decisiones === decisiones] as const,
  ].find(([, igual]) => !igual);
  return cambiado ? `Ha cambiado ${cambiado[0]}: hay que aprobar otra vez.` : null;
}
