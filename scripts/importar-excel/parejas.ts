import type { FechaParcial } from "@/features/arbol/domain/fecha-parcial";
import { leerFechaDeAnotacion, leerValor } from "./fechas";
import type { FichaPropuesta } from "./fichas";
import type { Caja, Celda, Hoja } from "./hoja";
import { COLUMNAS_ENTRE_APILADAS, COLUMNAS_HASTA_LA_ANOTACION, FILAS_HASTA_LA_FICHA, SOLAPE_DE_LINEA } from "./margenes";
import { celdaDe, dondeMirar } from "./posiciones";
import { tipoDeAnotacion, type TipoDeAnotacion } from "./textos";
import type { Aviso, Duda } from "./tipos";

type TipoDePareja = Exclude<TipoDeAnotacion, "por poderes">;
type Linea = Hoja["lineas"][number];
/** Un pergamino del árbol; sin `ficha`, es un recuadro vacío. */
type Pergamino = Caja & { readonly ficha?: FichaPropuesta };
type Tramo = { readonly columna: number; readonly desde: number; readonly hasta: number; readonly color: string | null };
/** Dos pergaminos apilados y los tramos de línea que hay entre ellos. */
type Union = { readonly arriba: Pergamino; readonly abajo: Pergamino; readonly tramos: readonly Tramo[] };
type Fichas = readonly [FichaPropuesta, FichaPropuesta];
type Anotacion = { readonly celda: Celda; readonly tipo: TipoDeAnotacion };
type Principal = Anotacion & { readonly tipo: TipoDePareja };

export type Pareja = {
  readonly clave: string;
  readonly posicion: string;
  readonly otraPosicion: string;
  readonly tipo: TipoDePareja;
  readonly inicio: FechaParcial | null;
  readonly fin: FechaParcial | null;
  /** En qué se basa, en lenguaje llano (RF-7). */
  readonly base: string;
  /** Por qué no es clara; vacío si lo es. */
  readonly reparos: readonly string[];
};

/** La línea de una ficha a un recuadro vacío: no es pareja ni duda, pero se dice. */
export type UnionIgnorada = { readonly posicion: string; readonly recuadro: string; readonly anotaciones: readonly string[] };

const nombreDe = ({ nombre, apellidos }: FichaPropuesta) => `${nombre} ${apellidos}`.trim();
const textoDe = ({ valor }: Celda) => String(typeof valor === "string" ? valor : valor.numero).trim();
const citar = (celda: Celda) =>
  `«${textoDe(celda)}» (${dondeMirar(celdaDe(celda)).replace("Fila", "fila")})`;

const entre = (a: number, desde: number, hasta: number) => a >= desde && a <= hasta;

// ---- Quién está unido con quién ----

/** Las líneas verticales con dos puntas; las de una sola son las flechas hacia los hijos. */
function tramosDePareja(lineas: readonly Linea[]): Tramo[] {
  return lineas
    .filter((l) => l.puntaInicio && l.puntaFin && Math.abs(l.inicio.columna - l.fin.columna) <= 1)
    .map(({ inicio, fin, color }) => ({
      columna: inicio.columna,
      desde: Math.min(inicio.fila, fin.fila),
      hasta: Math.max(inicio.fila, fin.fila),
      color,
    }))
    .filter((t) => t.hasta > t.desde);
}

const apilados = (arriba: Caja, abajo: Caja) =>
  abajo.desde.fila > arriba.desde.fila &&
  Math.abs(abajo.desde.columna - arriba.desde.columna) <= COLUMNAS_ENTRE_APILADAS;

/** Cada pergamino con el siguiente de su columna, si hay alguna línea entre los dos. */
function uniones(pergaminos: readonly Pergamino[], tramos: readonly Tramo[]): Union[] {
  const deArribaAbajo = [...pergaminos].sort((a, b) => a.desde.fila - b.desde.fila);
  return deArribaAbajo.flatMap((arriba) => {
    const abajo = deArribaAbajo.find((otro) => apilados(arriba, otro));
    if (!abajo) return [];
    const entre = tramos.filter(
      (t) =>
        t.columna >= arriba.desde.columna &&
        t.columna <= arriba.hasta.columna &&
        t.desde >= arriba.hasta.fila - SOLAPE_DE_LINEA &&
        t.hasta <= abajo.desde.fila + SOLAPE_DE_LINEA,
    );
    return entre.length > 0 ? [{ arriba, abajo, tramos: entre }] : [];
  });
}

