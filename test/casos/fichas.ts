// Reglas de las fichas (spec 001: RF-4, RF-5, RF-19 a RF-21 y RF-23; spec 002: RF-40 y RF-52). Solo datos:
// los recorren el dominio (test/unit) y Postgres (test/integration/bd) y los dos deben dar lo mismo (RNF-2).

type Datos = { nombre: string; apellidos: string; nacimiento: string; defuncion: string };

/** Lo que queda guardado: recortado, y sin fecha es `null`. */
type Guardada = { nombre: string; apellidos: string; nacimiento: string | null; defuncion: string | null };

export type CasoFicha = {
  caso: string;
  /** Cuántas fichas tiene ya el árbol, aparte de `actual`. */
  fichas?: number;
  /** La ficha que se edita; si falta, es un alta. */
  actual?: Datos;
  entrada: Datos;
  /** La aplicación da todos los motivos, como «campo.motivo»; Postgres, uno de ellos. */
  resultado: { guardada: Guardada } | { rechazada: readonly string[] };
};

const ficha = (datos: Partial<Datos>): Datos => ({ nombre: "Ana", apellidos: "", nacimiento: "", defuncion: "", ...datos });

const guardada = (datos: Partial<Guardada>): CasoFicha["resultado"] => ({
  guardada: { nombre: "Ana", apellidos: "", nacimiento: null, defuncion: null, ...datos },
});

const rechazada = (...motivos: string[]): CasoFicha["resultado"] => ({ rechazada: motivos });

/** Todo lo que quita `trim()` de JavaScript. */
const ESPACIOS = Array.from({ length: 0x10000 }, (_, codigo) => String.fromCharCode(codigo))
  .filter((caracter) => caracter.trim() === "")
  .join("");

/** Alta de una ficha con solo estos datos, además del nombre. */
function alta(caso: string, datos: Partial<Datos>, resultado: CasoFicha["resultado"]): CasoFicha {
  return { caso, entrada: ficha(datos), resultado };
}

const seGuarda = (campo: "nacimiento" | "defuncion", fecha: string) =>
  alta(`se guarda ${campo} «${fecha}»`, { [campo]: fecha }, guardada({ [campo]: fecha }));

const noSeGuarda = (campo: "nacimiento" | "defuncion", fecha: string, motivo: string) =>
  alta(`no se guarda ${campo} «${fecha}»: ${motivo}`, { [campo]: fecha }, rechazada(`${campo}.${motivo}`));

function casosDeTexto(): CasoFicha[] {
  const emojis = "🌳".repeat(100);
  return [
    alta("solo el nombre", {}, guardada({})),
    ...(["nombre", "apellidos"] as const).flatMap((campo) => [
      alta(`100 letras en ${campo}`, { [campo]: "ñ".repeat(100) }, guardada({ [campo]: "ñ".repeat(100) })),
      alta(`101 letras en ${campo}`, { [campo]: "ñ".repeat(101) }, rechazada(`${campo}.demasiado_largo`)),
      alta(`100 emojis en ${campo}`, { [campo]: emojis }, guardada({ [campo]: emojis })),
      alta(`101 emojis en ${campo}`, { [campo]: `${emojis}🌳` }, rechazada(`${campo}.demasiado_largo`)),
    ]),
    alta("nombre vacío", { nombre: "" }, rechazada("nombre.obligatorio")),
    alta("nombre de solo espacios", { nombre: "   " }, rechazada("nombre.obligatorio")),
    alta("espacios en los extremos", { nombre: " Ana ", nacimiento: " 1867 " }, guardada({ nacimiento: "1867" })),
    alta("nacimiento de solo espacios", { nacimiento: "   " }, guardada({})),
    alta(
      "cualquier espacio en blanco en los extremos de todos los campos",
      {
        nombre: `${ESPACIOS}Ana${ESPACIOS}`,
        apellidos: `\tRobles  Vega\u00a0`,
        nacimiento: `${ESPACIOS}1867${ESPACIOS}`,
        defuncion: ESPACIOS,
      },
      guardada({ apellidos: "Robles  Vega", nacimiento: "1867" }),
    ),
    alta("100 caracteres tras recortar", { nombre: ` ${"a".repeat(100)} ` }, guardada({ nombre: "a".repeat(100) })),
  ];
}

function casosDeFechas(): CasoFicha[] {
  return [
    ...["1867", "1867-03", "1867-03-12", "1868-02-29", "2000-02-29", "0001"].map((fecha) => seGuarda("nacimiento", fecha)),
    ...["1867-13", "1867-00", "1867-02-29", "1900-02-29", "1867-04-31", "1867-01-00", "0000", "marzo 1867", "1867-3", "１８６７"].map(
      (fecha) => noSeGuarda("nacimiento", fecha, "no_valida"),
    ),
    noSeGuarda("defuncion", "1867-13", "no_valida"),
  ];
}

