// La revisión entera: lo deducido, lo decidido y lo que queda por decidir (RF-16).
import type { FechaParcial } from "@/features/arbol/domain/fecha-parcial";
import {
  camposCorregidos,
  corregida,
  corregidaTrasDeducir,
  cortesDecididos,
  familiasDecididas,
  fichasOmitidas,
  parejasDecididas,
  vinculosDecididos,
} from "./aplicar";
import { comprobar, propuestaDeducida, type Hallazgo, type Propuesta } from "./comprobar";
import { canonica, claveVinculo, clavePareja, interpretar, leerDecisiones, type Decision } from "./decisiones";
import { completarApellidos } from "./deducir-apellidos";
import { ErrorDeImportacion } from "./errores";
import { unirFichas } from "./fichas";
import type { Hoja } from "./hoja";
import { todasLasDudas } from "./informe";
import { deducirParejas, type Pareja } from "./parejas";
import { deducirProgenitores, progenitoresPropuestos, type Familia } from "./progenitores";
import { clasificarCeldas } from "./textos";
import type { Duda, Referencia } from "./tipos";

/** `texto` es el contenido de decisiones.txt, o `null` si todavía no existe. */
type Entrada = { readonly huella: string; readonly texto: string | null; readonly hoy: FechaParcial };

function leer({ huella, texto }: Entrada) {
  const leidas = leerDecisiones(texto ?? "");
  if (texto !== null && leidas.huella !== huella) {
    throw new ErrorDeImportacion(
      "El Excel no es el mismo con el que se empezó a revisar. No se aplica nada: recupera el anterior o empieza de nuevo con otra carpeta.",
    );
  }
  return leidas;
}

const REFERENCIA = /F\d+|C:[A-Z]+\d+/g;
/** Las dudas que cierra una corrección: la de su fecha o, si es de nombre o apellidos, la del nombre. */
function cerradasPorCorregir(campos: ReturnType<typeof camposCorregidos>): ReadonlySet<string> {
  return new Set(
    Array.from(campos, ([ref, valores]) =>
      Object.keys(valores).map((campo) =>
        campo === "nombre" || campo === "apellidos" ? `nombre:${ref}` : `fecha:${ref}:${campo}`,
      ),
    ).flat(),
  );
}

/** Ningún corte de nombre se carga sin decisión: cada propuesto es una duda. */
function dudasDeCortes(
  cortes: ReturnType<typeof completarApellidos>["apellidos"]["cortes"],
  personas: Propuesta["personas"],
): Duda[] {
  const posiciones = new Map(personas.map((p) => [p.ref, p.posicion]));
  return Array.from(cortes, ([ref, { actual, nombre, apellidos }]) => ({
    clave: `corte:${ref}`,
    motivo: "corte de nombre",
    posicion: posiciones.get(ref) ?? "",
    detalle: `«${actual}» se parte en nombre «${nombre}» y apellidos «${apellidos}»: «aceptar», o corregirlo con «Nombre | Apellidos».`,
  }));
}

/** Una duda se cierra al contestarla, al corregir lo que pregunta o al omitir a alguien de quien habla. */
function sinDecidir(dudas: readonly Duda[], decisiones: readonly Decision[]) {
  const omitidas = fichasOmitidas(decisiones);
  const cerradas = cerradasPorCorregir(camposCorregidos(decisiones));
  const dichas = new Set(decisiones.map((d) => canonica(d.clave)));
  return dudas.filter(
    ({ clave }) =>
      !dichas.has(canonica(clave)) &&
      !cerradas.has(clave) &&
      !(clave.match(REFERENCIA) ?? []).some((ref) => omitidas.has(ref as Referencia)),
  );
}

/** Lo que estaba propuesto y ya no se cargará (RF-14). */
function loOmitido(
  propuesto: Pick<Propuesta, "progenitores" | "parejas">,
  final: Propuesta,
  fichas: ReadonlySet<Referencia>,
) {
  const vinculos = new Set(final.progenitores.map(claveVinculo));
  const parejas = new Set(final.parejas.map((p) => clavePareja(p.una, p.otra)));
  return {
    fichas: [...fichas],
    progenitores: propuesto.progenitores.filter((v) => !vinculos.has(claveVinculo(v))),
    parejas: propuesto.parejas.filter((p) => !parejas.has(clavePareja(p.una, p.otra))),
  };
}

