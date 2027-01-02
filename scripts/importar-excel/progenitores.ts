import { separarApellidos } from "./apellidos";
import type { FichaPropuesta } from "./fichas";
import { leerValor, separarVida, type Valor } from "./fechas";
import type { Celda, Hoja } from "./hoja";
import {
  COLUMNAS_HASTA_LA_LLAVE,
  COLUMNAS_HASTA_LOS_HIJOS,
  DESPLAZAMIENTO_DE_COLUMNA_SIGUIENTE,
  FILAS_DE_UNA_LLAVE_MUY_LARGA,
  FILAS_DEL_CENTRO_A_LA_LLAVE,
  FILAS_FUERA_DE_LA_LLAVE,
} from "./margenes";
import type { Parejas } from "./parejas";
import { celdaDe } from "./posiciones";
import type { clasificarCeldas } from "./textos";
import type { Duda, Referencia } from "./tipos";

type Llave = Hoja["llaves"][number];
/** De donde puede salir una llave: dos pergaminos unidos, o una ficha sola. */
type Union = Parejas["uniones"][number];
type Linea = Hoja["lineas"][number];

const entre = (a: number, desde: number, hasta: number) => a >= desde && a <= hasta;
const centro = (desde: number, hasta: number) => (desde + hasta) / 2;

/** Una llave, ya con la columna en la que de verdad está. */
type Brazo = { readonly celda: string; readonly columna: number; readonly desde: number; readonly hasta: number };

const brazo = ({ desde, hasta }: Llave): Brazo => ({
  celda: celdaDe(desde),
  columna: desde.columna + (desde.dx > DESPLAZAMIENTO_DE_COLUMNA_SIGUIENTE ? 1 : 0),
  desde: desde.fila,
  hasta: hasta.fila,
});

// ---- De quién sale ----

const aSuLado = (llave: Brazo, { columna }: Union) =>
  llave.columna > columna && llave.columna - columna <= COLUMNAS_HASTA_LA_LLAVE;

const centrada = (llave: Brazo, { desde, hasta }: Union) =>
  Math.abs(centro(desde, hasta) - centro(llave.desde, llave.hasta)) <= FILAS_DEL_CENTRO_A_LA_LLAVE;

/** De dónde puede salir, y el reparo si ninguno está donde debe. */
type Salida = { readonly opciones: readonly (readonly Referencia[])[]; readonly reparos: readonly string[] };

/** Las más cercanas en columnas; una unión de dos recuadros vacíos solo cuenta si no hay otra cosa. */
function elegir(posibles: readonly Union[]): Salida["opciones"] {
  const columna = Math.max(...posibles.map((o) => o.columna));
  const cercanas = posibles.filter((o) => o.columna === columna).map((o) => o.refs);
  const conNombres = cercanas.filter((refs) => refs.length > 0);
  return conNombres.length > 0 ? conNombres : [[]];
}

function salidaDe(llave: Brazo, uniones: readonly Union[], solas: readonly Union[]): Salida {
  const enSuSitio = (o: Union) => aSuLado(llave, o) && centrada(llave, o);
  for (const lista of [uniones, solas]) {
    const posibles = lista.filter(enSuSitio);
    if (posibles.length === 0) continue;
    const opciones = elegir(posibles);
    return { opciones, reparos: opciones.length > 1 ? ["La llave puede salir de varios sitios."] : [] };
  }
  const punta = centro(llave.desde, llave.hasta);
  const enSuLinea = uniones.filter(
    (o) => o.refs.length > 0 && aSuLado(llave, o) && entre(punta, o.lineaDesde, o.lineaHasta),
  );
  const muyLarga = llave.hasta - llave.desde >= FILAS_DE_UNA_LLAVE_MUY_LARGA;
  if (muyLarga && enSuLinea.length === 1) return { opciones: elegir(enSuLinea), reparos: [] };
  const lejanas = uniones.filter((o) => aSuLado(llave, o) && entre(punta, o.desde, o.hasta) && o.refs.length > 0);
  if (lejanas.length > 0) return { opciones: elegir(lejanas), reparos: ["La llave queda lejos del centro de la pareja."] };
  return { opciones: [], reparos: ["La llave no sale de ninguna pareja ni persona."] };
}

