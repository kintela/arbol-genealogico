import type { Hallazgo, Regla } from "./comprobar";
import type { Apellidos } from "./deducir-apellidos";
import type { Revision } from "./revision";
import type { FichaPropuesta, unirFichas } from "./fichas";
import type { Hoja } from "./hoja";
import type { Pareja, Parejas } from "./parejas";
import { celdaDe, dondeMirar, porFilaYColumna } from "./posiciones";
import type { Familia, Progenitores } from "./progenitores";
import type { clasificarCeldas } from "./textos";
import type { Duda, Motivo } from "./tipos";

type Union = ReturnType<typeof unirFichas>;
type Textos = ReturnType<typeof clasificarCeldas>;

const NOMBRE_DEL_MOTIVO: Readonly<Record<Motivo, string>> = {
  fecha: "de fecha",
  diferencia: "de diferencia entre listado y dibujo",
  "solo en el dibujo": "de ficha que solo está en el dibujo",
  "fila sin ficha": "de fila del listado sin ficha",
  "texto sin clasificar": "de texto sin clasificar",
  pareja: "de pareja",
  "anotación sin pareja": "de anotación sin pareja",
  progenitores: "de progenitores",
  "persona en texto": "de persona escrita en una celda",
  "cónyuge sin pareja": "de cónyuge sin pareja",
  "sin progenitores": "de familiar directo sin progenitores",
  "persona repetida": "de posible persona repetida",
  "corte de nombre": "de corte de nombre sin confirmar",
  regla: "por incumplir una regla",
};

/** «3 dudas de fecha», sin ningún dato: sirve para la terminal y para el informe (RF-28). */
export function recuentosPorMotivo(dudas: readonly Duda[]): string[] {
  const porMotivo = new Map<Motivo, number>();
  for (const { motivo } of dudas) porMotivo.set(motivo, (porMotivo.get(motivo) ?? 0) + 1);
  return Array.from(porMotivo, ([motivo, n]) => `${n} ${n === 1 ? "duda" : "dudas"} ${NOMBRE_DEL_MOTIVO[motivo]}`);
}

/** «2 de edad mínima», por cada regla incumplida. */
function porRegla(hallazgos: readonly Hallazgo[]): string[] {
  const cuenta = new Map<Regla, number>();
  for (const { regla } of hallazgos) if (regla) cuenta.set(regla, (cuenta.get(regla) ?? 0) + 1);
  return Array.from(cuenta, ([regla, n]) => `${n} de ${regla}`);
}

const queBloquean = (hallazgos: readonly Hallazgo[]) => hallazgos.filter((h) => h.regla);

/** Lo que impide cargar, sin ningún dato: para la terminal (RF-28). */
export function recuentoDeBloqueos(hallazgos: readonly Hallazgo[]): string {
  const total = queBloquean(hallazgos).length;
  return total > 0 ? `Bloquean la carga: ${total} (${porRegla(hallazgos).join(", ")}).` : "Nada bloquea la carga.";
}

/** Lo que queda por decidir, sin preguntar dos veces por una fecha que ya va en su pareja. */
export function todasLasDudas(union: Union, textos: Textos, parejas: Parejas, progenitores: Progenitores): Duda[] {
  const yaPreguntadas = new Set([
    ...parejas.fechasDeParejas.map((posicion) => `fecha:C:${posicion}`),
    ...progenitores.celdasUsadas.flatMap((posicion) => [`fecha:C:${posicion}`, `texto:C:${posicion}`]),
  ]);
  return [
    ...union.dudas,
    ...textos.dudas.filter((d) => !yaPreguntadas.has(d.clave)),
    ...parejas.dudas,
    ...progenitores.dudas,
  ];
}

/** Cada vínculo de un hijo con un progenitor, una sola vez, y si es claro. */
function vinculos({ familias }: Progenitores) {
  const porVinculo = new Map<string, boolean>();
  for (const { progenitores, hijos } of familias) {
    for (const { ref, reparos } of hijos) {
      for (const progenitor of progenitores) porVinculo.set(`${progenitor}>${ref}`, reparos.length === 0);
    }
  }
  const claros = [...porVinculo.values()].filter(Boolean).length;
  return { claros, dudosos: porVinculo.size - claros };
}

