import type { Arbol } from "./arbol";
import { esSeguroAnterior, leerFecha, type ErrorFecha, type FechaParcial } from "./fecha-parcial";
import { ordenarPersonas } from "./orden";
import type { ParejaId } from "./pareja-id";
import { soloNombre, type Persona } from "./persona";
import type { PersonaId } from "./persona-id";
import { sinVacios } from "./sin-vacios";

const TIPOS = ["casados", "separados", "pareja_de_hecho", "pareja"] as const;

export type TipoDePareja = (typeof TIPOS)[number];

export type Pareja = {
  readonly id: ParejaId;
  readonly personaAId: PersonaId;
  readonly personaBId: PersonaId;
  readonly tipo: TipoDePareja;
  readonly inicio: FechaParcial | null;
  readonly fin: FechaParcial | null;
};

/** El árbol con sus parejas: lo piden las reglas que las comprueban, para no decidir sin haberlas leído. */
export type ArbolConParejas = Arbol & { readonly parejas: readonly Pareja[] };

/** `null` es un tipo que no se admite, también el vacío (RF-8 y RF-9). */
export function leerTipoDePareja(texto: string): TipoDePareja | null {
  return TIPOS.find((tipo) => tipo === texto) ?? null;
}

/** Lo que llega del formulario, sin validar. */
export type EntradaPareja = { readonly tipo: string; readonly inicio: string; readonly fin: string };

type ErrorEncaje = "antes_de_nacer" | "tras_morir";

export type ErroresPareja = {
  readonly persona?: "sin_elegir";
  readonly tipo?: "no_admitido";
  readonly inicio?: ErrorFecha | ErrorEncaje;
  readonly fin?: ErrorFecha | "anterior_al_inicio" | ErrorEncaje;
};

type Nombrada = ReturnType<typeof soloNombre>;

/** A quién se refiere el motivo de cada fecha. Va aparte de los códigos, que acaban en Sentry (P13). */
export type NombradosPareja = { readonly inicio?: Nombrada; readonly fin?: Nombrada };

type ValidacionPareja =
  | { readonly ok: true; readonly datos: Pick<Pareja, "tipo" | "inicio" | "fin"> }
  | { readonly ok: false; readonly errores: ErroresPareja; readonly nombrados?: NombradosPareja };

type Lectura = ReturnType<typeof leerFecha>;

/** RF-17, solo entre dos fechas válidas y no futuras. */
function errorDeOrden(inicio: Lectura, fin: Lectura): "anterior_al_inicio" | undefined {
  if (inicio.error || !inicio.fecha || !fin.fecha) return undefined;
  return esSeguroAnterior(fin.fecha, inicio.fecha) ? "anterior_al_inicio" : undefined;
}

/** RF-18: por qué una fecha no encaja y a quién se nombra. Antes los nacimientos que las defunciones. */
function encaje(fecha: FechaParcial | null, personas: readonly Persona[]) {
  if (!fecha) return undefined;
  const nacida = personas.find(({ nacimiento }) => nacimiento && esSeguroAnterior(fecha, nacimiento));
  if (nacida) return { motivo: "antes_de_nacer" as const, persona: soloNombre(nacida) };
  const muerta = personas.find(({ defuncion }) => defuncion && esSeguroAnterior(defuncion, fecha));
  return muerta && { motivo: "tras_morir" as const, persona: soloNombre(muerta) };
}

/** `personas` son las dos de la pareja; vacía si aún no se sabe quiénes son (RF-46). */
export function validarPareja(entrada: EntradaPareja, personas: readonly Persona[], hoy: FechaParcial): ValidacionPareja {
  const inicio = leerFecha(entrada.inicio.trim(), hoy);
  const fin = leerFecha(entrada.fin.trim(), hoy);
  const tipo = leerTipoDePareja(entrada.tipo);
  const ordenadas = ordenarPersonas(personas);
  // Cada campo da un solo motivo: las fichas solo se miran si la fecha no tiene otro (RF-33)
  const encajeInicio = inicio.error ? undefined : encaje(inicio.fecha, ordenadas);
  const orden = fin.error ?? errorDeOrden(inicio, fin);
  const encajeFin = orden ? undefined : encaje(fin.fecha, ordenadas);
  const errores: ErroresPareja = sinVacios({
    tipo: tipo ? undefined : ("no_admitido" as const),
    inicio: inicio.error ?? encajeInicio?.motivo,
    fin: orden ?? encajeFin?.motivo,
  });
  if (Object.keys(errores).length === 0) return { ok: true, datos: { tipo: tipo!, inicio: inicio.fecha, fin: fin.fecha } };
  const nombrados: NombradosPareja = sinVacios({ inicio: encajeInicio?.persona, fin: encajeFin?.persona });
  return { ok: false, errores, ...(Object.keys(nombrados).length > 0 && { nombrados }) };
}
