// Reglas de los progenitores (spec 001: RF-9 a RF-12, RF-24, RF-31, RF-34 y RF-35; spec 002: RF-30;
// spec 004: RF-14). Solo datos:
// los recorren el dominio (test/unit) y Postgres (test/integration/bd) y los dos deben dar lo mismo (RNF-2).

/** «progenitor > hijo», con los nombres de las personas. */
export type Vinculo = `${string} > ${string}`;

/** «una + otra»: dos personas que son pareja. En un resultado, en el orden en que se nombran (004/RF-14). */
export type Par = `${string} + ${string}`;

/** Con qué nombre y apellidos se guarda quien, por su clave en el caso, no lleva los de siempre. */
export type Rotulos = Record<string, { nombre?: string; apellidos?: string }>;

export type CasoProgenitores = {
  caso: string;
  /** Nombre y nacimiento de cada persona; sin fecha, cadena vacía. */
  personas: Record<string, string>;
  rotulos?: Rotulos;
  filiaciones: readonly Vinculo[];
  parejas?: readonly Par[];
  /** Añadir un progenitor (quien no está en `personas` no existe) o editar la ficha de alguien. */
  operacion: { anadir: Vinculo } | { editar: string; nombre?: string; nacimiento: string; defuncion?: string };
  /**
   * Al añadir, un solo motivo. Al editar, la aplicación da todos y Postgres uno de ellos. Con los 12 años al
   * editar, la aplicación nombra el primero de `vinculos` y Postgres cualquiera.
   */
  resultado: "guardado" | { rechazada: readonly string[]; vinculos?: readonly Vinculo[]; pareja?: Par };
};

export const separar = (vinculo: Vinculo): [progenitor: string, hijo: string] => vinculo.split(" > ") as [string, string];

export const separarPar = (par: Par): [una: string, otra: string] => par.split(" + ") as [string, string];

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

/** 004/RF-14: un progenitor no puede dejar a una pareja como ascendiente y descendiente. */
function casosDeParejas(): CasoProgenitores[] {
  const caso = (
    nombre: string,
    filiaciones: readonly Vinculo[],
    parejas: readonly Par[],
    vinculo: Vinculo,
    pareja?: Par,
  ): CasoProgenitores => ({
    ...anadir(nombre, sinFechas("Juan", "Marta", "Luisa", "Eva"), filiaciones, vinculo),
    parejas,
    resultado: pareja ? { rechazada: ["pareja_parentesco"], pareja } : "guardado",
  });
  return [
    caso("un progenitor que es la pareja del hijo", [], ["Marta + Juan"], "Juan > Marta", "Juan + Marta"),
    // Juan pasaría a ser abuelo de Luisa, su pareja: ni Eva ni Marta están en ella
    caso("una pareja que no incluye a ninguno de los dos", ["Juan > Marta", "Eva > Luisa"], ["Juan + Luisa"], "Marta > Eva", "Juan + Luisa"),
    // De cada pareja, solo una persona queda en la rama: Juan arriba y Marta abajo
    caso("la pareja del progenitor y la del hijo no se ven afectadas", [], ["Juan + Eva", "Luisa + Marta"], "Juan > Marta"),
    caso("un progenitor común de los dos no los emparenta en línea", ["Juan > Marta"], ["Juan + Eva"], "Eva > Luisa"),
    caso("los dos miembros de una pareja como progenitores de una misma persona", ["Juan > Luisa"], ["Juan + Marta"], "Marta > Luisa"),
  ];
}

/** Varias parejas afectadas: se nombra la que tenga primero a la primera persona y, a igualdad, a la segunda. */
function casosDeParejaNombrada(): CasoProgenitores[] {
  // Desordenadas a propósito: el orden de los nombres es el de la lista, no el de creación
  const personas = sinFechas("Zoe", "Pablo", "Carlos", "Berta", "Ana");
  const filiaciones: Vinculo[] = ["Ana > Pablo", "Berta > Pablo", "Zoe > Carlos"];
  const caso = (nombre: string, parejas: readonly Par[], pareja: Par): CasoProgenitores => ({
    ...anadir(nombre, personas, filiaciones, "Pablo > Zoe"),
    parejas,
    resultado: { rechazada: ["pareja_parentesco"], pareja },
  });
  return [
    caso("de dos parejas, la que tiene a la primera persona", ["Berta + Carlos", "Zoe + Ana"], "Ana + Zoe"),
    caso("con la misma primera persona, decide la segunda", ["Ana + Zoe", "Ana + Carlos"], "Ana + Carlos"),
    {
      ...caso("una tilde en los apellidos no decide: decide el nombre", ["Berta + Carlos", "Zoe + Ana"], "Ana + Zoe"),
      rotulos: { Ana: { apellidos: "Gómez" }, Berta: { apellidos: "Gomez" }, Carlos: { apellidos: "Gomez" }, Zoe: { apellidos: "Gomez" } },
    },
    {
      ...caso("una tilde en el nombre no decide: decide el nacimiento", ["Berta + Carlos", "Zoe + Ana"], "Ana + Zoe"),
      personas: { ...personas, Ana: "1860", Berta: "1861" },
      rotulos: { Ana: { nombre: "Álex" }, Berta: { nombre: "Alex" } },
    },
  ];
}

/** Este motivo va el último (004/RF-14). */
function casosDeParejaYOtroMotivo(): CasoProgenitores[] {
  const conPareja = (caso: CasoProgenitores): CasoProgenitores => ({ ...caso, parejas: ["Juan + Marta"] });
  const conDos: Vinculo[] = ["Luis > Marta", "Eva > Marta"];
  return [
    conPareja(anadir("el máximo antes que la pareja", sinFechas("Juan", "Marta", "Luis", "Eva"), conDos, "Juan > Marta", "maximo_progenitores")),
    conPareja(anadir("los 12 años antes que la pareja", { Juan: "1890", Marta: "1891" }, [], "Juan > Marta", "edad_minima")),
  ];
}

export const CASOS_DE_PROGENITORES: readonly CasoProgenitores[] = [
  ...casosDeVinculos(),
  ...casosDeOrden(),
  ...casosDeEdadAlAnadir(),
  ...casosDeEdadAlEditar(),
  ...casosDeParejas(),
  ...casosDeParejaNombrada(),
  ...casosDeParejaYOtroMotivo(),
];