/** El recuento de vínculos, sin ningún dato: para la terminal (RF-28). */
export function recuentoDeProgenitores(progenitores: Progenitores): string {
  const { claros, dudosos } = vinculos(progenitores);
  return (
    `Progenitores: ${progenitores.familias.length} familias, ${claros} vínculos claros y ${dudosos} dudosos; ` +
    `${progenitores.personas.length} personas escritas en celdas.`
  );
}

type Decidido = Pick<Revision, "propuesta" | "omitidos" | "pendientes" | "errores" | "decisiones">;

/** Lo que se cargaría y lo que se deja fuera, sin ningún dato: para la terminal (RF-28). */
export function recuentoDeContenido({ propuesta, omitidos }: Pick<Decidido, "propuesta" | "omitidos">): string {
  const contar = (fichas: number, progenitores: number, parejas: number) =>
    `${fichas} fichas, ${progenitores} progenitores y ${parejas} parejas`;
  return (
    `Se cargarían ${contar(propuesta.personas.length, propuesta.progenitores.length, propuesta.parejas.length)}. ` +
    `Omitidos: ${contar(omitidos.fichas.length, omitidos.progenitores.length, omitidos.parejas.length)}.`
  );
}

const personasDe = (union: Union, progenitores: Progenitores) => [...union.fichas, ...progenitores.personas];

function sinProgenitores(union: Union, progenitores: Progenitores) {
  const conEllos = new Set(
    progenitores.familias.filter((f) => f.progenitores.length > 0).flatMap((f) => f.hijos.map((h) => h.ref)),
  );
  return personasDe(union, progenitores).filter((persona) => !conEllos.has(persona.ref));
}

const textosSinClasificar = (textos: Textos, progenitores: Progenitores) => {
  const usadas = new Set(progenitores.celdasUsadas);
  return textos.sueltas.filter((celda) => !usadas.has(celdaDe(celda)));
};

const clarasYDudosas = ({ parejas }: Parejas) => ({
  claras: parejas.filter((p) => p.reparos.length === 0),
  dudosas: parejas.filter((p) => p.reparos.length > 0),
});

/** El recuento de parejas, sin ningún dato: para la terminal (RF-28). */
export function recuentoDeParejas(parejas: Parejas): string {
  const { claras, dudosas } = clarasYDudosas(parejas);
  return (
    `Parejas: ${claras.length} claras y ${dudosas.length} dudosas; ` +
    `${parejas.ignoradas.length} líneas ignoradas por ir a un recuadro vacío; ` +
    `${parejas.sinAsignar.length} anotaciones sin pareja asignada.`
  );
}

const VIAS = {
  hermano: ["copiados de un hermano", "por un hermano"],
  "padre y madre": ["por saber quién es el padre y quién la madre", "por padre y madre"],
  "en el nombre": ["que ya estaban escritos en el nombre", "que ya estaban en el nombre"],
} as const;

function contar<T extends string>(lista: readonly T[]): [T, number][] {
  const cuenta = new Map<T, number>();
  for (const valor of lista) cuenta.set(valor, (cuenta.get(valor) ?? 0) + 1);
  return [...cuenta];
}

const porVia = ({ deducidos }: Apellidos) => contar(Array.from(deducidos.values(), (d) => d.via));
const porCausa = ({ sinDeducir }: Apellidos) => contar(sinDeducir.map((s) => s.motivo));

/** El recuento de apellidos, sin ningún dato: para la terminal (RF-28). */
export function recuentoDeApellidos(apellidos: Apellidos): string {
  const vias = porVia(apellidos).map(([via, n]) => `${n} ${VIAS[via][1]}`);
  const causas = porCausa(apellidos).map(([motivo, n]) => `${n} ${motivo}`);
  const detallar = (partes: readonly string[]) => (partes.length > 0 ? ` (${partes.join(", ")})` : "");
  return (
    `Apellidos: ${apellidos.deducidos.size} deducidos${detallar(vias)}; ` +
    `${apellidos.sinDeducir.length} sin deducir${detallar(causas)}; ` +
    `${apellidos.cortes.size} cortes de nombre.`
  );
}

