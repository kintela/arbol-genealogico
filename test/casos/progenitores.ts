// Reglas de los progenitores (spec 001: RF-9 a RF-12, RF-24, RF-31, RF-34 y RF-35; spec 002: RF-30). Solo datos:
// los recorren el dominio (test/unit) y Postgres (test/integration/bd) y los dos deben dar lo mismo (RNF-2).

/** «progenitor > hijo», con los nombres de las personas. */
export type Vinculo = `${string} > ${string}`;

export type CasoProgenitores = {
  caso: string;
  /** Nombre y nacimiento de cada persona; sin fecha, cadena vacía. */
  personas: Record<string, string>;
  filiaciones: readonly Vinculo[];
  /** Añadir un progenitor (quien no está en `personas` no existe) o editar la ficha de alguien. */
  operacion: { anadir: Vinculo } | { editar: string; nombre?: string; nacimiento: string; defuncion?: string };
  /**
   * Al añadir, un solo motivo. Al editar, la aplicación da todos y Postgres uno de ellos. Con los 12 años al
   * editar, la aplicación nombra el primero de `vinculos` y Postgres cualquiera.
   */
  resultado: "guardado" | { rechazada: readonly string[]; vinculos?: readonly Vinculo[] };
};

export const separar = (vinculo: Vinculo): [progenitor: string, hijo: string] => vinculo.split(" > ") as [string, string];

function anadir(
  caso: string,
  personas: Record<string, string>,
  filiaciones: readonly Vinculo[],
  vinculo: Vinculo,
  motivo?: string,
): CasoProgenitores {
  const resultado = motivo ? { rechazada: [motivo] } : ("guardado" as const);
  return { caso, personas, filiaciones, operacion: { anadir: vinculo }, resultado };
}

const sinFechas = (...nombres: string[]) => Object.fromEntries(nombres.map((nombre) => [nombre, ""]));

function casosDeVinculos(): CasoProgenitores[] {
  const familia = sinFechas("Ana", "Luis", "Eva", "Juan");
  const conDos: Vinculo[] = ["Luis > Ana", "Eva > Ana"];
  return [
    anadir("el primer progenitor", familia, [], "Luis > Ana"),
    anadir("el segundo progenitor", familia, ["Luis > Ana"], "Eva > Ana"),
    anadir("el tercero", familia, conDos, "Juan > Ana", "maximo_progenitores"),
    anadir("un ciclo directo", familia, ["Luis > Ana"], "Ana > Luis", "ciclo"),
    anadir("un ciclo a dos generaciones", familia, ["Juan > Luis", "Luis > Ana"], "Ana > Juan", "ciclo"),
    anadir("un antepasado común no es un ciclo", familia, ["Juan > Luis", "Juan > Eva", "Luis > Ana"], "Eva > Ana"),
    anadir("uno mismo", familia, [], "Ana > Ana", "uno_mismo"),
    anadir("el mismo vínculo otra vez", familia, ["Luis > Ana"], "Luis > Ana", "vinculo_repetido"),
    anadir("un progenitor que no existe", familia, [], "Nadie > Ana", "ficha_no_disponible"),
    anadir("un hijo que no existe", familia, [], "Luis > Nadie", "ficha_no_disponible"),
  ];
}

/** Con varias reglas incumplidas, un solo motivo: el primero del orden de RF-31. */
function casosDeOrden(): CasoProgenitores[] {
  const familia = sinFechas("Ana", "Luis", "Eva", "Juan");
  const conDos: Vinculo[] = ["Luis > Ana", "Eva > Ana"];
  return [
    anadir("inexistente antes que uno mismo", familia, [], "Nadie > Nadie", "ficha_no_disponible"),
    anadir("uno mismo antes que el máximo", familia, conDos, "Ana > Ana", "uno_mismo"),
    anadir("repetido antes que el máximo", familia, conDos, "Luis > Ana", "vinculo_repetido"),
    anadir("el máximo antes que el ciclo", familia, [...conDos, "Ana > Juan"], "Juan > Ana", "maximo_progenitores"),
    anadir("el máximo antes que los 12 años", { Ana: "1867", Luis: "", Eva: "", Juan: "1900" }, conDos, "Juan > Ana", "maximo_progenitores"),
    anadir("el ciclo antes que los 12 años", { Luis: "1840", Ana: "1867" }, ["Luis > Ana"], "Ana > Luis", "ciclo"),
  ];
}

