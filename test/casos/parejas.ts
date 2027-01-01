// Reglas de las parejas (spec 004: RF-8 a RF-13, RF-15 a RF-18, RF-33, RF-37 y RF-46). Solo datos: los recorren el
// dominio (test/unit) y Postgres (test/integration/bd), y los dos deben dar lo mismo (RF-31). Postgres usa el reloj
// real: las fechas futuras van lejos en el tiempo.
import type { Rotulos } from "./progenitores";

/** Los apellidos deciden el orden de 001/RF-22: Marta, Eva, Luisa, Juan. */
export const APELLIDOS: Record<string, string> = { Juan: "Robles Mar", Marta: "Gil Sanz", Eva: "Mar Rey", Luisa: "Robles Gil" };

export type CasoParejas = {
  caso: string;
  /** Las cuatro personas de `APELLIDOS` están siempre, guardadas en ese orden. */
  rotulos?: Rotulos;
  /** Las fechas de quien las tiene. */
  fechas?: Record<string, { nacimiento?: string; defuncion?: string }>;
  /** «progenitor > hijo». */
  filiaciones?: readonly `${string} > ${string}`[];
  parejas?: readonly { entre: [string, string]; tipo: string; inicio?: string; fin?: string }[];
  /** Lo que se envía desde la ficha de `ficha`. Sin `elegida`, no se ha elegido a nadie. */
  anadir: { ficha: string; elegida?: string; tipo: string; inicio?: string; fin?: string };
  /**
   * Los motivos, o `campo.motivo`. Si el rechazo es por las personas hay uno solo y las dos capas dan el mismo; si es
   * por los campos, la aplicación los da todos y Postgres uno de ellos. `nombrados` es a quién nombra cada campo.
   */
  resultado: "guardado" | { rechazada: readonly string[]; nombrados?: Record<string, string> };
};

const caso = (
  nombre: string,
  resto: Omit<CasoParejas, "caso" | "resultado">,
  motivos: readonly string[] = [],
  nombrados?: Record<string, string>,
): CasoParejas => ({
  caso: nombre,
  ...resto,
  resultado: motivos.length ? { rechazada: motivos, ...(nombrados && { nombrados }) } : "guardado",
});

const aMarta = (tipo = "casados", inicio?: string, fin?: string) => ({ ficha: "Juan", elegida: "Marta", tipo, inicio, fin });

const juanYMarta = { entre: ["Juan", "Marta"] as [string, string], tipo: "casados", inicio: "1890" };

function casosDePersonas(): CasoParejas[] {
  return [
    caso("uno mismo", { anadir: { ficha: "Juan", elegida: "Juan", tipo: "casados" } }, ["uno_mismo"]),
    caso("ya son pareja", { parejas: [juanYMarta], anadir: aMarta("separados", undefined, "1900") }, ["pareja_repetida"]),
    caso("ya son pareja, en el otro orden", { parejas: [juanYMarta], anadir: { ficha: "Marta", elegida: "Juan", tipo: "pareja" } }, ["pareja_repetida"]),
    caso("uno mismo antes que repetida", { parejas: [{ entre: ["Juan", "Juan"], tipo: "pareja" }], anadir: { ficha: "Juan", elegida: "Juan", tipo: "" } }, ["uno_mismo"]),
    caso("varias parejas, también coincidiendo en el tiempo", { parejas: [juanYMarta], anadir: { ficha: "Juan", elegida: "Eva", tipo: "casados", inicio: "1895" } }),
    caso("otra pareja de quien está separado", { parejas: [{ entre: ["Juan", "Marta"], tipo: "separados" }], anadir: { ficha: "Juan", elegida: "Eva", tipo: "casados" } }),
  ];
}