/** Sin apellidos y con más de una palabra: pueden llevarlos dentro del nombre. */
const sinSeparar = (personas: readonly FichaPropuesta[]) =>
  personas.filter((p) => !p.apellidos && p.nombre.trim().includes(" "));

function apartadosDeApellidos(
  { deducidos, sinDeducir, cortes }: Apellidos,
  personas: readonly FichaPropuesta[],
  quien: ReturnType<typeof quienEsta>,
  decidido?: Decidido,
) {
  // Sin decisiones todavía, no hay ninguno confirmado
  const pendientes = decidido && new Set(decidido.pendientes.map((d) => d.clave));
  const estado = (ref: string) => (pendientes && !pendientes.has(`corte:${ref}`) ? "Confirmado" : "Sin confirmar");
  const porRef = new Map<string, FichaPropuesta>(personas.map((p) => [p.ref, p]));
  const marcados = enOrden(
    Array.from(deducidos, ([ref, d]) => ({ ...d, posicion: porRef.get(ref)?.posicion ?? "" })),
  );
  const sinApellidos = enOrden(sinDeducir.map((s) => ({ ...s, posicion: porRef.get(s.ref)?.posicion ?? "" })));
  const propuestos = enOrden(
    Array.from(cortes, ([ref, corte]) => ({ ...corte, ref, posicion: porRef.get(ref)?.posicion ?? "" })),
  );
  return [
    apartado(
      "Cortes de nombre propuestos",
      "<p>Ninguno se carga sin tu confirmación. En decisiones.txt: corte:F41 = aceptar, o corte:F41 = Nombre | Apellidos " +
        "para corregirlo.</p>" +
        tabla(
          ["N.º", DONDE, "Nombre actual", "Nombre propuesto", "Apellidos propuestos", "Estado", "Clave interna"],
          propuestos.map((c, i) => [
            String(i + 1),
            dondeMirar(c.posicion),
            c.actual,
            c.nombre,
            c.apellidos,
            estado(c.ref),
            `corte:${c.ref}`,
          ]),
        ),
    ),
    apartado(
      "Apellidos deducidos",
      tabla(
        [DONDE, "Nombre", "Apellidos", "En qué se basa"],
        marcados.map((d) => [dondeMirar(d.posicion), d.nombre, d.apellidos, d.base]),
      ),
    ),
    apartado(
      "Apellidos sin deducir",
      tabla(
        [DONDE, "Quién", "Por qué", "Propuesta"],
        sinApellidos.map((s) => [dondeMirar(s.posicion), quien(s.posicion), s.motivo, s.propuesta]),
      ),
    ),
    apartado(
      "Nombres sin separar",
      tabla(
        [DONDE, "Nombre completo"],
        enOrden(sinSeparar(personas)).map((p) => [dondeMirar(p.posicion), p.nombre]),
      ),
    ),
  ];
}

