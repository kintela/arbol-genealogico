import { createHash, randomUUID } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fechaEnMadrid } from "@/features/arbol/domain/fecha-parcial";
import { aprobar, estaEntera, porQueNoSePuede, porQueNoVale, type Aprobacion } from "./aprobacion";
import { comprobarCarpeta, comprobarRutas, pareceSincronizada } from "./carpeta";
import { ARBOL, diferencias, rechazoEn, sqlDeCarga, sqlDeLectura, type Guardado } from "./carga";
import { destinoDeProduccion, lanzarDocker, LOCAL, type Destino, type LanzarDocker } from "./conexion";
import { anadirPendientes } from "./decisiones";
import { ErrorDeImportacion } from "./errores";
import { leerHoja } from "./hoja";
import {
  generarInforme,
  recuentoDeApellidos,
  recuentoDeBloqueos,
  recuentoDeContenido,
  recuentoDeParejas,
  recuentoDeProgenitores,
  recuentosPorMotivo,
} from "./informe";
import { leerXlsx } from "./leer-xlsx";
import { revisar, type Revision } from "./revision";

type Entorno = {
  readonly repositorio: string;
  readonly escribir: (linea: string) => void;
  /** Si hay alguien delante de la terminal: `aprobar` no lo puede lanzar un agente. */
  readonly interactivo: boolean;
  readonly preguntar: (pregunta: string) => string;
  /** Como `preguntar`, sin que se vea lo escrito. */
  readonly preguntarSecreto: (pregunta: string) => string;
  /** Solo lo cambian los tests. */
  readonly lanzarDocker?: LanzarDocker;
};

type Base = (sql: string) => string;

/** `psql` contra el destino elegido. */
const baseDe =
  ({ argumentos, env }: Destino, { lanzarDocker: lanzar = lanzarDocker }: Entorno): Base =>
  (sql) =>
    lanzar(argumentos, { input: sql, env });

const USO =
  'Uso: npm run excel -- <informe|aprobar> "<Excel>" "<carpeta privada>" | <cargar|comparar> "<carpeta privada>" [--produccion]';
const PRODUCCION = "--produccion";
const SOLO_EL_USUARIO = 0o600;
const CARPETA_DEL_USUARIO = 0o700;

// Se escribe aparte y se renombra: no se atraviesa un enlace que haya en su sitio ni se pierde lo que había
function guardar(ruta: string, contenido: string) {
  const provisional = `${ruta}.nuevo`;
  rmSync(provisional, { force: true });
  writeFileSync(provisional, contenido, { mode: SOLO_EL_USUARIO, flag: "wx" });
  renameSync(provisional, ruta);
}

const leerSiEsta = (ruta: string) => (existsSync(ruta) ? readFileSync(ruta, "utf8") : null);

const huellaDe = (contenido: string | Buffer) => createHash("sha256").update(contenido).digest("hex");
const huellaDelExcel = (ruta: string) => huellaDe(readFileSync(ruta));

type Rutas = { readonly excel: string; readonly carpeta: string };

/** Lee el Excel y las decisiones de la carpeta, y lo revisa todo. No escribe nada. */
function preparar(rutas: Rutas, { repositorio }: Entorno) {
  const { excel, carpeta } = comprobarRutas({ ...rutas, repositorio });
  const hoja = leerHoja(leerXlsx(excel));
  const huella = huellaDelExcel(excel);
  const enCarpeta = (nombre: string) => path.join(carpeta, nombre);
  const texto = leerSiEsta(enCarpeta("decisiones.txt"));
  const revision = revisar(hoja, { huella, texto, hoy: fechaEnMadrid(new Date()) });
  return { excel, hoja, huella, texto, revision, carpeta, enCarpeta };
}

/** Una aprobación caducada se aparta, para que no se pueda cargar (RF-18). */
function apartarSiYaNoVale(
  enCarpeta: (nombre: string) => string,
  revision: Revision,
  ahora: { excel: string; decisiones: string },
  { escribir }: Entorno,
) {
  const guardada = leerSiEsta(enCarpeta("aprobacion.json"));
  if (guardada === null) return;
  const motivo = porQueNoVale(JSON.parse(guardada) as Aprobacion, revision, ahora);
  if (!motivo) return;
  renameSync(enCarpeta("aprobacion.json"), enCarpeta("aprobacion-caducada.json"));
  escribir(`La aprobación guardada ya no vale y se ha apartado en aprobacion-caducada.json. ${motivo}`);
}

