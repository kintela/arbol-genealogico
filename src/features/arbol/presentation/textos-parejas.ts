import type { ResultadoDeAlta } from "../application/anadir-pareja";
import type { ErroresPareja, Pareja, TipoDePareja } from "../domain/pareja";
import { formatearFecha, nombreCompleto, USA_FORMATO } from "./textos";

export const SIN_PAREJAS = "No tiene parejas registradas.";

export const PAREJA_YA_NO_EXISTE = "Esta pareja ya no existe.";

/** RF-40: `persona` es la de la ficha abierta. */
export function preguntaAlQuitar(pareja: string, persona: string): string {
  return `¿Quitar a ${pareja} como pareja de ${persona}? Se borrarán también el tipo y las fechas de la relación.`;
}

/** El título de la sección está en la ficha, fuera de lo que se repinta con las parejas. */
export const ID_TITULO_PAREJAS = "titulo-parejas";

export const PAREJAS_NO_CARGADAS = "No se han podido cargar las parejas.";

export const NOMBRES_DE_TIPO: Record<TipoDePareja, string> = {
  casados: "casados",
  separados: "separados",
  pareja_de_hecho: "pareja de hecho",
  pareja: "pareja",
};

/** El tipo y las fechas que consten, cada una con la precisión con la que se guardó (RF-1 y RF-15). */
export function describirRelacion({ tipo, inicio, fin }: Pick<Pareja, "tipo" | "inicio" | "fin">): string {
  const fechas = [
    inicio && `inicio: ${formatearFecha(inicio)}`,
    fin && `fin: ${formatearFecha(fin)}`,
  ];
  return [NOMBRES_DE_TIPO[tipo], ...fechas].filter(Boolean).join(", ");
}

export const SIN_CANDIDATOS = "No hay a quién elegir como pareja.";

type Rechazado = Extract<ResultadoDeAlta, { ok: false }>;

export type MotivoSobreLaPareja = Exclude<Rechazado["motivo"], "datos_no_validos" | "ficha_no_disponible">;

/** `ficha` es el nombre de la persona de la ficha abierta y `elegida`, el de la otra. */
export function mensajeSobreLaPareja(motivo: MotivoSobreLaPareja, ficha: string, elegida = "La persona elegida"): string {
  const losDos = `${ficha} y ${elegida}`;
  const mensajes: Record<MotivoSobreLaPareja, string> = {
    uno_mismo: "No se puede añadir: nadie puede ser su propia pareja.",
    pareja_repetida: `${losDos} ya son pareja.`,
    parentesco: `No se puede añadir: ${losDos} son ascendiente y descendiente.`,
    no_coincidieron: `No se puede añadir: ${losDos} no coincidieron en vida.`,
    persona_no_disponible: `${elegida} ya no está disponible.`,
  };
  return mensajes[motivo];
}

type CampoDePareja = keyof ErroresPareja;
type ErrorDeFecha = NonNullable<ErroresPareja["inicio"] | ErroresPareja["fin"]>;

function mensajeDeFecha(campo: "inicio" | "fin", error: ErrorDeFecha, nombrada: string): string {
  const fecha = `La fecha de ${campo}`;
  const mensajes: Record<ErrorDeFecha, string> = {
    no_valida: `${fecha} no es válida. ${USA_FORMATO}`,
    futura: `${fecha} no puede ser posterior a hoy.`,
    anterior_al_inicio: "La fecha de fin no puede ser anterior a la de inicio.",
    antes_de_nacer: `${fecha} no encaja: es anterior al nacimiento de ${nombrada}.`,
    tras_morir: `${fecha} no encaja: es posterior a la defunción de ${nombrada}.`,
  };
  return mensajes[error];
}

export type MensajesDePareja = Partial<Record<CampoDePareja, string>>;

/** El mensaje de cada campo que falla, con los nombres guardados que devuelve el servidor (RF-18). */
export function mensajesDePareja({ errores, nombrados }: Pick<Extract<Rechazado, { motivo: "datos_no_validos" }>, "errores" | "nombrados">) {
  const mensajes: MensajesDePareja = {};
  if (errores.persona) mensajes.persona = "Elige una persona.";
  if (errores.tipo) mensajes.tipo = "Elige un tipo de relación.";
  for (const campo of ["inicio", "fin"] as const) {
    const error = errores[campo];
    const nombrada = nombrados?.[campo];
    if (error) mensajes[campo] = mensajeDeFecha(campo, error, nombrada ? nombreCompleto(nombrada) : "la otra persona");
  }
  return mensajes;
}