const ESCAPES: Readonly<Record<string, string>> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" };
const escapar = (texto: string) => texto.replace(/[&<>"]/g, (c) => ESCAPES[c] ?? c);

const apartado = (titulo: string, cuerpo: string) => `<section><h2>${titulo}</h2>${cuerpo}</section>`;

const etiquetar = (etiqueta: string, cuerpos: readonly string[]) =>
  cuerpos.map((cuerpo) => `<${etiqueta}>${cuerpo}</${etiqueta}>`).join("");

const filas = (celdas: readonly (readonly string[])[]) =>
  etiquetar("tr", celdas.map((fila) => etiquetar("td", fila.map(escapar))));

function tabla(cabecera: readonly string[], cuerpo: readonly (readonly string[])[]) {
  if (cuerpo.length === 0) return "<p>No hay.</p>";
  const titulos = etiquetar("th", cabecera);
  return `<table><thead><tr>${titulos}</tr></thead><tbody>${filas(cuerpo)}</tbody></table>`;
}

function recuentosDeLoQueSeCarga(decidido: Decidido | undefined): [string, number][] {
  if (!decidido) return [];
  const { personas, progenitores, parejas } = decidido.propuesta;
  return [
    ["Fichas que se cargarían", personas.length],
    ["Vínculos de progenitor que se cargarían", progenitores.length],
    ["Parejas que se cargarían", parejas.length],
  ];
}

function apartadosDeDecisiones(decidido: Decidido | undefined, quien: Quien, posicionDe: (ref: string) => string) {
  if (!decidido) return [];
  const { omitidos, errores, decisiones } = decidido;
  const de = (ref: string) => quien(posicionDe(ref));
  const omitido = [
    ...omitidos.fichas.map((ref) => ["Ficha", de(ref)]),
    ...omitidos.progenitores.map((v) => ["Progenitor", `${de(v.progenitor)}, de ${de(v.hijo)}`]),
    ...omitidos.parejas.map((p) => ["Pareja", `${de(p.una)} y ${de(p.otra)}`]),
  ];
  return [
    apartado(
      "Líneas de decisiones.txt que no valen",
      tabla(["Línea", "Por qué"], errores.map((e) => [String(e.numero), e.motivo])),
    ),
    apartado("Decisiones aplicadas", tabla(["Clave", "Respuesta"], decisiones.map((d) => [d.clave, d.valor]))),
    apartado("Omitido por las decisiones", tabla(["Qué", "Quién"], omitido)),
  ];
}

function resumen(
  hoja: Hoja,
  union: Union,
  textos: Textos,
  parejas: Parejas,
  progenitores: Progenitores,
  hallazgos: readonly Hallazgo[],
  apellidos: Apellidos,
  decidido?: Decidido,
) {
  const enLeyenda = hoja.recuadros.filter((r) => hoja.separador !== null && r.desde.fila < hoja.separador).length;
  const { claras, dudosas } = clarasYDudosas(parejas);
  const dudas = decidido?.pendientes ?? [...todasLasDudas(union, textos, parejas, progenitores), ...hallazgos];
  const { claros, dudosos: vinculosDudosos } = vinculos(progenitores);
  const recuentos: [string, number][] = [
    ["Fichas con texto en el dibujo", hoja.fichas.length],
    ["de ellas, de la leyenda (no son personas)", union.fichasIgnoradas.length],
    ["Recuadros vacíos, que no se cargan", hoja.recuadros.length],
    ["de ellos, en la leyenda", enLeyenda],
    ["Filas del listado", hoja.listado.length],
    ["unidas a su ficha", union.filasUnidas],
    ["Fichas propuestas", union.fichas.length],
    ["Fichas con el nombre completo tomado del dibujo", union.fichas.filter((f) => f.nombreDelDibujo).length],
    ["Parejas claras", claras.length],
    ["Parejas dudosas", dudosas.length],
    ["Líneas hacia un recuadro vacío, ignoradas", parejas.ignoradas.length],
    ["Familias", progenitores.familias.length],
    ["Vínculos de progenitor claros", claros],
    ["Vínculos de progenitor dudosos", vinculosDudosos],
    ["Personas escritas en celdas", progenitores.personas.length],
    ["Apellidos deducidos", apellidos.deducidos.size],
    ...porVia(apellidos).map(([via, n]): [string, number] => [`de ellos, ${VIAS[via][0]}`, n]),
    ["Sin apellidos y sin deducir", apellidos.sinDeducir.length],
    ["Cortes de nombre propuestos", apellidos.cortes.size],
    ["Nombres sin separar", sinSeparar(personasDe(union, progenitores)).length],
    ["Fichas y personas sin progenitores", sinProgenitores(union, progenitores).length],
    ["Llaves sin hijos", progenitores.llavesSinHijos.length],
    ["Textos sin clasificar", textosSinClasificar(textos, progenitores).length],
    ["Anotaciones de pareja en celdas", textos.anotaciones.length],
    ["de ellas, junto a una línea ignorada", parejas.ignoradas.flatMap((i) => i.anotaciones).length],
    ["de ellas, sin pareja asignada", parejas.sinAsignar.length],
    ["Celdas con una fecha", textos.fechas.length],
    ["Celdas ignoradas de la leyenda y el índice", textos.ignoradas.length],
    ["Dudas pendientes", dudas.length],
    ["Incumplimientos que bloquean la carga", queBloquean(hallazgos).length],
    ["Avisos", union.avisos.length + parejas.avisos.length],
    ...recuentosDeLoQueSeCarga(decidido),
  ];
  const causas = porCausa(apellidos).map(([motivo, n]) => `${n} sin deducir: ${motivo}`);
  const motivos = [...recuentosPorMotivo(dudas), ...porRegla(hallazgos), ...causas];
  return (
    `<table><tbody>${filas(recuentos.map(([nombre, n]) => [nombre, String(n)]))}</tbody></table>` +
    `<ul>${etiquetar("li", motivos)}</ul>`
  );
}

const anios = ({ nacimiento, defuncion }: FichaPropuesta) =>
  `${nacimiento?.slice(0, 4) ?? "?"} – ${defuncion?.slice(0, 4) ?? "?"}`;

const DONDE = "Dónde mirar (1.ª pestaña)";

const EXPLICACION =
  "<p><strong>Dónde mirar</strong> es siempre la primera pestaña del Excel (el dibujo); en una ficha, su esquina superior izquierda. " +
  "Para ir, escribe la columna y la fila juntas (fila 117, columna T: T117) en el cuadro de nombres de Excel y pulsa Intro. " +
  "Las claves como «nombre:F11» son identificadores internos para anotar las decisiones, no celdas.</p>";

/** Quién está en esa posición, para reconocerlo junto al Excel (RF-12). */
function quienEsta(fichas: readonly FichaPropuesta[]) {
  const porPosicion = new Map(fichas.map((f) => [f.posicion, f]));
  return (posicion: string) => {
    const ficha = porPosicion.get(posicion);
    if (!ficha) return "—";
    const nombre = `${ficha.nombre} ${ficha.apellidos}`.trim();
    return `${nombre} (${anios(ficha)})`;
  };
}

const enOrden = <T extends { readonly posicion: string }>(lista: readonly T[]) =>
  [...lista].sort((a, b) => porFilaYColumna(a.posicion, b.posicion));

/** Una tabla de celdas: dónde está cada una y qué es. */
function tablaDeCeldas(grupos: readonly (readonly [queEs: string, celdas: readonly string[]])[]) {
  const celdas = grupos.flatMap(([queEs, posiciones]) => posiciones.map((posicion) => ({ posicion, queEs })));
  return tabla([DONDE, "Qué es"], enOrden(celdas).map((c) => [dondeMirar(c.posicion), c.queEs]));
}

const COLUMNAS_DE_PAREJA = [DONDE, "Una persona", "La otra", "Tipo", "Inicio", "Fin", "En qué se basa"];

type Quien = ReturnType<typeof quienEsta>;

function filaDePareja(pareja: Pareja, quien: Quien): string[] {
  const otra = dondeMirar(pareja.otraPosicion).replace("Fila", "fila");
  return [
    dondeMirar(pareja.posicion),
    quien(pareja.posicion),
    quien(pareja.otraPosicion),
    pareja.tipo,
    pareja.inicio ?? "",
    pareja.fin ?? "",
    `${pareja.base} La otra ficha está en: ${otra}.`,
  ];
}

function apartadosDeParejas(parejas: Parejas, quien: Quien): string[] {
  const { claras, dudosas } = clarasYDudosas(parejas);
  const sinPareja = parejas.dudas.filter((d) => d.motivo === "anotación sin pareja");
  return [
    apartado("Parejas claras", tabla(COLUMNAS_DE_PAREJA, enOrden(claras).map((p) => filaDePareja(p, quien)))),
    apartado(
      "Parejas dudosas",
      tabla(
        [...COLUMNAS_DE_PAREJA, "Por qué es dudosa"],
        enOrden(dudosas).map((p) => [...filaDePareja(p, quien), p.reparos.join(" ")]),
      ),
    ),
    apartado(
      "Anotaciones sin pareja asignada",
      tabla(
        [DONDE, "Qué pasa"],
        enOrden(sinPareja).map((d) => [dondeMirar(d.posicion), d.detalle]),
      ),
    ),
    apartado(
      "Líneas ignoradas: van a un recuadro vacío",
      tabla(
        [DONDE, "Quién", "Recuadro vacío", "Anotación que había"],
        enOrden(parejas.ignoradas).map((i) => [
          dondeMirar(i.posicion),
          quien(i.posicion),
          dondeMirar(i.recuadro),
          i.anotaciones.join(" y "),
        ]),
      ),
    ),
  ];
}

const COLUMNAS_DE_HALLAZGO = [DONDE, "Qué pasa", "Quién y dónde mirar", "Clave interna"];

function apartadosDeHallazgos(hallazgos: readonly Hallazgo[], quien: Quien, posicionDe: (ref: string) => string) {
  const implicada = (ref: string, orden: number) => {
    const posicion = posicionDe(ref);
    return `${orden + 1}) ${quien(posicion)}, ${dondeMirar(posicion)}.`;
  };
  const tablaDe = (lista: readonly Hallazgo[]) =>
    tabla(
      COLUMNAS_DE_HALLAZGO,
      enOrden(lista).map((h) => [dondeMirar(h.posicion), h.detalle, h.implicadas.map(implicada).join(" "), h.clave]),
    );
  return [
    apartado("Bloquean la carga", tablaDe(queBloquean(hallazgos))),
    apartado("Para revisar: se puede responder «está bien así»", tablaDe(hallazgos.filter((h) => !h.regla))),
  ];
}

/** Los que ya se han contestado no se repiten. */
function enPie(hallazgos: readonly Hallazgo[], decidido: Decidido | undefined) {
  if (!decidido) return hallazgos;
  const pendientes = new Set(decidido.pendientes.map((d) => d.clave));
  return hallazgos.filter((h) => pendientes.has(h.clave));
}

const COLUMNAS_DE_FAMILIA = ["Quién es", "Nombre", DONDE, "Duda"];
const PENDIENTE_DE_PERSONA = "Falta aprobar que es una persona.";

function tablaDeFamilia(familia: Familia, quien: Quien, posicionDe: (ref: string) => string) {
  const fila = (que: string, ref: string, duda: string) => {
    const posicion = posicionDe(ref);
    return [que, quien(posicion), dondeMirar(posicion), duda];
  };
  const posibles = new Set(familia.alternativas.flat().filter((ref) => !familia.progenitores.includes(ref)));
  const filasDeFamilia = [
    ...familia.progenitores.map((ref) => fila("Progenitor o progenitora", ref, "")),
    ...[...posibles].map((ref) => fila("Otro progenitor posible", ref, "Ver la duda de cada hijo.")),
    ...familia.hijos.map(({ ref, reparos }) => {
      const escrita = ref.startsWith("C:");
      const dudas = [...(escrita ? [PENDIENTE_DE_PERSONA] : []), ...reparos];
      return fila(`Hijo o hija${escrita ? " (escrito en una celda)" : ""}`, ref, dudas.join(" "));
    }),
  ];
  const que = familia.base.startsWith("La flecha") ? "Flecha" : "Llave";
  const titulo = `${que} en la ${dondeMirar(familia.posicion).replace("Fila", "fila")}`;
  return `<h3>${titulo}</h3><p>${escapar(familia.base)}</p>${tabla(COLUMNAS_DE_FAMILIA, filasDeFamilia)}`;
}

function apartadosDeFamilias(
  union: Union,
  textos: Textos,
  progenitores: Progenitores,
  quien: Quien,
  posicionDe: (ref: string) => string,
): string[] {
  const familias = enOrden(progenitores.familias).map((f) => tablaDeFamilia(f, quien, posicionDe));
  const papeles = new Map(union.fichas.map((f) => [f.posicion, f.ref]));
  return [
    apartado("Familias", familias.join("") || "<p>No hay.</p>"),
    apartado(
      "Fichas sin progenitores",
      tabla(
        [DONDE, "Quién", "Origen"],
        enOrden(sinProgenitores(union, progenitores)).map((p) => [
          dondeMirar(p.posicion),
          quien(p.posicion),
          papeles.has(p.posicion) ? "Ficha del árbol" : "Escrita en una celda",
        ]),
      ),
    ),
    apartado(
      "Textos sin clasificar",
      tabla(
        [DONDE, "Qué pone"],
        enOrden(textosSinClasificar(textos, progenitores).map((c) => ({ ...c, posicion: celdaDe(c) }))).map((c) => [
          dondeMirar(c.posicion),
          `La celda pone «${typeof c.valor === "string" ? c.valor : c.valor.numero}».`,
        ]),
      ),
    ),
    apartado(
      "Llaves sin hijos",
      tabla([DONDE], [...progenitores.llavesSinHijos].sort(porFilaYColumna).map((p) => [dondeMirar(p)])),
    ),
  ];
}

const ESTILO =
  "body{font:14px system-ui,sans-serif;margin:2rem}table{border-collapse:collapse}" +
  "td,th{border:1px solid #bbb;padding:.25rem .5rem;text-align:left;vertical-align:top}";

/** El informe se abre con doble clic y no carga nada de fuera (P6). */
export function generarInforme(
  hoja: Hoja,
  union: Union,
  textos: Textos,
  parejas: Parejas,
  progenitores: Progenitores,
  hallazgos: readonly Hallazgo[],
  apellidos: Apellidos,
  decidido?: Decidido,
): string {
  const posiciones = new Map<string, string>(personasDe(union, progenitores).map((p) => [p.ref, p.posicion]));
  const posicionDe = (ref: string) => posiciones.get(ref) ?? "";
  const quien = quienEsta(personasDe(union, progenitores));
  const dudas = (decidido?.pendientes ?? todasLasDudas(union, textos, parejas, progenitores)).filter(
    (d) => !("implicadas" in d),
  );
  const avisos = [...union.avisos, ...parejas.avisos];
  const apartados = [
    apartado("Resumen", resumen(hoja, union, textos, parejas, progenitores, hallazgos, apellidos, decidido)),
    ...apartadosDeDecisiones(decidido, quien, posicionDe),
    ...apartadosDeHallazgos(enPie(hallazgos, decidido), quien, posicionDe),
    ...apartadosDeFamilias(union, textos, progenitores, quien, posicionDe),
    ...apartadosDeApellidos(apellidos, personasDe(union, progenitores), quien, decidido),
    ...apartadosDeParejas(parejas, quien),
    apartado(
      "Dudas",
      tabla(
        [DONDE, "Quién", "Qué se pregunta", "Clave interna"],
        enOrden(dudas).map((d) => [dondeMirar(d.posicion), quien(d.posicion), d.detalle, d.clave]),
      ),
    ),
    apartado(
      "Avisos",
      tabla(
        [DONDE, "Quién", "Aviso"],
        enOrden(avisos).map((a) => [dondeMirar(a.posicion), quien(a.posicion), a.motivo]),
      ),
    ),
    apartado(
      "Fichas",
      tabla(
        [DONDE, "Nombre", "Apellidos", "Nacimiento", "Defunción", "Nombre tomado del dibujo", "Referencia interna"],
        enOrden(union.fichas).map((f) => [
          dondeMirar(f.posicion),
          f.nombre,
          f.apellidos,
          f.nacimiento ?? "",
          f.defuncion ?? "",
          f.nombreDelDibujo ? "Sí" : "",
          f.ref,
        ]),
      ),
    ),
    apartado(
      "Celdas ignoradas: leyenda e índice",
      tablaDeCeldas([
        ["Celda de la leyenda o el índice", textos.ignoradas],
        ["Ficha de la leyenda", union.fichasIgnoradas],
      ]),
    ),
    apartado(
      "Fechas y anotaciones en celdas",
      tablaDeCeldas([
        ["Anotación de pareja", textos.anotaciones],
        ["Fecha", textos.fechas],
      ]),
    ),
  ];
  return (
    '<!doctype html><html lang="es"><head><meta charset="utf-8">' +
    `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'">` +
    `<title>Informe de la importación</title><style>${ESTILO}</style></head>` +
    `<body><h1>Informe de la importación</h1>${EXPLICACION}${apartados.join("")}</body></html>`
  );
}

