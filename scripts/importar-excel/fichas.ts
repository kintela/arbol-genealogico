import type { FechaParcial } from "@/features/arbol/domain/fecha-parcial";
import { leerValor, separarVida, type Lectura } from "./fechas";
import type { Caja, Ficha, FilaListado, Hoja } from "./hoja";
import { contrastarNombre } from "./nombres";
import { celdaDe } from "./posiciones";
import type { Aviso, Duda, Referencia } from "./tipos";

export type FichaPropuesta = {
  readonly ref: Referencia;
  readonly posicion: string;
  readonly nombre: string;
  readonly apellidos: string;
  readonly nacimiento: FechaParcial | null;
  readonly defuncion: FechaParcial | null;
  /** El dibujo añade apellidos al listado y se ha tomado su nombre completo: para revisarlo. */
  readonly nombreDelDibujo?: true;
};

// Donde empiezan las fechas dentro de una ficha dibujada: «n/» o «+/»
const PRIMERA_MARCA = /(?<=^|\s)(?=n\s*(?:\.\s*)?\/|\+\s*\/)/i;

const recortar = (texto: string) => texto.replace(/\s+/g, " ").trim();

/** Separa de un texto las fechas que lleve detrás. */
function partir(texto: string) {
  // Con `search` y no con `split`: la marca puede ser lo primero que hay en los apellidos
  const marca = texto.search(PRIMERA_MARCA);
  return marca < 0 ? { antes: texto, fechas: "" } : { antes: texto.slice(0, marca), fechas: texto.slice(marca) };
}

function leerFicha(ficha: Ficha) {
  const { antes, fechas } = partir(ficha.lineas.join(" "));
  return { nombre: recortar(antes), vida: separarVida(fechas) };
}

const sinDato = (lectura: Lectura) => lectura.fecha === null && !lectura.dudosa;

/** Junta lo que dicen dos sitios del listado sobre la misma fecha; si no coinciden, no se elige. */
function juntar(una: Lectura, otra: Lectura): Lectura {
  if (sinDato(una)) return otra;
  if (sinDato(otra) || una.fecha === otra.fecha) return una;
  return { fecha: null, dudosa: `${una.dudosa ?? una.fecha} y ${otra.dudosa ?? otra.fecha}` };
}

/**
 * La fila del listado, interpretada. La extracción dejó en algunas el nacimiento detrás de los apellidos,
 * así que las fechas se buscan en las cuatro columnas.
 */
function leerFila(fila: FilaListado) {
  const nombre = partir(fila.nombre);
  const apellidos = partir(fila.apellidos);
  const enElNombre = separarVida(`${nombre.fechas} ${apellidos.fechas}`.trim());
  const columna = typeof fila.nacimiento === "string" ? separarVida(fila.nacimiento) : null;
  const nacimiento = columna?.nacimiento ?? leerValor(fila.nacimiento);
  const defuncion = juntar(columna?.defuncion ?? leerValor(""), leerValor(fila.defuncion));
  return {
    nombre: nombre.antes.trim(),
    apellidos: apellidos.antes.trim(),
    nacimiento: juntar(nacimiento, enElNombre.nacimiento),
    defuncion: juntar(defuncion, enElNombre.defuncion),
    fallecido: enElNombre.fallecido || Boolean(columna?.fallecido),
  };
}

const citar = (lectura: Lectura) => {
  const texto = lectura.dudosa ?? lectura.fecha;
  return texto ? `«${texto}»` : "no pone ninguna";
};

const NOMBRE_DEL_CAMPO = { nacimiento: "nacimiento", defuncion: "defunción" } as const;

function preguntaDeFecha(ilegible: boolean, campo: keyof typeof NOMBRE_DEL_CAMPO, listado: Lectura, dibujo: Lectura) {
  const quePone = listado.dudosa || listado.fecha ? `pone ${citar(listado)}` : citar(listado);
  const dicen = `El listado ${quePone} y el dibujo ${citar(dibujo)}.`;
  const fecha = NOMBRE_DEL_CAMPO[campo];
  if (ilegible) return `No se entiende la fecha de ${fecha}. ${dicen} Se propone dejarla sin fecha.`;
  const propuesta = listado.fecha ? "Se propone lo del listado." : "Se propone dejarla sin fecha, como el listado.";
  return `¿Cuál es la fecha de ${fecha}? ${dicen} ${propuesta}`;
}

type Sitio = { readonly ref: Referencia; readonly posicion: string };

function dudaDeFecha(sitio: Sitio, campo: "nacimiento" | "defuncion", listado: Lectura, dibujo: Lectura): Duda[] {
  const dibujoDistinto = Boolean(dibujo.dudosa) || (dibujo.fecha !== null && dibujo.fecha !== listado.fecha);
  const ilegible = Boolean(listado.dudosa) || (Boolean(dibujo.dudosa) && listado.fecha === null);
  if (!ilegible && !dibujoDistinto) return [];
  return [
    {
      clave: `fecha:${sitio.ref}:${campo}`,
      motivo: ilegible ? "fecha" : "diferencia",
      posicion: sitio.posicion,
      detalle: preguntaDeFecha(ilegible, campo, listado, dibujo),
    },
  ];
}

type Unida = { readonly propuesta: FichaPropuesta; readonly dudas: readonly Duda[]; readonly avisos: readonly Aviso[] };