/** Que una de las dos tenga otra pareja, o que un tercero tenga fechas, no estorba. */
function casosDeTerceros(): CasoParejas[] {
  const conOtra = (entre: [string, string]) =>
    caso(`${entre.join(" y ")} no impiden emparejar a Juan con Eva`, { parejas: [{ entre, tipo: "pareja" }], anadir: { ficha: "Juan", elegida: "Eva", tipo: "pareja" } });
  return [
    conOtra(["Marta", "Eva"]),
    conOtra(["Eva", "Marta"]),
    conOtra(["Marta", "Juan"]),
    caso("las fechas de otras personas no cuentan", { fechas: { Eva: { nacimiento: "1950" }, Luisa: { defuncion: "1800" } }, anadir: aMarta("casados", "1890") }),
  ];
}

function casosDeParentesco(): CasoParejas[] {
  return [
    caso("un hijo de la persona de la ficha", { filiaciones: ["Juan > Luisa"], anadir: { ficha: "Juan", elegida: "Luisa", tipo: "casados" } }, ["parentesco"]),
    caso("un abuelo de la persona de la ficha", { filiaciones: ["Juan > Marta", "Marta > Luisa"], anadir: { ficha: "Luisa", elegida: "Juan", tipo: "pareja" } }, ["parentesco"]),
    caso("dos hermanas", { filiaciones: ["Juan > Luisa", "Juan > Eva"], anadir: { ficha: "Luisa", elegida: "Eva", tipo: "pareja" } }),
    caso("repetida antes que el parentesco", { filiaciones: ["Juan > Marta"], parejas: [juanYMarta], anadir: aMarta("pareja") }, ["pareja_repetida"]),
  ];
}

/** Las fechas de Juan y las de Marta, emparejados sin fechas de la relación. */
const enVida = (nombre: string, juan: string, marta: string, motivos: readonly string[] = []) =>
  caso(nombre, { fechas: { Juan: { defuncion: juan }, Marta: { nacimiento: marta } }, anadir: aMarta("pareja") }, motivos);

function casosDeCoincidirEnVida(): CasoParejas[] {
  return [
    enVida("la elegida nació después de morir la persona de la ficha", "1850", "1867", ["no_coincidieron"]),
    caso("la persona de la ficha nació después de morir la elegida", { fechas: { Juan: { nacimiento: "1867" }, Marta: { defuncion: "1850" } }, anadir: aMarta("pareja") }, ["no_coincidieron"]),
    enVida("pudieron coincidir con fechas parciales", "1867", "1867-03"),
    enVida("murió el día en que nació", "1867-03-12", "1867-03-12"),
    enVida("sin defunción", "", "1867"),
    enVida("sin nacimiento", "1850", ""),
    enVida("un mes de diferencia basta", "1900-03", "1900-04", ["no_coincidieron"]),
    caso("aunque las fechas de la relación encajen por separado", { fechas: { Juan: { defuncion: "1900-03" }, Marta: { nacimiento: "1900-04" } }, anadir: aMarta("pareja", "1900", "1900") }, ["no_coincidieron"]),
    caso("el parentesco antes que coincidir en vida", { fechas: { Juan: { defuncion: "1850" }, Marta: { nacimiento: "1867" } }, filiaciones: ["Juan > Marta"], anadir: aMarta("pareja") }, ["parentesco"]),
  ];
}

function casosDeCampos(): CasoParejas[] {
  return [
    caso("un inicio que no es una fecha", { anadir: aMarta("casados", "1890-13") }, ["inicio.no_valida"]),
    caso("un fin posterior a hoy", { anadir: aMarta("casados", undefined, "2999") }, ["fin.futura"]),
    caso("un inicio de este año", { anadir: aMarta("casados", "2026-12") }),
    caso("sin tipo", { anadir: aMarta("") }, ["tipo.no_admitido"]),
    caso("un tipo que no existe", { anadir: aMarta("amigos") }, ["tipo.no_admitido"]),
    caso("un fin anterior al inicio", { anadir: aMarta("separados", "1900", "1899") }, ["fin.anterior_al_inicio"]),
    caso("el fin pudo ser después del inicio", { anadir: aMarta("separados", "1900-05", "1900") }),
    caso("inicio y fin el mismo día", { anadir: aMarta("separados", "1900-05-12", "1900-05-12") }),
    caso("con espacios alrededor y solo espacios", { anadir: aMarta("separados", " 1890 ", "   ") }),
    caso("sin inicio y con fin", { anadir: aMarta("pareja", undefined, "1900") }),
    caso("un fin futuro y anterior al inicio", { anadir: aMarta("casados", "2999", "2998") }, ["inicio.futura", "fin.futura"]),
  ];
}