const fichasDe = ({ arriba, abajo }: Union): Fichas | null =>
  arriba.ficha && abajo.ficha ? [arriba.ficha, abajo.ficha] : null;

// ---- De quién es cada celda ----

/** Columnas de la celda a la línea de esa unión, o `null` si no está en su hueco. */
function distancia({ arriba, abajo, tramos }: Union, { columna, fila }: Celda): number | null {
  const enElHueco = fila >= arriba.hasta.fila - SOLAPE_DE_LINEA && fila <= abajo.desde.fila + SOLAPE_DE_LINEA;
  const menor = Math.min(...tramos.map((t) => Math.abs(t.columna - columna)));
  return enElHueco && menor <= COLUMNAS_HASTA_LA_ANOTACION ? menor : null;
}

/** Las uniones de las que puede ser la celda: las más cercanas, y antes las de dos personas. */
function duenas(celda: Celda, todas: readonly Union[]): Union[] {
  const cercanas = todas.flatMap((union) => {
    const d = distancia(union, celda);
    return d === null ? [] : [{ union, d }];
  });
  const menor = Math.min(...cercanas.map((c) => c.d));
  const empatadas = cercanas.filter((c) => c.d === menor).map((c) => c.union);
  const conNombres = empatadas.filter(fichasDe);
  return conNombres.length > 0 ? conNombres : empatadas;
}

const anotacionDe = (celda: Celda): Anotacion[] => {
  const tipo = tipoDeAnotacion(celda.valor);
  return tipo ? [{ celda, tipo }] : [];
};

/** Donde se interrumpe la línea para escribir; si va de un solo tramo, a todo lo largo. */
function enUnHueco({ tramos }: Union, { fila }: Celda): boolean {
  const enOrden = [...tramos].sort((a, b) => a.desde - b.desde);
  const huecos = enOrden.slice(1).map((tramo, i) => [enOrden[i]?.hasta ?? tramo.desde, tramo.desde] as const);
  const zonas = huecos.length > 0 ? huecos : enOrden.map((t) => [t.desde, t.hasta] as const);
  return zonas.some(([desde, hasta]) => entre(fila, desde - SOLAPE_DE_LINEA, hasta + SOLAPE_DE_LINEA));
}

// ---- Qué dice la anotación ----

/** La celda de la fecha: la de debajo de la anotación (y de su «por poderes», si lo lleva). */
function celdaDeFecha(anotacion: Anotacion, celdas: readonly Celda[]): Celda | undefined {
  const debajo = (de: Celda) => celdas.find((c) => c.columna === de.columna && c.fila === de.fila + 1);
  let celda = debajo(anotacion.celda);
  while (celda && tipoDeAnotacion(celda.valor) === "por poderes") celda = debajo(celda);
  return celda && !tipoDeAnotacion(celda.valor) ? celda : undefined;
}

type Dicho = {
  readonly tipo: TipoDePareja;
  readonly principales: readonly Principal[];
  readonly reparos: readonly string[];
};

/** El tipo de pareja según la tabla de RF-8 y los casos dudosos de RF-39. */
function interpretar(anotaciones: readonly Anotacion[]): Dicho {
  const principales = anotaciones.filter((a): a is Principal => a.tipo !== "por poderes");
  const tipos = principales.map((a) => a.tipo);
  const [primero = "pareja"] = tipos;
  if (tipos.length === 0) {
    const reparos = anotaciones.length > 0 ? ["Pone «por poderes» sin la anotación de casados."] : [];
    return { tipo: primero, principales, reparos };
  }
  if (tipos.length === 1) return { tipo: primero, principales, reparos: [] };
  if (tipos.length === 2 && tipos.includes("casados") && tipos.includes("separados")) {
    return { tipo: "separados", principales, reparos: ["Hay una anotación de casados y otra de separados."] };
  }
  return { tipo: primero, principales, reparos: ["La anotación está repetida o se contradice."] };
}

/** Cada fecha en su sitio: la de separados es el fin; las demás, el inicio. */
function leerFechas(principales: readonly Principal[], celdas: readonly Celda[]) {
  const leidas = principales.flatMap((anotacion) => {
    const celda = celdaDeFecha(anotacion, celdas);
    return celda ? [{ esFin: anotacion.tipo === "separados", celda, lectura: leerFechaDeAnotacion(celda.valor) }] : [];
  });
  const fecha = (esFin: boolean) => leidas.find((l) => l.esFin === esFin)?.lectura.fecha ?? null;
  return {
    inicio: fecha(false),
    fin: fecha(true),
    usadas: new Set(leidas.map((l) => l.celda)),
    ilegibles: leidas.filter((l) => l.lectura.dudosa),
  };
}