/** Lo que ha salido del dibujo sin ninguna duda y ninguna línea lo toca: se acepta en bloque (RF-13). */
function vinculosClaros(
  familias: readonly Familia[],
  parejas: readonly Pareja[],
  final: Propuesta,
  decisiones: readonly Decision[],
): string[] {
  const dichas = new Set(decisiones.map((d) => canonica(d.clave)));
  const hijosClaros = new Set(familias.flatMap((f) => f.hijos.filter((h) => h.reparos.length === 0).map((h) => h.ref)));
  const conReparos = new Set(familias.flatMap((f) => f.hijos.filter((h) => h.reparos.length > 0).map((h) => h.ref)));
  const progenitores = final.progenitores
    .filter((v) => hijosClaros.has(v.hijo) && !conReparos.has(v.hijo))
    .filter((v) => !dichas.has(`progenitores:${v.hijo}`) && !dichas.has(claveVinculo(v)))
    .map(({ hijo, progenitor }) => `${hijo}<${progenitor}`);
  const claves = new Set(parejas.filter((p) => p.reparos.length === 0).map((p) => canonica(p.clave)));
  const deParejas = final.parejas
    .filter((p) => claves.has(clavePareja(p.una, p.otra)) && !dichas.has(clavePareja(p.una, p.otra)))
    .map((p) => [`${p.una}+${p.otra}`, p.tipo, p.inicio, p.fin].filter(Boolean).join(" "));
  return [...progenitores, ...deParejas].sort();
}

export function revisar(hoja: Hoja, entrada: Entrada) {
  const unidas = unirFichas(hoja);
  const textos = clasificarCeldas(hoja);
  const parejas = deducirParejas(hoja, unidas.fichas);
  const deducido = deducirProgenitores(hoja, unidas.fichas, parejas, textos);
  const dudas = todasLasDudas(unidas, textos, parejas, deducido);
  const todas = [...unidas.fichas, ...deducido.personas];
  const propuesto = {
    personas: new Set(todas.map((p) => p.ref)),
    vinculos: progenitoresPropuestos(deducido.familias),
    parejas: propuestaDeducida(unidas.fichas, parejas, deducido).parejas,
    dudas: new Set(dudas.map((d) => d.clave)),
  };

  const leidas = leer(entrada);
  const interpretadas = interpretar(leidas.lineas, propuesto);
  const errores = [...leidas.errores, ...interpretadas.errores].sort((a, b) => a.numero - b.numero);
  const decisiones = errores.length > 0 ? [] : interpretadas.decisiones;

  const omitidas = fichasOmitidas(decisiones);
  const campos = camposCorregidos(decisiones);
  const corregir = corregida(campos);
  const fichas = unidas.fichas.map(corregir);
  const personas = deducido.personas.map(corregir);
  const completado = completarApellidos(
    { ...unidas, fichas },
    { ...deducido, personas, familias: familiasDecididas(deducido.familias, decisiones) },
    cortesDecididos(decisiones),
  );
  const otraVez = corregidaTrasDeducir(campos, [...fichas, ...personas]);
  const union = { ...completado.union, fichas: completado.union.fichas.map(otraVez) };
  const progenitores = {
    ...completado.progenitores,
    personas: completado.progenitores.personas.map(otraVez),
    familias: deducido.familias,
  };

  const queda = <T extends { readonly ref: Referencia }>(p: T) => !omitidas.has(p.ref);
  const entreLasQueQuedan = (...refs: readonly Referencia[]) => refs.every((ref) => !omitidas.has(ref));
  const propuesta: Propuesta = {
    personas: [...union.fichas, ...progenitores.personas].filter(queda),
    progenitores: vinculosDecididos(propuesto.vinculos, decisiones).filter((v) => entreLasQueQuedan(v.hijo, v.progenitor)),
    parejas: parejasDecididas(propuesto.parejas, decisiones).filter((p) => entreLasQueQuedan(p.una, p.otra)),
  };
  const hallazgos: Hallazgo[] = comprobar(propuesta, hoja.listado, entrada.hoy);
  return {
    union,
    textos,
    parejas,
    progenitores,
    apellidos: completado.apellidos,
    hallazgos,
    propuesta,
    decisiones,
    claros: vinculosClaros(deducido.familias, parejas.parejas, propuesta, decisiones),
    omitidos: loOmitido({ progenitores: propuesto.vinculos, parejas: propuesto.parejas }, propuesta, omitidas),
    // Las de las personas en celdas, con lo que ya se sabe de sus apellidos
    pendientes: [
      ...sinDecidir(todasLasDudas(unidas, textos, parejas, progenitores), decisiones),
      ...sinDecidir(dudasDeCortes(completado.apellidos.cortes, propuesta.personas), decisiones),
      ...sinDecidir(hallazgos, decisiones),
    ] as Duda[],
    errores,
  };
}

export type Revision = ReturnType<typeof revisar>;