function informe(rutas: Rutas, entorno: Entorno) {
  const { escribir } = entorno;
  const { hoja, huella, texto, revision, carpeta, enCarpeta } = preparar(rutas, entorno);
  const { union, textos, parejas, progenitores, hallazgos, apellidos, pendientes, errores } = revision;
  mkdirSync(carpeta, { recursive: true, mode: CARPETA_DEL_USUARIO });
  const html = generarInforme(hoja, union, textos, parejas, progenitores, hallazgos, apellidos, revision);
  guardar(enCarpeta("informe.html"), html);
  const completado = anadirPendientes(texto, huella, pendientes);
  if (completado !== texto) guardar(enCarpeta("decisiones.txt"), completado);

  escribir("Informe generado: informe.html, en la carpeta privada.");
  escribir(
    `${hoja.fichas.length} fichas con texto (${union.fichasIgnoradas.length} de la leyenda), ` +
      `${hoja.recuadros.length} recuadros vacíos, ` +
      `${union.filasUnidas} de ${hoja.listado.length} filas del listado unidas a su ficha.`,
  );
  errores.forEach(({ numero, motivo }) => escribir(`decisiones.txt, línea ${numero}: ${motivo}`));
  if (errores.length > 0) escribir("No se ha aplicado ninguna decisión.");
  recuentosPorMotivo(pendientes).forEach(escribir);
  escribir(`${union.avisos.length + parejas.avisos.length} avisos.`);
  escribir(recuentoDeParejas(parejas));
  escribir(recuentoDeProgenitores(progenitores));
  escribir(recuentoDeApellidos(apellidos));
  escribir(recuentoDeBloqueos(hallazgos));
  escribir(recuentoDeContenido(revision));
  const quedan = pendientes.length > 0;
  escribir(
    quedan
      ? `Pendientes: ${pendientes.length}. Contéstalos en decisiones.txt, en la carpeta privada.`
      : "Pendientes: 0. Ejecuta «aprobar».",
  );
  apartarSiYaNoVale(enCarpeta, revision, { excel: huella, decisiones: huellaDe(completado) }, entorno);
  escribir(
    pareceSincronizada(carpeta)
      ? "Aviso: la carpeta parece sincronizada con la nube. Usa otra."
      : "Recuerda: la carpeta privada no debe estar sincronizada con la nube.",
  );
}

const diceQueSi = (respuesta: string) => ["si", "sí"].includes(respuesta.trim().toLocaleLowerCase("es"));

/** Las dos preguntas de RF-17 y RF-18: los vínculos claros en bloque y el contenido entero. */
function aprobacion(rutas: Rutas, entorno: Entorno) {
  if (!entorno.interactivo) throw new ErrorDeImportacion("«aprobar» solo se puede ejecutar a mano, en una terminal.");
  const { excel, huella, texto, revision, enCarpeta } = preparar(rutas, entorno);
  const impedimento = porQueNoSePuede(revision);
  if (impedimento) throw new ErrorDeImportacion(impedimento);
  entorno.escribir(recuentoDeContenido(revision));
  const preguntas = [
    `¿Aceptas en bloque los ${revision.claros.length} vínculos claros? (sí/no) `,
    "¿Apruebas cargar este contenido? (sí/no) ",
  ];
  if (!preguntas.every((pregunta) => diceQueSi(entorno.preguntar(pregunta)))) {
    throw new ErrorDeImportacion("No se ha aprobado nada.");
  }
  // Mientras se contestaba ha podido cambiar cualquiera de los dos
  if (huellaDelExcel(excel) !== huella || leerSiEsta(enCarpeta("decisiones.txt")) !== texto) {
    throw new ErrorDeImportacion("decisiones.txt o el Excel han cambiado mientras aprobabas: no se ha aprobado nada.");
  }
  const origen = { excel: huella, rutaDelExcel: excel, decisiones: huellaDe(texto ?? "") };
  guardar(enCarpeta("aprobacion.json"), JSON.stringify(aprobar(revision, origen, randomUUID), null, 2));
  entorno.escribir("Aprobado: aprobacion.json, en la carpeta privada.");
}

// Rechazos de la propia carga, antes de guardar nada: no hay detalle que mirar
const SIN_CARGAR = new Map([
  ["arbol_no_encontrado", `La cuenta indicada no tiene un árbol «${ARBOL}». No se ha cargado nada.`],
  ["varios_arboles", `La cuenta indicada tiene más de un árbol «${ARBOL}». No se ha cargado nada.`],
  ["arbol_con_personas", "El árbol ya tiene personas. No se ha cargado nada."],
  ["recuento_no_cuadra", "Lo guardado no cuadra con lo aprobado. No se ha cargado nada."],
]);

/** El texto de PostgreSQL puede llevar datos: va a la carpeta privada, no a la terminal (RF-28). */
function guardarElFallo(error: unknown, carpeta: string): string {
  const { stderr = "" } = error as { stderr?: string };
  guardar(path.join(carpeta, "error-de-carga.txt"), stderr);
  return stderr;
}