function casosDeEdadAlAnadir(): CasoProgenitores[] {
  const caso = (luis: string, ana: string, motivo?: string) =>
    anadir(`Luis «${luis}» progenitor de Ana «${ana}»`, { Luis: luis, Ana: ana }, [], "Luis > Ana", motivo);
  return [
    ...[["1900", "1867"], ["1866", "1867"], ["1856", "1867"], ["1855-03-13", "1867-03-12"], ["1855-04", "1867-03"], ["1888-02-29", "1900-02-28"]].map(
      ([luis, ana]) => caso(luis!, ana!, "edad_minima"),
    ),
    ...[["1855", "1867"], ["1855-03-12", "1867-03-12"], ["1855-03", "1867-03"], ["1888-02-29", "1900-03-01"], ["", "1867"], ["1900", ""]].map(
      ([luis, ana]) => caso(luis!, ana!),
    ),
  ];
}

/** El nuevo nacimiento (RF-35), con progenitores y con hijos. */
function casosDeEdadAlEditar(): CasoProgenitores[] {
  const pareja = { Luis: "1840", Ana: "1867" };
  const vinculo: Vinculo[] = ["Luis > Ana"];
  const tres = { Luis: "1840", Ana: "1867", Eva: "1890" };
  const cadena: Vinculo[] = ["Luis > Ana", "Ana > Eva"];
  const rechazada = (...vinculos: Vinculo[]) => ({ rechazada: ["edad_minima"], vinculos });
  const editar = (
    caso: string,
    personas: Record<string, string>,
    filiaciones: readonly Vinculo[],
    operacion: CasoProgenitores["operacion"],
    resultado: CasoProgenitores["resultado"],
  ): CasoProgenitores => ({ caso, personas, filiaciones, operacion, resultado });

  return [
    editar("cambiar nombre y nacimiento del progenitor no guarda nada", pareja, vinculo,
      { editar: "Luis", nombre: "Lucas", nacimiento: "1900" }, rechazada("Luis > Ana")),
    editar("el hijo en 1851", pareja, vinculo, { editar: "Ana", nacimiento: "1851" }, rechazada("Luis > Ana")),
    editar("el hijo en 1852", pareja, vinculo, { editar: "Ana", nacimiento: "1852" }, "guardado"),
    editar("poner fecha a un progenitor sin ella", { Luis: "", Ana: "1867" }, vinculo,
      { editar: "Luis", nacimiento: "1900" }, rechazada("Luis > Ana")),
    editar("borrar el nacimiento del progenitor", pareja, vinculo, { editar: "Luis", nacimiento: "" }, "guardado"),
    editar("con progenitor y con hijo, falla con el progenitor", tres, cadena,
      { editar: "Ana", nacimiento: "1845" }, rechazada("Luis > Ana")),
    editar("con progenitor y con hijo, falla con el hijo", tres, cadena,
      { editar: "Ana", nacimiento: "1880" }, rechazada("Ana > Eva")),
    editar("dos hijos afectados", { Luis: "1840", Eva: "1870", Ana: "1867" }, ["Luis > Eva", "Luis > Ana"],
      { editar: "Luis", nacimiento: "1900" }, rechazada("Luis > Ana", "Luis > Eva")),
    editar("un nacimiento futuro se dice antes que los 12 años", pareja, vinculo,
      { editar: "Luis", nacimiento: "2999" }, { rechazada: ["nacimiento.futura"] }),
    editar("12 años y defunción anterior a la vez", pareja, vinculo, { editar: "Luis", nacimiento: "1900", defuncion: "1880" },
      { rechazada: ["edad_minima", "defuncion.anterior_al_nacimiento"], vinculos: ["Luis > Ana"] }),
  ];
}

export const CASOS_DE_PROGENITORES: readonly CasoProgenitores[] = [
  ...casosDeVinculos(),
  ...casosDeOrden(),
  ...casosDeEdadAlAnadir(),
  ...casosDeEdadAlEditar(),
];