/** Quienes no están en ninguna unión: pueden ser por sí solos el origen de una llave. */
function sueltas(hoja: Hoja, uniones: readonly Union[], porPosicion: ReadonlyMap<string, FichaPropuesta>): Union[] {
  const unidas = new Set(uniones.flatMap((u) => u.refs));
  return hoja.fichas.flatMap(({ desde, hasta }) => {
    const ficha = porPosicion.get(celdaDe(desde));
    return ficha && !unidas.has(ficha.ref)
      ? [
          {
            refs: [ficha.ref],
            columna: desde.columna + 1,
            desde: desde.fila,
            hasta: hasta.fila,
            lineaDesde: desde.fila,
            lineaHasta: hasta.fila,
          },
        ]
      : [];
  });
}

// ---- Quién cuelga de cada llave ----

/** Algo que puede ser hijo: una ficha o una persona escrita en una celda. */
type Colgante = {
  readonly ref: Referencia;
  readonly posicion: string;
  readonly columna: number;
  readonly desde: number;
  readonly hasta: number;
  readonly papel: string;
  /** Escrita en celdas y no dibujada: solo es persona si está en una llave o al final de una flecha. */
  readonly escrita?: true;
};

function alAlcance(llave: Brazo, { columna, desde, hasta, escrita }: Colgante): boolean {
  const columnas = columna - llave.columna;
  const fila = centro(desde, hasta);
  // A la distancia máxima, una ficha solo cuenta si cabe entera: si no, suele ser de la generación anterior
  const cabe = columnas < COLUMNAS_HASTA_LOS_HIJOS || escrita || (desde >= llave.desde && hasta <= llave.hasta);
  return (
    columnas >= 0 &&
    columnas <= COLUMNAS_HASTA_LOS_HIJOS &&
    entre(fila, llave.desde - FILAS_FUERA_DE_LA_LLAVE, llave.hasta + FILAS_FUERA_DE_LA_LLAVE) &&
    cabe
  );
}

const estaDentro = (llave: Brazo, { desde, hasta }: Colgante) => entre(centro(desde, hasta), llave.desde, llave.hasta);

/** Las llaves de las que puede colgar: de las que lo alcanzan, las más cercanas en columnas. */
function llavesDe(colgante: Colgante, llaves: readonly Brazo[]): Brazo[] {
  const posibles = llaves.filter((llave) => alAlcance(llave, colgante));
  const columna = Math.max(...posibles.map((l) => l.columna));
  return posibles.filter((l) => l.columna === columna);
}

const CONYUGE = "Cónyuge/pareja";

/**
 * En una llave solo están los hijos: sus parejas, dibujadas a su lado, no lo son. Un cónyuge cuya pareja no
 * está en la llave sí puede serlo: así se dibuja la familia de quien entra en el árbol al casarse.
 */
function sinParejas(llave: Brazo, colgantes: readonly Colgante[], uniones: readonly Union[]) {
  const pareja = (uno: Colgante, otro: Colgante) =>
    uno !== otro && uniones.some((u) => u.refs.includes(uno.ref) && u.refs.includes(otro.ref));
  const unidos = new Set(uniones.filter((u) => u.refs.length > 1).flatMap((u) => u.refs));
  const vinoConSuPareja = (c: Colgante) =>
    c.papel === CONYUGE &&
    unidos.has(c.ref) &&
    (!estaDentro(llave, c) || colgantes.some((otro) => pareja(c, otro)));
  const hijos = colgantes.filter((c) => !vinoConSuPareja(c));
  // Quien solo cae «cerca» y es la pareja de uno que está dentro, no cuenta
  const dentro = hijos.filter((c) => estaDentro(llave, c));
  return hijos.filter((c) => estaDentro(llave, c) || !dentro.some((d) => pareja(c, d)));
}