const conFechas = (
  nombre: string,
  fechas: CasoParejas["fechas"],
  [inicio, fin]: [string?, string?],
  motivos: readonly string[] = [],
  nombrados?: Record<string, string>,
) => caso(nombre, { fechas, anadir: aMarta("casados", inicio, fin) }, motivos, nombrados);

function casosDeEncaje(): CasoParejas[] {
  const martaNaceEn1890 = { Marta: { nacimiento: "1890" } };
  return [
    conFechas("un inicio anterior a un nacimiento", martaNaceEn1890, ["1889"], ["inicio.antes_de_nacer"], { inicio: "Marta" }),
    conFechas("un fin posterior a una defunción", { Juan: { defuncion: "1900-03" } }, ["1890", "1900-04"], ["fin.tras_morir"], { fin: "Juan" }),
    conFechas("inicio y fin tras una defunción, a la vez", { Juan: { defuncion: "1900-03" } }, ["1901", "1902"], ["inicio.tras_morir", "fin.tras_morir"], { inicio: "Juan", fin: "Juan" }),
    conFechas("un fin anterior a un nacimiento", martaNaceEn1890, [undefined, "1889"], ["fin.antes_de_nacer"], { fin: "Marta" }),
    conFechas("el año de la defunción encaja", { Juan: { defuncion: "1900-03" } }, ["1890", "1900"]),
    conFechas("no hay edad mínima", martaNaceEn1890, ["1891"]),
    conFechas("con dos nacimientos, nombra a la primera de la lista", { Juan: { nacimiento: "1890" }, Marta: { nacimiento: "1890" } }, ["1889"], ["inicio.antes_de_nacer"], { inicio: "Marta" }),
    conFechas("antes que no encajar, no poder ser anterior al inicio", martaNaceEn1890, ["1888", "1887"], ["inicio.antes_de_nacer", "fin.anterior_al_inicio"], { inicio: "Marta" }),
    conFechas("antes que no encajar, ser futura", { Juan: { defuncion: "1900" } }, [undefined, "2999"], ["fin.futura"]),
  ];
}

/** RF-33: primero las personas; si no fallan, todos los campos a la vez. */
function casosDeOrden(): CasoParejas[] {
  const noCoinciden = { Juan: { defuncion: "1850" }, Marta: { nacimiento: "1867" } };
  return [
    caso("tres campos a la vez", { anadir: aMarta("", "1890-13", "2999") }, ["tipo.no_admitido", "inicio.no_valida", "fin.futura"]),
    caso("no coincidir en vida antes que los campos", { fechas: noCoinciden, anadir: aMarta("", "1890-13") }, ["no_coincidieron"]),
    caso("repetida, sin mirar las fechas", { parejas: [juanYMarta], anadir: aMarta("casados", "1890-13") }, ["pareja_repetida"]),
  ];
}

/** RF-46: sin nadie elegido no hay fichas con las que comparar. */
function casosSinElegida(): CasoParejas[] {
  const sinElegida = (tipo: string, inicio?: string, fin?: string) => ({ ficha: "Juan", tipo, inicio, fin });
  return [
    caso("sin elegir nada", { anadir: sinElegida("") }, ["persona.sin_elegir", "tipo.no_admitido"]),
    caso("sin elegida, también el orden de las fechas", { anadir: sinElegida("casados", "1900", "1899") }, ["persona.sin_elegir", "fin.anterior_al_inicio"]),
    caso("sin elegida, no se compara con la ficha abierta", { fechas: { Juan: { nacimiento: "1890" } }, anadir: sinElegida("casados", "1889") }, ["persona.sin_elegir"]),
  ];
}