const esFecha = (celda: Celda) => {
  const { fecha, dudosa } = leerValor(celda.valor);
  // Un texto que no es fecha sale como «dudoso»: solo cuenta si lleva cifras
  return Boolean(fecha) || (/^[-.\s\d/]+$/.test(dudosa ?? "") && /\d/.test(dudosa ?? ""));
};

/** Lo que hay entre las dos y no es una anotación conocida ni su fecha. */
function reparosDeLoSuelto(celdas: readonly Celda[], usadas: ReadonlySet<Celda>): string[] {
  return celdas
    .filter((c) => !tipoDeAnotacion(c.valor) && !usadas.has(c))
    .flatMap((c) => {
      if (esFecha(c)) return [`Entre las dos hay una fecha sin anotación: «${textoDe(c)}».`];
      if (!/\p{L}/u.test(textoDe(c))) return [];
      return [`Entre las dos pone «${textoDe(c)}», que no es una anotación conocida.`];
    });
}

function dondeEstanLasFechas(celdas: ReadonlySet<Celda>): string {
  const sitios = [...celdas].map((c) => `la ${dondeMirar(celdaDe(c)).replace("Fila", "fila")}`);
  if (sitios.length === 0) return "";
  return sitios.length === 1 ? ` La fecha está en ${sitios[0]}.` : ` Las fechas están en ${sitios.join(" y en ")}.`;
}

const NOMBRE_DEL_COLOR: Readonly<Record<string, string>> = { FF0000: "roja", "000000": "negra" };

function enQueSeBasa({ tramos }: Union, anotaciones: readonly Anotacion[]): string {
  const colores = [...new Set(tramos.map((t) => NOMBRE_DEL_COLOR[t.color ?? ""] ?? "de otro color"))];
  const linea = `Las dos fichas están unidas por una línea ${colores.join(" y ")}`;
  if (anotaciones.length === 0) return `${linea}, sin anotación.`;
  return `${linea}; entre ellas pone ${anotaciones.map((a) => citar(a.celda)).join(" y ")}.`;
}

// ---- Las señales de una pareja clara (RF-9) ----

function llega({ arriba, abajo, tramos }: Union): boolean {
  const desde = Math.min(...tramos.map((t) => t.desde));
  const hasta = Math.max(...tramos.map((t) => t.hasta));
  return desde - arriba.hasta.fila <= FILAS_HASTA_LA_FICHA && abajo.desde.fila - hasta <= FILAS_HASTA_LA_FICHA;
}

/** Sin texto, manda el color: roja es matrimonio y negra, posible pareja (leyenda de la hoja). */
function reparosDelColor({ tramos }: Union): string[] {
  const colores = new Set(tramos.map((t) => t.color));
  if (colores.has("000000")) {
    return ["La línea es negra y no hay ningún texto: en la leyenda es «posible matrimonio o pareja»."];
  }
  return colores.has("FF0000") ? [] : ["La línea no es roja ni negra y no hay ningún texto."];
}

const DIRECTO = "Familiar directo";
const CONYUGE = "Cónyuge/pareja";
const PAPEL_DEL_COLOR = { granate: DIRECTO, negro: CONYUGE } as const;

/** Contrasta el papel del listado y el color del nombre de las dos fichas. */
function senales(hoja: Hoja) {
  const papeles = new Map(hoja.listado.map((f) => [`F${f.fila}`, f.papel]));
  const colores = new Map(hoja.fichas.map((f) => [celdaDe(f.desde), f.color]));
  return (fichas: Fichas): string[] => {
    const dos = fichas.map((ficha) => ({ ficha, papel: papeles.get(ficha.ref), color: colores.get(ficha.posicion) }));
    const complementarios = [DIRECTO, CONYUGE].every((papel) => dos.some((d) => d.papel === papel));
    const contradichos = dos.filter(({ papel, color }) => papel && color && PAPEL_DEL_COLOR[color] !== papel);
    return [
      ...(complementarios ? [] : ["Según el listado, no son un familiar directo y su cónyuge."]),
      ...contradichos.map(
        ({ ficha }) => `El color del nombre de ${nombreDe(ficha)} no coincide con su papel en el listado.`,
      ),
    ];
  };
}