function reparosDelHijo(hijo: Colgante, hermanos: readonly Colgante[], uniones: readonly Union[]): string[] {
  const unidoAOtro = hermanos.some(
    (h) => h !== hijo && uniones.some((u) => u.refs.includes(h.ref) && u.refs.includes(hijo.ref)),
  );
  return [
    ...(hijo.papel === CONYUGE && !uniones.some((u) => u.refs.length > 1 && u.refs.includes(hijo.ref)) ? ["Según el listado es cónyuge, pero no está unido a nadie."] : []),
    ...(unidoAOtro ? ["Está unido a otra persona de la misma llave: no se sabe cuál de los dos es hijo."] : []),
  ];
}

// ---- Las personas escritas en celdas ----

type Escrita = Celda & { readonly valor: string };
/** Un nombre escrito en una celda o en varias seguidas, y la fecha que lleve debajo. */
type Bloque = { readonly celdas: readonly Escrita[]; readonly fecha: Celda | undefined };

// Con cifras no se sabe qué parte es el nombre
const esNombre = (celda: Celda): celda is Escrita =>
  typeof celda.valor === "string" && /\p{L}{2}/u.test(celda.valor) && !/\d/.test(celda.valor);

const debajoDe = ({ columna, fila }: Celda) => `${columna}:${fila + 1}`;
const sitio = ({ columna, fila }: Celda) => `${columna}:${fila}`;

/**
 * Celdas seguidas hacia abajo: una persona cada una, salvo que sean una ficha escrita en celdas, que se
 * reconoce por la línea de la fecha debajo y porque no todas traen un nombre completo.
 */
function bloques(nombres: readonly Escrita[], fechas: ReadonlyMap<string, Celda>): Bloque[] {
  const porSitio = new Map(nombres.map((c) => [sitio(c), c]));
  const continuan = new Set(nombres.map(debajoDe));
  return nombres
    .filter((c) => !continuan.has(sitio(c)))
    .flatMap((primera) => {
      const seguidas = [primera];
      for (let c = porSitio.get(debajoDe(primera)); c; c = porSitio.get(debajoDe(c))) seguidas.push(c);
      const fecha = fechas.get(debajoDe(seguidas[seguidas.length - 1] ?? primera));
      const esFicha = fecha !== undefined && !seguidas.every((c) => c.valor.trim().includes(" "));
      if (esFicha) return [{ celdas: seguidas, fecha }];
      return seguidas.map((c, i) => ({ celdas: [c], fecha: i === seguidas.length - 1 ? fecha : undefined }));
    });
}

function vidaDe(valor: Valor | undefined) {
  if (typeof valor === "string") return separarVida(valor);
  return { nacimiento: leerValor(valor ?? ""), defuncion: leerValor("") };
}

const recortar = (texto: string) => texto.replace(/\s+/g, " ").trim();

function describir(apellidos: string, fechas: readonly (string | null)[]): string {
  if (!apellidos && fechas.length === 0) return "sin apellidos ni fechas";
  const deApellidos = apellidos ? `apellidos «${apellidos}»` : "sin apellidos";
  return `${deApellidos}, ${fechas.length > 0 ? fechas.join(", ") : "sin fechas"}`;
}

function personaDe({ celdas, fecha }: Bloque) {
  const [primera, ...resto] = celdas.map((c) => recortar(c.valor));
  const posicion = celdaDe(celdas[0] ?? { columna: 0, fila: 0 });
  const ref: Referencia = `C:${posicion}`;
  const vida = vidaDe(fecha?.valor);
  const persona: FichaPropuesta = {
    ref,
    posicion,
    nombre: primera ?? "",
    apellidos: resto.join(" "),
    nacimiento: vida.nacimiento.fecha,
    defuncion: vida.defuncion.fecha,
  };
  const colgante: Colgante = {
    ref,
    posicion,
    columna: celdas[0]?.columna ?? 0,
    desde: celdas[0]?.fila ?? 0,
    hasta: celdas[celdas.length - 1]?.fila ?? 0,
    papel: "",
    escrita: true,
  };
  const usadas = [...celdas, ...(fecha ? [fecha] : [])].map(celdaDe);
  return { persona, vida, celdas: celdas.length, colgante, usadas };
}

type EscritaLeida = ReturnType<typeof personaDe>;