function avisosDeDefuncion(fallecido: boolean, defunciones: readonly Lectura[], posicion: string): Aviso[] {
  return fallecido && defunciones.every(sinDato) ? [{ motivo: "fallecido sin fecha", posicion }] : [];
}

function unir(fila: FilaListado, ficha: Ficha): Unida {
  const listado = leerFila(fila);
  const dibujo = leerFicha(ficha);
  const sitio: Sitio = { ref: `F${fila.fila}`, posicion: celdaDe(ficha.desde) };
  const contraste = contrastarNombre(listado, dibujo.nombre);
  const nombre =
    contraste.tipo === "del dibujo"
      ? { nombre: contraste.nombre, apellidos: contraste.apellidos, nombreDelDibujo: true as const }
      : { nombre: listado.nombre, apellidos: listado.apellidos };
  const dudaDeNombre: Duda[] =
    contraste.tipo === "duda"
      ? [{ clave: `nombre:${sitio.ref}`, motivo: "diferencia", posicion: sitio.posicion, detalle: contraste.detalle }]
      : [];
  const propuesta: FichaPropuesta = {
    ...sitio,
    ...nombre,
    nacimiento: listado.nacimiento.fecha,
    defuncion: listado.defuncion.fecha,
  };
  const dudas = [
    ...dudaDeNombre,
    ...dudaDeFecha(sitio, "nacimiento", listado.nacimiento, dibujo.vida.nacimiento),
    ...dudaDeFecha(sitio, "defuncion", listado.defuncion, dibujo.vida.defuncion),
  ];
  const fallecido = dibujo.vida.fallecido || listado.fallecido;
  const defunciones = [listado.defuncion, dibujo.vida.defuncion];
  return { propuesta, dudas, avisos: avisosDeDefuncion(fallecido, defunciones, sitio.posicion) };
}

/** Una ficha que no está en el listado: se propone con lo escrito, sin deducir nada (RF-32). */
function proponer(ficha: Ficha): Unida {
  const { nombre, vida } = leerFicha(ficha);
  const posicion = celdaDe(ficha.desde);
  const ref: Referencia = `C:${posicion}`;
  const propuesta: FichaPropuesta = {
    ref,
    posicion,
    nombre,
    apellidos: "",
    nacimiento: vida.nacimiento.fecha,
    defuncion: vida.defuncion.fecha,
  };
  const dudas: Duda[] = [
    {
      clave: `persona:${ref}`,
      motivo: "solo en el dibujo",
      posicion,
      detalle: `Esta ficha está en el dibujo y no en el listado. ¿Se carga? Se propone «${nombre}», sin separar apellidos.`,
    },
    ...(["nacimiento", "defuncion"] as const).flatMap((campo): Duda[] => {
      const { dudosa } = vida[campo];
      return dudosa
        ? [
            {
              clave: `fecha:${ref}:${campo}`,
              motivo: "fecha",
              posicion,
              detalle: `No se entiende la fecha de ${NOMBRE_DEL_CAMPO[campo]}: el dibujo pone «${dudosa}». Se propone dejarla sin fecha.`,
            },
          ]
        : [];
    }),
  ];
  return { propuesta, dudas, avisos: avisosDeDefuncion(vida.fallecido, [vida.defuncion], posicion) };
}

const nombreCompleto = ({ nombre, apellidos }: { nombre: string; apellidos: string }) =>
  `${nombre} ${apellidos}`.trim();

const deArribaAbajo = (a: Ficha, b: Ficha) => a.desde.fila - b.desde.fila || a.desde.columna - b.desde.columna;

const dudaDeFila = (fila: FilaListado): Duda => ({
  clave: `ficha:F${fila.fila}`,
  motivo: "fila sin ficha",
  posicion: celdaDe({ columna: fila.columna, fila: fila.filaAnclaje }),
  detalle: `La fila ${fila.fila} del listado (2.ª pestaña), «${nombreCompleto(fila)}», no tiene ficha en ese sitio del dibujo. De momento no se carga.`,
});

/** Las fichas salen del listado, contrastado con el dibujo; las que solo están en el dibujo van detrás. */
export function unirFichas(hoja: Hoja) {
  const libres = new Map(hoja.fichas.map((f) => [celdaDe(f.desde), f]));
  const unidas: Unida[] = [];
  const sinFicha: Duda[] = [];
  for (const fila of hoja.listado) {
    const anclaje = celdaDe({ columna: fila.columna, fila: fila.filaAnclaje });
    const ficha = libres.get(anclaje);
    if (ficha) unidas.push(unir(fila, ficha));
    else sinFicha.push(dudaDeFila(fila));
    libres.delete(anclaje);
  }
  const enCabecera = ({ desde }: Caja) => hoja.separador !== null && desde.fila < hoja.separador;
  const sueltas = [...libres.values()].sort(deArribaAbajo);
  const todas = [...unidas, ...sueltas.filter((f) => !enCabecera(f)).map(proponer)];
  const desconocidas: Aviso[] = hoja.desconocidas
    .filter((forma) => !enCabecera(forma))
    .map((forma) => ({ motivo: "forma no reconocida", posicion: celdaDe(forma.desde) }));
  return {
    fichas: todas.map((u) => u.propuesta),
    dudas: [...sinFicha, ...todas.flatMap((u) => u.dudas)],
    avisos: [...todas.flatMap((u) => u.avisos), ...desconocidas],
    filasUnidas: unidas.length,
    fichasIgnoradas: sueltas.filter(enCabecera).map((f) => celdaDe(f.desde)),
  };
}