/** El nombre y los apellidos con los que se guarda cada persona de un caso. */
export function rotuloDe(clave: string, rotulos: Rotulos = {}) {
  return { nombre: clave, apellidos: APELLIDOS[clave]!, ...rotulos[clave] };
}

/** Los dos nacieron en 1890 y el inicio es anterior: fallan los dos y decide la lista. */
const antesDeNacerLosDos = (nombre: string, rotulos: Rotulos, primera: string, ficha = "Juan") =>
  caso(
    nombre,
    {
      rotulos,
      fechas: { Juan: { nacimiento: "1890" }, Marta: { nacimiento: "1890" } },
      anadir: { ficha, elegida: ficha === "Juan" ? "Marta" : "Juan", tipo: "casados", inicio: "1889" },
    },
    ["inicio.antes_de_nacer"],
    { inicio: primera },
  );

/** La lista no distingue tildes ni mayúsculas, pero sí la ñ (001/RF-22): las dos capas nombran a la misma persona. */
function casosDeAlfabeto(): CasoParejas[] {
  const apellidos = (juan: string, marta: string): Rotulos => ({ Juan: { apellidos: juan }, Marta: { apellidos: marta } });
  return [
    antesDeNacerLosDos("una tilde en los apellidos no decide: decide el nombre", apellidos("Gómez", "Gomez"), "Juan"),
    antesDeNacerLosDos("una mayúscula en los apellidos no decide: decide el nombre", apellidos("Gomez", "gomez"), "Juan"),
    antesDeNacerLosDos("la ñ va detrás de la n", apellidos("Peña", "Pena"), "Marta"),
    caso(
      "una tilde en el nombre no decide: decide el nacimiento",
      {
        rotulos: { Juan: { nombre: "Álex", apellidos: "Gil" }, Marta: { nombre: "Alex", apellidos: "Gil" } },
        fechas: { Juan: { nacimiento: "1890" }, Marta: { nacimiento: "1891" } },
        anadir: aMarta("casados", "1889"),
      },
      ["inicio.antes_de_nacer"],
      { inicio: "Juan" },
    ),
    antesDeNacerLosDos(
      "iguales para la lista, la que se guardó antes, aunque la ficha abierta sea la otra",
      { Juan: { nombre: "Ana", apellidos: "Gómez" }, Marta: { nombre: "Ana", apellidos: "Gomez" } },
      "Juan",
      "Marta",
    ),
  ];
}

export const CASOS_DE_PAREJAS: CasoParejas[] = [
  ...casosDePersonas(),
  ...casosDeTerceros(),
  ...casosDeParentesco(),
  ...casosDeCoincidirEnVida(),
  ...casosDeCampos(),
  ...casosDeEncaje(),
  ...casosDeOrden(),
  ...casosSinElegida(),
  ...casosDeAlfabeto(),
];

type Relacion = { tipo: string; inicio?: string; fin?: string };

/** Juan cambia, desde su ficha, la pareja que forma con Marta (RF-20). */
export type CasoCambio = {
  caso: string;
  fechas?: CasoParejas["fechas"];
  antes: Relacion;
  cambio: Relacion;
  /** `guardada` es cómo queda. Los motivos y los nombres, como en `CasoParejas`. */
  resultado: { guardada: Relacion } | { rechazada: readonly string[]; nombrados?: Record<string, string> };
};

const separados = { tipo: "separados", inicio: "1890", fin: "1900" };