type Candidata = { readonly fichas: Fichas; readonly pareja: Pareja };

function candidata(union: Union, fichas: Fichas, celdas: readonly Celda[], contraste: readonly string[]) {
  const anotaciones = celdas.flatMap(anotacionDe);
  const dicho = interpretar(anotaciones);
  const fechas = leerFechas(dicho.principales, celdas);
  const sueltas = celdas.filter((celda) => enUnHueco(union, celda));
  const sueltos = reparosDeLoSuelto(sueltas, fechas.usadas);
  const sinTexto = anotaciones.length === 0 && sueltos.length === 0;
  const [una, otra] = fichas;
  const pareja: Pareja = {
    clave: `pareja:${una.ref}+${otra.ref}`,
    posicion: una.posicion,
    otraPosicion: otra.posicion,
    tipo: dicho.tipo,
    inicio: fechas.inicio,
    fin: fechas.fin,
    base: `${enQueSeBasa(union, anotaciones)}${dondeEstanLasFechas(fechas.usadas)}`,
    reparos: [
      ...(llega(union) ? [] : ["La línea no llega hasta las dos fichas."]),
      ...dicho.reparos,
      ...fechas.ilegibles.map((i) => `No se entiende la fecha «${i.lectura.dudosa}».`),
      ...sueltos,
      ...(sinTexto ? reparosDelColor(union) : []),
      ...contraste,
    ],
  };
  return { fichas, pareja, fechas: [...fechas.usadas], enElHueco: sueltas };
}

function conOtrasCandidatas({ fichas, pareja }: Candidata, todas: readonly Candidata[]): Pareja {
  const repetidas = fichas.filter((ficha) => todas.filter((otra) => otra.fichas.includes(ficha)).length > 1);
  const reparos = repetidas.map((ficha) => `${nombreDe(ficha)} aparece también en otra pareja.`);
  return { ...pareja, reparos: [...pareja.reparos, ...reparos] };
}

const fechasPropuestas = ({ inicio, fin }: Pareja) =>
  [inicio && `inicio ${inicio}`, fin && `fin ${fin}`].filter(Boolean).join(" y ") || "sin fechas";

function dudaDePareja(pareja: Pareja, [una, otra]: Fichas): Duda {
  const detalle =
    `¿Son pareja ${nombreDe(una)} y ${nombreDe(otra)}? ${pareja.reparos.join(" ")} ` +
    `Se propone «${pareja.tipo}», ${fechasPropuestas(pareja)}.`;
  return { clave: pareja.clave, motivo: "pareja", posicion: pareja.posicion, detalle };
}

/** Una anotación que no es de una sola unión: no se sabe de quién es (RF-39). */
function dudaDeAnotacion(celda: Celda, posibles: readonly Union[]): Duda {
  const posicion = celdaDe(celda);
  const parejas = posibles.flatMap((u) => {
    const fichas = fichasDe(u);
    return fichas ? [fichas.map(nombreDe).join(" y ")] : [];
  });
  const porQue =
    parejas.length > 1 ? `puede ser de dos parejas: ${parejas.join(", o ")}.` : "no se sabe de qué pareja es.";
  const detalle = `La celda pone «${textoDe(celda)}» y ${porQue}`;
  return { clave: `anotacion:C:${posicion}`, motivo: "anotación sin pareja", posicion, detalle };
}

// ---- Los recuadros vacíos ----

function ignorada({ arriba, abajo }: Union, celdas: readonly Celda[]): UnionIgnorada[] {
  const ficha = arriba.ficha ?? abajo.ficha;
  if (!ficha) return [];
  const recuadro = celdaDe((arriba.ficha ? abajo : arriba).desde);
  const anotaciones = celdas.filter((c) => tipoDeAnotacion(c.valor)).map((c) => `«${textoDe(c)}»`);
  return [{ posicion: ficha.posicion, recuadro, anotaciones }];
}