function casosDeDefuncion(): CasoFicha[] {
  const caso = (nacimiento: string, defuncion: string, resultado: CasoFicha["resultado"]) =>
    alta(`nacimiento «${nacimiento}» y defunción «${defuncion}»`, { nacimiento, defuncion }, resultado);
  const anterior = rechazada("defuncion.anterior_al_nacimiento");
  const admitida = (nacimiento: string, defuncion: string) => caso(nacimiento, defuncion, guardada({ nacimiento, defuncion }));

  return [
    caso("1867", "1866", anterior),
    caso("1867-03", "1867-02", anterior),
    caso("1867-03-12", "1867-03-11", anterior),
    admitida("1867", "1867"),
    admitida("1867-03-12", "1867"),
    admitida("1867-03-12", "1867-03-12"),
    caso("1867-13", "1800", rechazada("nacimiento.no_valida")),
    caso("1950", "marzo 1867", rechazada("defuncion.no_valida")),
  ];
}

/** Con `hoy` como AAAA-MM-DD: el día, el mes y el año en curso se admiten; lo que viene después, no. */
function casosDeFuturo(hoy: string): CasoFicha[] {
  const [anio, mes] = hoy.split("-");
  const diaDeManana = new Date(`${hoy}T12:00:00Z`);
  diaDeManana.setUTCDate(diaDeManana.getUTCDate() + 1);
  const manana = diaDeManana.toISOString().slice(0, "AAAA-MM-DD".length);
  const elAnioQueViene = String(Number(anio) + 1);

  return [
    ...[anio!, `${anio}-${mes}`, hoy].map((fecha) => seGuarda("nacimiento", fecha)),
    noSeGuarda("nacimiento", manana, "futura"),
    noSeGuarda("nacimiento", elAnioQueViene, "futura"),
    noSeGuarda("defuncion", `${elAnioQueViene}-01`, "futura"),
    alta(
      "futura antes que anterior al nacimiento",
      { nacimiento: String(Number(anio) + 2), defuncion: elAnioQueViene },
      rechazada("nacimiento.futura", "defuncion.futura"),
    ),
    alta(
      "nacimiento futuro y defunción anterior a él",
      { nacimiento: elAnioQueViene, defuncion: "1900" },
      rechazada("nacimiento.futura", "defuncion.anterior_al_nacimiento"),
    ),
    alta(
      "tres campos con error",
      { nombre: "", nacimiento: "1867-13", defuncion: elAnioQueViene },
      rechazada("nombre.obligatorio", "nacimiento.no_valida", "defuncion.futura"),
    ),
  ];
}

function casosDeEdicion(): CasoFicha[] {
  const actual = ficha({ apellidos: "Robles", nacimiento: "1867" });
  return [
    {
      caso: "editar solo el nombre conserva el resto",
      actual,
      entrada: { ...actual, nombre: " Anna " },
      resultado: guardada({ nombre: "Anna", apellidos: "Robles", nacimiento: "1867" }),
    },
    { caso: "editar y vaciar el nombre", actual, entrada: { ...actual, nombre: " " }, resultado: rechazada("nombre.obligatorio") },
    {
      caso: "editar con una defunción anterior",
      actual,
      entrada: { ...actual, defuncion: "1866" },
      resultado: rechazada("defuncion.anterior_al_nacimiento"),
    },
    { caso: "editar y borrar el nacimiento", actual, entrada: { ...actual, nacimiento: "" }, resultado: guardada({ apellidos: "Robles" }) },
  ];
}

function casosDeLimite(): CasoFicha[] {
  const actual = ficha({});
  return [
    { caso: "la ficha 500", fichas: 499, entrada: ficha({ nombre: "Eva" }), resultado: guardada({ nombre: "Eva" }) },
    { caso: "la ficha 501", fichas: 500, entrada: ficha({ nombre: "Eva" }), resultado: rechazada("limite_de_fichas") },
    {
      caso: "con 500 fichas, los datos no válidos se dicen antes que el límite",
      fichas: 500,
      entrada: ficha({ nombre: "" }),
      resultado: rechazada("nombre.obligatorio"),
    },
    { caso: "con 500 fichas se sigue editando", fichas: 499, actual, entrada: { ...actual, nombre: "Anna" }, resultado: guardada({ nombre: "Anna" }) },
  ];
}

export function casosDeFichas(hoy: string): readonly CasoFicha[] {
  return [...casosDeTexto(), ...casosDeFechas(), ...casosDeDefuncion(), ...casosDeFuturo(hoy), ...casosDeEdicion(), ...casosDeLimite()];
}