export const CASOS_DE_CAMBIOS: CasoCambio[] = [
  { caso: "solo el tipo: las fechas no cambian", antes: separados, cambio: { ...separados, tipo: "casados" }, resultado: { guardada: { ...separados, tipo: "casados" } } },
  { caso: "borrar el fin", antes: separados, cambio: { tipo: "separados", inicio: "1890", fin: "" }, resultado: { guardada: { tipo: "separados", inicio: "1890" } } },
  { caso: "poner las dos fechas", antes: { tipo: "pareja" }, cambio: { tipo: "casados", inicio: "1890-05", fin: "1900" }, resultado: { guardada: { tipo: "casados", inicio: "1890-05", fin: "1900" } } },
  { caso: "borrar el inicio y cambiar el fin, con espacios", antes: separados, cambio: { tipo: "separados", inicio: "  ", fin: " 1901 " }, resultado: { guardada: { tipo: "separados", fin: "1901" } } },
  { caso: "un inicio posterior al fin no se guarda", antes: separados, cambio: { ...separados, inicio: "1901" }, resultado: { rechazada: ["fin.anterior_al_inicio"] } },
  { caso: "tres campos que fallan, a la vez", antes: separados, cambio: { tipo: "", inicio: "1890-13", fin: "2999" }, resultado: { rechazada: ["tipo.no_admitido", "inicio.no_valida", "fin.futura"] } },
  { caso: "un inicio anterior a un nacimiento", fechas: { Marta: { nacimiento: "1890" } }, antes: separados, cambio: { ...separados, inicio: "1889" }, resultado: { rechazada: ["inicio.antes_de_nacer"], nombrados: { inicio: "Marta" } } },
  { caso: "las dos fechas tras una defunción", fechas: { Juan: { defuncion: "1900-03" } }, antes: separados, cambio: { tipo: "casados", inicio: "1901", fin: "1902" }, resultado: { rechazada: ["inicio.tras_morir", "fin.tras_morir"], nombrados: { inicio: "Juan", fin: "Juan" } } },
  { caso: "las fechas de quien no es de la pareja no cuentan", fechas: { Eva: { nacimiento: "1950" } }, antes: separados, cambio: separados, resultado: { guardada: separados } },
];

/** Se guarda la ficha de `editar`, que ya tiene las parejas de partida, con esas fechas (RF-19, RF-38 y RF-45). */
export type CasoFicha = {
  caso: string;
  rotulos?: Rotulos;
  fechas?: CasoParejas["fechas"];
  filiaciones?: CasoParejas["filiaciones"];
  parejas: NonNullable<CasoParejas["parejas"]>;
  editar: string;
  nombre?: string;
  nacimiento?: string;
  defuncion?: string;
  /** La aplicación da todos los campos que fallan y Postgres uno de ellos. `nombrados` es a quién nombra cada campo. */
  resultado: "guardado" | { rechazada: readonly string[]; nombrados?: Record<string, string> };
};

const deJuan = (
  nombre: string,
  resto: Omit<CasoFicha, "caso" | "editar" | "resultado">,
  motivos: readonly string[] = [],
  nombrados?: Record<string, string>,
): CasoFicha => ({
  caso: nombre,
  editar: "Juan",
  ...resto,
  resultado: motivos.length ? { rechazada: motivos, ...(nombrados && { nombrados }) } : "guardado",
});

const nacidoEn1867 = { Juan: { nacimiento: "1867" } };