export const SIN_SEPARAR =
  " No se separan nombre y apellidos porque no coinciden con los de sus progenitores ni hermanos: queda todo en el nombre.";

/** Los apellidos de sus progenitores y hermanos, solo si está claro de qué familia es. */
function conocidosDe(ref: Referencia, familias: readonly Familia[], porRef: ReadonlyMap<string, FichaPropuesta>) {
  const suyas = familias.filter((f) => f.hijos.some((h) => h.ref === ref));
  const [familia] = suyas;
  const clara = suyas.length === 1 && familia?.hijos.every((h) => h.ref !== ref || h.reparos.length === 0);
  if (!familia || !clara) return { progenitores: [], hermanos: [] };
  const apellidosDe = (r: Referencia) => porRef.get(r)?.apellidos ?? "";
  // De los hermanos solo valen los del listado: los de otra celda serían también deducidos
  const hermanos = familia.hijos.filter((h) => h.ref.startsWith("F")).map((h) => apellidosDe(h.ref));
  const progenitores = familia.progenitores.flatMap((r) => porRef.get(r) ?? []);
  return { progenitores, hermanos };
}

/** Separa los apellidos de un nombre escrito en una sola celda, o dice por qué se queda entero. */
function conApellidos(
  { persona, celdas }: EscritaLeida,
  familias: readonly Familia[],
  porRef: ReadonlyMap<string, FichaPropuesta>,
) {
  if (celdas > 1 || !persona.nombre.includes(" ")) return { persona, nota: "" };
  const separado = separarApellidos(persona.nombre, conocidosDe(persona.ref, familias, porRef));
  return separado ? { persona: { ...persona, ...separado }, nota: "" } : { persona, nota: SIN_SEPARAR };
}

function dudasDePersona({ vida, celdas }: EscritaLeida, persona: FichaPropuesta, nota: string): Duda[] {
  const { ref, posicion } = persona;
  const fechas = [
    persona.nacimiento && `nacimiento ${persona.nacimiento}`,
    persona.defuncion && `defunción ${persona.defuncion}`,
  ].filter(Boolean);
  const varias = celdas > 1 ? " Se juntan celdas seguidas: si son varias personas, hay que decirlo." : "";
  return [
    {
      clave: `persona:${ref}`,
      motivo: "persona en texto",
      posicion,
      detalle: `¿Se carga como persona lo que hay escrito en la celda? Se propone nombre «${persona.nombre}», ${describir(persona.apellidos, fechas)}.${varias}${nota}`,
    },
    ...(["nacimiento", "defuncion"] as const).flatMap((campo): Duda[] => {
      const { dudosa } = vida[campo];
      const detalle = `No se entiende la fecha de ${campo === "nacimiento" ? "nacimiento" : "defunción"}: la celda pone «${dudosa}». Se propone dejarla sin fecha.`;
      return dudosa ? [{ clave: `fecha:${ref}:${campo}`, motivo: "fecha", posicion, detalle }] : [];
    }),
  ];
}

/** Las celdas que pueden ser personas: las del árbol que no son de una pareja. */
function posiblesPersonas(textos: ReturnType<typeof clasificarCeldas>, hoja: Hoja, parejas: Parejas) {
  const deParejas = new Set(parejas.celdasDeParejas);
  const nombres = textos.sueltas.filter((c) => esNombre(c) && !deParejas.has(celdaDe(c))) as Escrita[];
  const posiciones = new Set(textos.fechas);
  const fechas = new Map(
    hoja.celdas.filter((c) => posiciones.has(celdaDe(c)) && !deParejas.has(celdaDe(c))).map((c) => [sitio(c), c]),
  );
  return bloques(nombres, fechas).map(personaDe);
}

// ---- Las flechas sin llave ----

const empiezaEnUnaLlave = ({ inicio }: Linea, llaves: readonly Brazo[]) =>
  llaves.some((llave) => Math.abs(inicio.columna - llave.columna) <= 1 && entre(inicio.fila, llave.desde, llave.hasta));

const saleDeLaFlecha = ({ inicio }: Linea, origen: Union) =>
  entre(inicio.columna, origen.columna, origen.columna + 1) && entre(inicio.fila, origen.desde, origen.hasta);