function escribirEnLaBase(base: Base, sql: string, carpeta: string, { escribir }: Entorno) {
  try {
    base(sql);
  } catch (error) {
    const stderr = guardarElFallo(error, carpeta);
    const rechazo = rechazoEn(stderr);
    // Sin un rechazo de la base de datos no se sabe si llegó a confirmar (RF-24)
    if (!rechazo) throw new ErrorDeImportacion("No se sabe si la carga ha terminado: ejecuta «comparar» para verlo.");
    const conocido = SIN_CARGAR.get(rechazo.codigo);
    if (conocido) throw new ErrorDeImportacion(conocido);
    escribir(`La base de datos ha rechazado la carga: ${rechazo.codigo} en ${rechazo.refs}. El árbol queda como estaba.`);
    throw new ErrorDeImportacion("El detalle está en error-de-carga.txt, en la carpeta privada.");
  }
}

function leerAprobacion(carpeta: string): Aprobacion {
  const guardada = leerSiEsta(path.join(carpeta, "aprobacion.json"));
  if (guardada === null) throw new ErrorDeImportacion("No hay ninguna aprobación en la carpeta: ejecuta «aprobar».");
  const aprobada = JSON.parse(guardada) as Aprobacion;
  if (!estaEntera(aprobada)) {
    throw new ErrorDeImportacion("aprobacion.json no es como lo dejó «aprobar»: ejecútalo otra vez.");
  }
  return aprobada;
}

// Lo aprobado vale mientras decisiones.txt y el Excel digan lo mismo que entonces (RF-16 y RF-18)
function comprobarQueSigueVigente({ excel, rutaDelExcel, decisiones }: Aprobacion, carpeta: string) {
  const texto = leerSiEsta(path.join(carpeta, "decisiones.txt"));
  if (texto === null || huellaDe(texto) !== decisiones) {
    throw new ErrorDeImportacion("decisiones.txt ha cambiado después de aprobar: ejecuta «aprobar» otra vez.");
  }
  if (!existsSync(rutaDelExcel)) {
    throw new ErrorDeImportacion("No se encuentra el Excel con el que se aprobó: ejecuta «aprobar» otra vez.");
  }
  if (huellaDelExcel(rutaDelExcel) !== excel) {
    throw new ErrorDeImportacion("El Excel ha cambiado después de aprobar: ejecuta «aprobar» otra vez.");
  }
}

function leerArbol(base: Base, correo: string, carpeta: string, siFalla: string): Guardado {
  let salidaDeLaBase: string;
  try {
    salidaDeLaBase = base(sqlDeLectura(correo));
  } catch (error) {
    guardarElFallo(error, carpeta);
    throw new ErrorDeImportacion(`No se ha podido leer la base de datos. ${siFalla}`);
  }
  const guardado = JSON.parse(salidaDeLaBase) as Guardado;
  if (guardado.arboles !== 1) {
    throw new ErrorDeImportacion(SIN_CARGAR.get(guardado.arboles === 0 ? "arbol_no_encontrado" : "varios_arboles")!);
  }
  return guardado;
}

const estaVacio = ({ personas, progenitores, parejas }: Guardado) =>
  personas.length + progenitores.length + parejas.length === 0;

/** Coteja lo guardado con lo aprobado, sin cargar nada (RF-24), y dice si coincide. */
function cotejarArbol(aprobada: Aprobacion, guardado: Guardado, { escribir }: Entorno): boolean {
  const { personas, progenitores, parejas } = guardado;
  escribir(`En el árbol hay ${personas.length} fichas, ${progenitores.length} progenitores y ${parejas.length} parejas.`);
  const distintas = diferencias(aprobada, guardado);
  if (distintas.length === 0) {
    escribir("Todo coincide con lo aprobado.");
    return true;
  }
  escribir(`Hay ${distintas.length} diferencias con lo aprobado:`);
  distintas.forEach(escribir);
  return false;
}

function destinoPedido(produccion: boolean, { preguntar, preguntarSecreto }: Entorno) {
  if (!produccion) return { ...LOCAL, servidor: null };
  const cadena = preguntar("Cadena de conexión «Session pooler» (sin la contraseña): ");
  return destinoDeProduccion(cadena, preguntarSecreto("Contraseña de la base de datos: "));
}