/** Marta va antes que Eva en la lista (001/RF-22). */
function casosDeVariasParejas(): CasoFicha[] {
  const conMarta = { entre: ["Juan", "Marta"] as [string, string], tipo: "casados", inicio: "1890" };
  const conEva = { entre: ["Eva", "Juan"] as [string, string], tipo: "separados", inicio: "1880", fin: "1950" };
  return [
    deJuan(
      "un error en cada campo, cada uno por una pareja",
      { parejas: [conMarta, { ...conEva, inicio: undefined }], nacimiento: "1891", defuncion: "1940" },
      ["nacimiento.tras_inicio", "defuncion.antes_del_fin"],
      { nacimiento: "Marta", defuncion: "Eva" },
    ),
    deJuan(
      "con dos motivos en un campo, el de la primera pareja de la lista",
      { parejas: [conEva, conMarta], nacimiento: "1891" },
      ["nacimiento.tras_inicio"],
      { nacimiento: "Marta" },
    ),
    deJuan(
      "en una pareja, antes el inicio que el fin",
      { parejas: [{ ...conMarta, fin: "1890" }], nacimiento: "1891" },
      ["nacimiento.tras_inicio"],
      { nacimiento: "Marta" },
    ),
    deJuan(
      "antes no coincidir en vida que no encajar con la relación",
      { fechas: { Marta: { defuncion: "1900" } }, parejas: [conMarta], nacimiento: "1901" },
      ["nacimiento.tras_morir_pareja"],
      { nacimiento: "Marta" },
    ),
    deJuan(
      "no coincidir en vida con una pareja posterior va antes que la relación con la primera",
      { fechas: { Eva: { defuncion: "1900" } }, parejas: [conMarta, { ...conEva, fin: undefined }], nacimiento: "1901" },
      ["nacimiento.tras_morir_pareja"],
      { nacimiento: "Eva" },
    ),
    deJuan(
      "con dos parejas que no coincidieron, nombra a la primera",
      { fechas: { Eva: { defuncion: "1850" }, Marta: { defuncion: "1850" } }, parejas: [conEva, conMarta], nacimiento: "1901" },
      ["nacimiento.tras_morir_pareja"],
      { nacimiento: "Marta" },
    ),
    deJuan(
      "los 12 años van antes que las parejas",
      { fechas: { Luisa: { nacimiento: "1880" } }, filiaciones: ["Luisa > Juan"], parejas: [conMarta], nacimiento: "1891" },
      ["edad_minima"],
    ),
    deJuan(
      "los 12 años en el nacimiento y una pareja en la defunción, a la vez",
      {
        fechas: { Luisa: { nacimiento: "1880" } },
        filiaciones: ["Luisa > Juan"],
        parejas: [{ ...conMarta, inicio: "1900" }],
        nacimiento: "1891",
        defuncion: "1899",
      },
      ["edad_minima", "defuncion.antes_del_inicio"],
      { defuncion: "Marta" },
    ),
    deJuan(
      "una defunción anterior al nacimiento propio va antes que la pareja",
      { parejas: [conMarta], nacimiento: "1889", defuncion: "1888" },
      ["defuncion.anterior_al_nacimiento"],
    ),
    deJuan(
      "una fecha no válida no se compara, y la otra sí",
      { parejas: [conMarta], nacimiento: "1891-13", defuncion: "1889" },
      ["nacimiento.no_valida", "defuncion.antes_del_inicio"],
      { defuncion: "Marta" },
    ),
    deJuan("una fecha futura no se compara", { parejas: [conMarta], defuncion: "2999", nacimiento: "2998" }, [
      "nacimiento.futura",
      "defuncion.futura",
    ]),
    deJuan(
      "sin nombre, también se muestran los motivos de las parejas",
      { parejas: [conMarta], nombre: " ", nacimiento: "1891" },
      ["nombre.obligatorio", "nacimiento.tras_inicio"],
      { nacimiento: "Marta" },
    ),
  ];
}

