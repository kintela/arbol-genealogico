// Un nombre completo escrito en una celda solo se separa si sus apellidos ya se conocen en la familia.

const PARTICULAS = new Set(["de", "del", "la", "las", "los", "y"]);

const palabras = (texto: string) => texto.split(/\s+/).filter(Boolean);
// Sin mayúsculas ni tildes: la misma persona escribe el apellido de las dos formas
export const comparable = (palabra: string) => palabra.normalize("NFD").replace(/\p{M}/gu, "").toLocaleLowerCase("es");
const igual = (una: string, otra: string) => comparable(una) === comparable(otra);

/** Las palabras de un nombre o unos apellidos; las partículas van con la que las sigue y el guion no lleva espacios. */
export function unidades(texto: string): string[] {
  const grupos: string[] = [];
  let delante: string[] = [];
  for (const palabra of palabras(texto.split("-").map((trozo) => trozo.trim()).join("-"))) {
    delante.push(palabra);
    if (PARTICULAS.has(palabra.toLocaleLowerCase("es"))) continue;
    grupos.push(delante.join(" "));
    delante = [];
  }
  return grupos;
}

/** El primer apellido, con las partículas que lleve delante. */
export function primero(apellidos: string): string[] {
  const todas = palabras(apellidos);
  const ultima = todas.findIndex((p) => !PARTICULAS.has(p.toLocaleLowerCase("es")));
  return todas.slice(0, ultima + 1);
}

type Persona = { readonly nombre: string; readonly apellidos: string };
export type Conocidos = { readonly progenitores: readonly Persona[]; readonly hermanos: readonly string[] };

/** Una de cada progenitor, en cualquier orden. */
const cruzar = (deCada: readonly (readonly string[][])[]) =>
  deCada.flatMap((unos, i) =>
    deCada
      .filter((_, j) => i !== j)
      .flatMap((otros) => unos.flatMap((uno) => otros.map((otro) => [...uno, ...otro]))),
  );

/**
 * Los apellidos que cabe esperar: los de un hermano, el primero de cada progenitor, o uno solo de ellos. Si el
 * listado trae a un progenitor sin separar, cualquiera de sus palabras tras la primera puede ser su apellido,
 * pero solo vale cuando cuadra a la vez con el del otro.
 */
function esperados({ progenitores, hermanos }: Conocidos): string[][] {
  const sabidos = progenitores.map((p) => [primero(p.apellidos)].filter((apellido) => apellido.length > 0));
  const posibles = progenitores.map((p, i) =>
    p.apellidos ? (sabidos[i] ?? []) : palabras(p.nombre).slice(1).map((palabra) => [palabra]),
  );
  return [...hermanos.map(palabras).filter((h) => h.length > 0), ...cruzar(posibles), ...sabidos.flat()];
}

/** Dónde empiezan los apellidos si el texto termina en esos; `null` si no termina así. */
function corte(texto: readonly string[], apellidos: readonly string[], sueltos: ReadonlySet<string>): number | null {
  const desde = texto.length - apellidos.length;
  if (desde < 1 || !apellidos.every((apellido, i) => igual(apellido, texto[desde + i] ?? ""))) return null;
  // Con un solo apellido reconocido, lo de delante ha de ser una palabra que no sea a su vez un apellido
  const unoSolo = primero(apellidos.join(" ")).length === apellidos.length;
  const nombreDudoso = unoSolo && (desde > 1 || sueltos.has(comparable(texto[0] ?? "")));
  return nombreDudoso ? null : desde;
}

/** Nombre y apellidos tal como están escritos, o `null` si no está claro dónde se separan. */
export function separarApellidos(escrito: string, conocidos: Conocidos) {
  const texto = palabras(escrito.trim().replace(/(?<!\.)\.+$/, ""));
  const posibles = esperados(conocidos);
  const sueltos = new Set(posibles.flat().map(comparable));
  const cortes = new Set(posibles.map((apellidos) => corte(texto, apellidos, sueltos)).filter((c) => c !== null));
  const [donde] = cortes;
  if (cortes.size !== 1 || donde === undefined) return null;
  return { nombre: texto.slice(0, donde).join(" "), apellidos: texto.slice(donde).join(" ") };
}