/** Lo que hace falta antes de conectar: la aprobación, el destino y la cuenta. */
function preparaCarga(ruta: string, produccion: boolean, entorno: Entorno) {
  // Contra la base de datos real solo actúa una persona delante de la terminal
  if (produccion && !entorno.interactivo) {
    throw new ErrorDeImportacion(`«${PRODUCCION}» solo se puede usar a mano, en una terminal.`);
  }
  const carpeta = comprobarCarpeta(ruta, entorno.repositorio);
  const aprobada = leerAprobacion(carpeta);
  const conectar = () => {
    const destino = destinoPedido(produccion, entorno);
    return { servidor: destino.servidor, base: baseDe(destino, entorno), correo: entorno.preguntar("Correo de la cuenta: ") };
  };
  return { carpeta, aprobada, conectar };
}

/** En producción hay que ver el destino y los recuentos, y escribir el nombre del árbol (RF-23). */
function confirmarProduccion(servidor: string, { personas, progenitores, parejas }: Aprobacion, entorno: Entorno) {
  entorno.escribir(`Destino: PRODUCCIÓN, ${servidor}.`);
  entorno.escribir(
    `Se van a cargar ${personas.length} fichas, ${progenitores.length} progenitores y ${parejas.length} parejas.`,
  );
  if (entorno.preguntar("Escribe el nombre del árbol para cargar en producción: ") !== ARBOL) {
    throw new ErrorDeImportacion("Cancelado: no se ha cargado nada.");
  }
}

function cargar(ruta: string, produccion: boolean, entorno: Entorno) {
  const { carpeta, aprobada, conectar } = preparaCarga(ruta, produccion, entorno);
  comprobarQueSigueVigente(aprobada, carpeta);
  const { servidor, base, correo } = conectar();
  if (servidor !== null) confirmarProduccion(servidor, aprobada, entorno);
  // Leer antes distingue no haber podido conectar de perder la conexión a media carga
  leerArbol(base, correo, carpeta, "No se ha cargado nada.");
  // Otra vez justo antes de escribir: las preguntas pueden haber tardado
  comprobarQueSigueVigente(aprobada, carpeta);
  escribirEnLaBase(base, sqlDeCarga(aprobada, correo), carpeta, entorno);
  entorno.escribir("Carga terminada.");
  return cotejarArbol(aprobada, leerArbol(base, correo, carpeta, "Ejecuta «comparar» para comprobarla."), entorno);
}

function comparar(ruta: string, produccion: boolean, entorno: Entorno) {
  const { carpeta, aprobada, conectar } = preparaCarga(ruta, produccion, entorno);
  const { base, correo } = conectar();
  const guardado = leerArbol(base, correo, carpeta, "Comprueba la conexión y vuelve a intentarlo.");
  // Antes de cargar, un árbol vacío es lo que se espera (R6)
  if (estaVacio(guardado)) {
    entorno.escribir("El árbol existe y está vacío.");
    return true;
  }
  return cotejarArbol(aprobada, guardado, entorno);
}

// De un error inesperado solo sale el código: el mensaje puede llevar rutas o datos (RF-28)
function motivoSinDatos(error: unknown): string {
  if (error instanceof ErrorDeImportacion) return error.message;
  const { code, name } = error as { code?: string; name?: string };
  return `Error inesperado (${code ?? name}).`;
}

const CON_EXCEL = new Map([
  ["informe", informe],
  ["aprobar", aprobacion],
]);
const SIN_EXCEL = new Map([
  ["cargar", cargar],
  ["comparar", comparar],
]);

/** `false` si la orden termina pero lo guardado no coincide con lo aprobado. */
type Orden = (entorno: Entorno) => boolean | void;

function ordenPedida([orden = "", ...resto]: readonly string[]): Orden | null {
  const produccion = resto.includes(PRODUCCION);
  const rutas = resto.filter((argumento) => argumento !== PRODUCCION);
  // Una opción que no existe, como «--producion», no puede acabar cargando en local
  if (rutas.some((ruta) => ruta.startsWith("--"))) return null;
  const [primera, segunda] = rutas;
  const conExcel = CON_EXCEL.get(orden);
  if (conExcel) {
    return primera && segunda && !produccion ? (entorno) => conExcel({ excel: primera, carpeta: segunda }, entorno) : null;
  }
  const sinExcel = SIN_EXCEL.get(orden);
  return sinExcel && primera && rutas.length === 1 ? (entorno) => sinExcel(primera, produccion, entorno) : null;
}

/** Ejecuta una orden y devuelve el código de salida. Es lo único que escribe en la terminal. */
export function ejecutar(argumentos: readonly string[], entorno: Entorno): number {
  const ejecutarOrden = ordenPedida(argumentos);
  if (!ejecutarOrden) {
    entorno.escribir(USO);
    return 1;
  }
  try {
    return ejecutarOrden(entorno) === false ? 1 : 0;
  } catch (error) {
    entorno.escribir(motivoSinDatos(error));
    return 1;
  }
}