/** Juan con Marta y con Eva, y las dos parejas dan el mismo motivo: nombra a la primera de la lista (001/RF-22). */
function casosDeFichaYAlfabeto(): CasoFicha[] {
  const parejas = [
    { entre: ["Juan", "Marta"] as [string, string], tipo: "casados", inicio: "1890" },
    { entre: ["Eva", "Juan"] as [string, string], tipo: "separados", inicio: "1890" },
  ];
  return [
    deJuan(
      "una tilde en los apellidos de dos parejas no decide: decide el nombre",
      { rotulos: { Eva: { apellidos: "Gómez" }, Marta: { apellidos: "Gomez" } }, parejas, nacimiento: "1891" },
      ["nacimiento.tras_inicio"],
      { nacimiento: "Eva" },
    ),
    deJuan(
      "una tilde en el nombre de dos parejas no decide: decide el nacimiento",
      {
        rotulos: { Eva: { nombre: "Álex", apellidos: "Gil" }, Marta: { nombre: "Alex", apellidos: "Gil" } },
        fechas: { Eva: { nacimiento: "1860", defuncion: "1880" }, Marta: { nacimiento: "1861", defuncion: "1880" } },
        parejas: parejas.map((pareja) => ({ ...pareja, inicio: undefined })),
        nacimiento: "1891",
      },
      ["nacimiento.tras_morir_pareja"],
      { nacimiento: "Eva" },
    ),
  ];
}

export const CASOS_DE_FICHAS: CasoFicha[] = [
  deJuan(
    "un nacimiento posterior al inicio no guarda nada, tampoco el nombre",
    { fechas: nacidoEn1867, parejas: [juanYMarta], nombre: "Joan", nacimiento: "1891" },
    ["nacimiento.tras_inicio"],
    { nacimiento: "Marta" },
  ),
  deJuan(
    "un nacimiento posterior al fin",
    { parejas: [{ entre: ["Juan", "Marta"], tipo: "separados", fin: "1890" }], nacimiento: "1891" },
    ["nacimiento.tras_fin"],
    { nacimiento: "Marta" },
  ),
  deJuan(
    "una defunción anterior al inicio",
    { parejas: [juanYMarta], defuncion: "1889" },
    ["defuncion.antes_del_inicio"],
    { defuncion: "Marta" },
  ),
  deJuan(
    "una defunción anterior al fin, siendo Juan la otra persona de la pareja",
    { parejas: [{ entre: ["Marta", "Juan"], tipo: "separados", fin: "1900" }], defuncion: "1899" },
    ["defuncion.antes_del_fin"],
    { defuncion: "Marta" },
  ),
  deJuan("una pareja sin fechas no impide cambiar el nacimiento", { parejas: [{ entre: ["Juan", "Marta"], tipo: "casados" }], nacimiento: "1891" }),
  deJuan("el año del inicio pudo ser después de nacer", { parejas: [juanYMarta], nacimiento: "1890-05", defuncion: "1890" }),
  deJuan("las fechas de las parejas de otros no cuentan", { parejas: [{ entre: ["Marta", "Eva"], tipo: "casados", inicio: "1890" }], nacimiento: "1891" }),
  deJuan(
    "una defunción anterior al nacimiento de su pareja",
    { fechas: { Marta: { nacimiento: "1867" } }, parejas: [{ entre: ["Juan", "Marta"], tipo: "pareja" }], defuncion: "1850" },
    ["defuncion.antes_de_nacer_pareja"],
    { defuncion: "Marta" },
  ),
  {
    caso: "un nacimiento posterior a la defunción de su pareja",
    fechas: { Juan: { defuncion: "1900" } },
    parejas: [{ entre: ["Juan", "Marta"], tipo: "pareja" }],
    editar: "Marta",
    nacimiento: "1901",
    resultado: { rechazada: ["nacimiento.tras_morir_pareja"], nombrados: { nacimiento: "Juan" } },
  },
  deJuan("el año de la defunción de su pareja vale como nacimiento", {
    fechas: { Marta: { defuncion: "1867-03" } },
    parejas: [{ entre: ["Juan", "Marta"], tipo: "pareja" }],
    nacimiento: "1867",
  }),
  deJuan("una fecha con espacios alrededor se compara ya recortada", { parejas: [juanYMarta], defuncion: " 1889 " }, ["defuncion.antes_del_inicio"], {
    defuncion: "Marta",
  }),
  ...casosDeVariasParejas(),
  ...casosDeFichaYAlfabeto(),
];