const llegaA = ({ fin }: Linea, { columna, desde, hasta }: Colgante) =>
  entre(fin.columna, columna - 1, columna) && entre(fin.fila, desde, hasta);

// ---- La deducción completa ----

type Conexion = Salida & {
  readonly celda: string;
  readonly que: string;
  readonly hijos: readonly { readonly colgante: Colgante; readonly reparos: readonly string[] }[];
};

const enumerar = (nombres: readonly string[]) => nombres.join(" y ");

type Hijo = { readonly ref: Referencia; readonly posicion: string; readonly reparos: readonly string[] };
export type Familia = {
  readonly posicion: string;
  readonly progenitores: readonly Referencia[];
  readonly alternativas: readonly (readonly Referencia[])[];
  /** En qué se basa, en lenguaje llano (RF-7). */
  readonly base: string;
  readonly hijos: readonly Hijo[];
};

type Nombrar = (refs: readonly Referencia[]) => string;

function familiaDe({ celda, que, opciones, hijos }: Conexion, nombrar: Nombrar): Familia {
  const [progenitores = []] = opciones;
  const deQuien = () => {
    if (opciones.length === 0) return `${que} no sale de ninguna pareja ni persona.`;
    if (progenitores.length === 0) return `${que} sale de recuadros vacíos.`;
    return progenitores.length > 1
      ? `${que} sale de la pareja formada por ${nombrar(progenitores)}.`
      : `${que} sale solo de ${nombrar(progenitores)}, sin pareja.`;
  };
  return {
    posicion: celda,
    progenitores,
    alternativas: opciones.length > 1 ? opciones : [],
    base: deQuien(),
    hijos: hijos.map(({ colgante: { ref, posicion }, reparos }) => ({ ref, posicion, reparos })),
  };
}

const sinRepetir = <T>(lista: readonly T[]) => [...new Set(lista)];

/** De quién puede ser hijo según las familias en las que está; la primera opción es la que se propone. */
function opcionesDe(ref: Referencia, familias: readonly Familia[]): (readonly Referencia[])[] {
  const opciones = familias
    .filter((familia) => familia.hijos.some((h) => h.ref === ref))
    .flatMap((familia) => (familia.alternativas.length > 0 ? familia.alternativas : [familia.progenitores]))
    .filter((refs) => refs.length > 0);
  return [...new Map(opciones.map((refs) => [refs.join("+"), refs])).values()];
}

/** Los progenitores que se proponen para cada hijo: nunca se suman los de dos familias. */
export function progenitoresPropuestos(familias: readonly Familia[]) {
  const hijos = sinRepetir(familias.flatMap((familia) => familia.hijos.map((h) => h.ref)));
  return hijos.flatMap((hijo) => (opcionesDe(hijo, familias)[0] ?? []).map((progenitor) => ({ hijo, progenitor })));
}

/** Una duda por hijo, con todo lo que se ve de él en las llaves en las que está. */
function dudaDeHijo(ref: Referencia, familias: readonly Familia[], nombrar: Nombrar): Duda[] {
  const suyas = familias.flatMap((familia) =>
    familia.hijos.filter((h) => h.ref === ref).map((hijo) => ({ familia, hijo })),
  );
  const reparos = sinRepetir(suyas.flatMap(({ hijo }) => hijo.reparos));
  const [primera] = suyas;
  if (!primera || reparos.length === 0) return [];
  const opciones = opcionesDe(ref, familias).map((refs) => `de ${nombrar(refs)}`);
  const [propuesta] = opciones;
  const posibles = opciones.length > 1 ? ` Puede ser: ${opciones.join("; o ")}.` : "";
  const propone = propuesta ? `Se propone ${propuesta}.` : "Se propone dejarlo sin progenitores.";
  const detalle = `¿De quién es hijo o hija ${nombrar([ref])}? ${reparos.join(" ")}${posibles} ${propone}`;
  return [{ clave: `progenitores:${ref}`, motivo: "progenitores", posicion: primera.hijo.posicion, detalle }];
}