/** La línea sigue más allá del recuadro por los dos lados. */
function atraviesa({ inicio, fin }: Linea, { desde, hasta }: Caja): boolean {
  const filas = [inicio.fila, fin.fila] as const;
  const columnas = [inicio.columna, fin.columna] as const;
  const enVertical =
    Math.abs(columnas[0] - columnas[1]) <= 1 &&
    entre(inicio.columna, desde.columna, hasta.columna) &&
    Math.min(...filas) < desde.fila &&
    Math.max(...filas) > hasta.fila;
  const enHorizontal =
    Math.abs(filas[0] - filas[1]) <= 1 &&
    entre(inicio.fila, desde.fila, hasta.fila) &&
    Math.min(...columnas) < desde.columna &&
    Math.max(...columnas) > hasta.columna;
  return enVertical || enHorizontal;
}

// ---- La deducción completa ----

/** Lo que hay por debajo de la cabecera: la leyenda no son personas ni parejas (RF-33). */
function delArbol(hoja: Hoja) {
  const debajo = (fila: number) => hoja.separador === null || fila >= hoja.separador;
  return {
    fichas: hoja.fichas.filter((f) => debajo(f.desde.fila)),
    recuadros: hoja.recuadros.filter((r) => debajo(r.desde.fila)),
    lineas: hoja.lineas.filter((l) => debajo(l.inicio.fila)),
    celdas: hoja.celdas.filter((c) => debajo(c.fila)),
  };
}

/** Las parejas que se ven en el dibujo (plan 2.2, punto 1). */
export function deducirParejas(hoja: Hoja, propuestas: readonly FichaPropuesta[]) {
  const arbol = delArbol(hoja);
  const porPosicion = new Map(propuestas.map((f) => [f.posicion, f]));
  const pergaminos: Pergamino[] = [...arbol.fichas, ...arbol.recuadros].map(({ desde, hasta }) => ({
    desde,
    hasta,
    ficha: porPosicion.get(celdaDe(desde)),
  }));
  const todas = uniones(pergaminos, tramosDePareja(arbol.lineas));
  const reparto = arbol.celdas.map((celda) => ({ celda, posibles: duenas(celda, todas) }));
  const celdasDe = (union: Union) =>
    reparto.filter((r) => r.posibles.length === 1 && r.posibles[0] === union).map((r) => r.celda);
  const sinAsignar = reparto.filter((r) => r.posibles.length !== 1 && tipoDeAnotacion(r.celda.valor));

  const contrastar = senales(hoja);
  const candidatas = todas.flatMap((union) => {
    const fichas = fichasDe(union);
    return fichas ? [candidata(union, fichas, celdasDe(union), contrastar(fichas))] : [];
  });
  const parejas = candidatas.map((c) => ({ fichas: c.fichas, pareja: conOtrasCandidatas(c, candidatas) }));
  const dudosas = parejas.filter((p) => p.pareja.reparos.length > 0);
  const avisos: Aviso[] = arbol.recuadros
    .filter((recuadro) => arbol.lineas.some((linea) => atraviesa(linea, recuadro)))
    .map((recuadro) => ({ motivo: "línea que pasa por un recuadro vacío", posicion: celdaDe(recuadro.desde) }));
  return {
    parejas: parejas.map((p) => p.pareja),
    /** Dónde está cada unión, para saber de cuál sale cada llave. Un recuadro vacío no aporta persona. */
    uniones: todas.map(({ arriba, abajo, tramos }) => ({
      refs: [arriba.ficha, abajo.ficha].flatMap((ficha) => (ficha ? [ficha.ref] : [])),
      columna: Math.min(...tramos.map((t) => t.columna)),
      desde: arriba.desde.fila,
      hasta: abajo.hasta.fila,
      lineaDesde: Math.min(...tramos.map((t) => t.desde)),
      lineaHasta: Math.max(...tramos.map((t) => t.hasta)),
    })),
    dudas: [
      ...dudosas.map((p) => dudaDePareja(p.pareja, p.fichas)),
      ...sinAsignar.map((r) => dudaDeAnotacion(r.celda, r.posibles)),
    ],
    avisos,
    ignoradas: todas.filter((u) => !fichasDe(u)).flatMap((u) => ignorada(u, celdasDe(u))),
    sinAsignar: sinAsignar.map((r) => celdaDe(r.celda)),
    /** Lo escrito entre las dos de una pareja: es de la pareja, no es una persona. */
    celdasDeParejas: candidatas.flatMap((c) => c.enElHueco.map(celdaDe)),
    /** Fechas ya leídas, o preguntadas, en su pareja: no se preguntan otra vez como celda. */
    fechasDeParejas: candidatas.flatMap((c) => c.fechas.map(celdaDe)),
  };
}

export type Parejas = ReturnType<typeof deducirParejas>;