/** Quién es hijo de quién, por las llaves y las flechas del dibujo (plan 2.2, puntos 2 y 3). */
export function deducirProgenitores(
  hoja: Hoja,
  fichas: readonly FichaPropuesta[],
  parejas: Parejas,
  textos: ReturnType<typeof clasificarCeldas>,
) {
  const escritas = posiblesPersonas(textos, hoja, parejas);
  const porRef = new Map([...fichas, ...escritas.map((e) => e.persona)].map((f) => [f.ref, f]));
  const porPosicion = new Map(fichas.map((f) => [f.posicion, f]));
  const papeles = new Map(hoja.listado.map((f) => [`F${f.fila}`, f.papel]));
  const nombrar: Nombrar = (refs) => enumerar(refs.map((ref) => porRef.get(ref)?.nombre ?? ""));
  const solas = sueltas(hoja, parejas.uniones, porPosicion);
  const llaves = hoja.llaves.filter((l) => hoja.separador === null || l.desde.fila >= hoja.separador).map(brazo);

  const dibujadas: Colgante[] = hoja.fichas.flatMap(({ desde, hasta }) => {
    const ficha = porPosicion.get(celdaDe(desde));
    if (!ficha) return [];
    const { ref, posicion } = ficha;
    return [{ ref, posicion, columna: desde.columna, desde: desde.fila, hasta: hasta.fila, papel: papeles.get(ref) ?? "" }];
  });
  const colgantes = [...dibujadas, ...escritas.map((e) => e.colgante)];
  const reparto = colgantes.map((colgante) => ({ colgante, suyas: llavesDe(colgante, llaves) }));

  const porLlave = llaves.map((llave): Conexion => {
    const alcanzados = reparto.filter((r) => r.suyas.includes(llave)).map((r) => r.colgante);
    const hijos = sinParejas(llave, alcanzados, parejas.uniones);
    return {
      celda: llave.celda,
      que: "La llave",
      ...salidaDe(llave, parejas.uniones, solas),
      hijos: hijos.map((colgante) => {
        const repetido = reparto.some((r) => r.colgante === colgante && r.suyas.length > 1);
        return {
          colgante,
          reparos: [
            ...(repetido ? ["Está dentro de dos llaves."] : []),
            ...reparosDelHijo(colgante, hijos, parejas.uniones),
          ],
        };
      }),
    };
  });

  const porFlecha = hoja.lineas
    .filter((l) => l.puntaFin && !l.puntaInicio && !empiezaEnUnaLlave(l, llaves))
    .flatMap((flecha): Conexion[] => {
      const origen = [...parejas.uniones, ...solas].find((o) => saleDeLaFlecha(flecha, o));
      const hijos = colgantes.filter((c) => llegaA(flecha, c)).map((colgante) => ({ colgante, reparos: [] }));
      if (!origen || hijos.length === 0) return [];
      return [{ celda: celdaDe(flecha.inicio), que: "La flecha", opciones: [origen.refs], reparos: [], hijos }];
    });

  const familias: Familia[] = [...porLlave, ...porFlecha]
    .filter((c) => c.hijos.length > 0)
    .map((conexion) => {
      const familia = familiaDe(conexion, nombrar);
      const hijos = familia.hijos.map((h) => ({ ...h, reparos: [...conexion.reparos, ...h.reparos] }));
      return { ...familia, hijos };
    });
  const colocados = new Set(familias.flatMap((f) => f.hijos.map((h) => h.ref)));
  const personas = escritas
    .filter((e) => colocados.has(e.persona.ref))
    .map((e) => ({ ...e, ...conApellidos(e, familias, porRef) }));
  const dudas = [
    ...personas.flatMap((p) => dudasDePersona(p, p.persona, p.nota)),
    ...[...colocados].flatMap((ref) => dudaDeHijo(ref, familias, nombrar)),
  ];
  return {
    familias,
    dudas,
    personas: personas.map((p) => p.persona),
    celdasUsadas: personas.flatMap((p) => p.usadas), llavesSinHijos: porLlave.filter((c) => c.hijos.length === 0).map((c) => c.celda) };
}

export type Progenitores = ReturnType<typeof deducirProgenitores>;
