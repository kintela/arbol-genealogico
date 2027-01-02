import { createHash } from "node:crypto";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, statSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { ejecutar } from "../../../../scripts/importar-excel/principal.ts";
import { empaquetar, partesDelExcel, type ExcelFicticio } from "../../../utils/excel-ficticio.ts";

const EXCEL: ExcelFicticio = {
  separador: 8,
  fichas: [
    { en: [3, 12], parrafos: ["Juan Robles", "n/.12-03-67"] },
    { en: [3, 20], parrafos: ["Marta Gil", "n/.2090", "+/."] },
  ],
  recuadros: [[5, 30]],
  celdas: [{ ref: "D25", valor: "Pedro Soler" }],
  listado: [{ nombre: "Juan", apellidos: "Robles", nacimiento: "12-03-67", en: [3, 12] }],
};
const DATOS = /Juan|Robles|Marta|Gil|Pedro|Soler|12-03|1867/;

let base: string;
let repositorio: string;
let privada: string;
let salida: string[];

beforeEach(() => {
  base = mkdtempSync(path.join(tmpdir(), "principal-"));
  repositorio = path.join(base, "repo");
  privada = path.join(base, "privada");
  mkdirSync(repositorio);
  salida = [];
});
afterEach(() => rmSync(base, { recursive: true, force: true }));

const terminal: { interactivo: boolean; respuestas: string[]; preguntas: string[]; alPreguntar: () => void } = {
  interactivo: true,
  respuestas: [],
  preguntas: [],
  alPreguntar: () => {},
};
beforeEach(() => Object.assign(terminal, { interactivo: true, respuestas: [], preguntas: [], alPreguntar: () => {} }));

const lanzar = (...argumentos: string[]) =>
  ejecutar(argumentos, {
    repositorio,
    escribir: (linea) => salida.push(linea),
    interactivo: terminal.interactivo,
    preguntar: (pregunta) => {
      terminal.preguntas.push(pregunta);
      terminal.alPreguntar();
      return terminal.respuestas.shift() ?? "";
    },
    preguntarSecreto: () => "",
  });
const excel = () => empaquetar(partesDelExcel(EXCEL), base);
const informeEn = (carpeta: string) => path.join(carpeta, "informe.html");

describe("informe", () => {
  it("genera el informe en la carpeta privada, solo para el usuario, sin tocar el Excel (RF-1)", () => {
    const ruta = excel();
    const antes = readFileSync(ruta);
    expect(lanzar("informe", ruta, privada)).toBe(0);
    expect(readFileSync(informeEn(privada), "utf8")).toContain("Juan Robles");
    expect(statSync(informeEn(privada)).mode & 0o777).toBe(0o600);
    expect(statSync(privada).mode & 0o777).toBe(0o700);
    expect(readFileSync(ruta).equals(antes)).toBe(true);
  });

  it("la terminal da recuentos, sin nombres ni fechas (RF-28)", () => {
    lanzar("informe", excel(), privada);
    expect(salida).toEqual([
      "Informe generado: informe.html, en la carpeta privada.",
      "2 fichas con texto (0 de la leyenda), 1 recuadros vacíos, 1 de 1 filas del listado unidas a su ficha.",
      "1 duda de fecha",
      "1 duda de ficha que solo está en el dibujo",
      "1 duda de texto sin clasificar",
      "1 duda por incumplir una regla",
      "1 avisos.",
      "Parejas: 0 claras y 0 dudosas; 0 líneas ignoradas por ir a un recuadro vacío; 0 anotaciones sin pareja asignada.",
      "Progenitores: 0 familias, 0 vínculos claros y 0 dudosos; 0 personas escritas en celdas.",
      expect.stringMatching(/^Apellidos: 0 deducidos; \d+ sin deducir \(.+\); \d+ cortes de nombre\.$/),
      "Bloquean la carga: 1 (1 de ficha).",
      "Se cargarían 2 fichas, 0 progenitores y 0 parejas. Omitidos: 0 fichas, 0 progenitores y 0 parejas.",
      "Pendientes: 4. Contéstalos en decisiones.txt, en la carpeta privada.",
      "Recuerda: la carpeta privada no debe estar sincronizada con la nube.",
    ]);
    expect(salida.join("\n")).not.toMatch(DATOS);
  });

  it("avisa si la carpeta parece sincronizada", () => {
    lanzar("informe", excel(), path.join(base, "Dropbox", "arbol"));
    expect(salida.at(-1)).toBe("Aviso: la carpeta parece sincronizada con la nube. Usa otra.");
  });

  it("al repetirlo, sustituye el informe sin seguir un enlace que haya en su sitio", () => {
    mkdirSync(privada);
    symlinkSync(path.join(repositorio, "fuga.html"), informeEn(privada));
    expect(lanzar("informe", excel(), privada)).toBe(0);
    expect(existsSync(path.join(repositorio, "fuga.html"))).toBe(false);
    expect(readFileSync(informeEn(privada), "utf8")).toContain("Juan");
  });

  it("con la carpeta en el repositorio, no escribe nada (RF-27)", () => {
    const dentro = path.join(repositorio, "privada");
    expect(lanzar("informe", excel(), dentro)).toBe(1);
    expect(existsSync(dentro)).toBe(false);
    expect(salida).toEqual(["La carpeta está dentro del repositorio."]);
  });

  it("un fichero que no es un Excel: dice qué falta, sin rutas ni informe", () => {
    const ruta = path.join(base, "Juan Robles.xlsx");
    writeFileSync(ruta, "no soy un zip");
    expect(lanzar("informe", ruta, privada)).toBe(1);
    expect(salida).toEqual(["El fichero no es un Excel."]);
    expect(existsSync(privada)).toBe(false);
  });

  it("un fallo inesperado solo enseña su código (RF-28)", () => {
    const ocupada = path.join(base, "Juan Robles");
    writeFileSync(ocupada, "");
    expect(lanzar("informe", excel(), ocupada)).toBe(1);
    expect(salida).toEqual(["Error inesperado (EEXIST)."]);
  });

  it.each([[[]], [["informe"]], [["informe", "a"]], [["otra", "a", "b"]]])("con %j explica el uso", (argumentos) => {
    expect(lanzar(...argumentos)).toBe(1);
    expect(salida).toEqual([
      'Uso: npm run excel -- <informe|aprobar> "<Excel>" "<carpeta privada>" | <cargar|comparar> "<carpeta privada>" [--produccion]',
    ]);
  });
});

const enPrivada = (nombre: string) => path.join(privada, nombre);
const decisiones = () => readFileSync(enPrivada("decisiones.txt"), "utf8");

/** Contesta todo: omite a Marta, cuya ficha no vale, y corrige o ignora lo demás. */
function contestar() {
  const texto = decisiones()
    .replace(/^(fecha:F2:nacimiento) =$/m, "$1 = 1867-03-12")
    .replace(/^(persona:C:\S+) =$/m, "$1 = omitir")
    .replace(/^(texto:\S+) =$/m, "$1 = ignorar");
  writeFileSync(enPrivada("decisiones.txt"), texto);
}

describe("decisiones.txt (RF-16)", () => {
  it("se crea con lo pendiente y solo para el usuario", () => {
    lanzar("informe", excel(), privada);
    expect(decisiones()).toMatch(/^excel = [0-9a-f]{64}$/m);
    expect(decisiones()).toMatch(/^fecha:F2:nacimiento =$/m);
    expect(statSync(enPrivada("decisiones.txt")).mode & 0o777).toBe(0o600);
  });

  it("al regenerar conserva lo escrito y lo aplica", () => {
    const ruta = excel();
    lanzar("informe", ruta, privada);
    contestar();
    const escrito = decisiones();
    salida = [];
    expect(lanzar("informe", ruta, privada)).toBe(0);
    expect(decisiones()).toBe(escrito);
    expect(salida).toContain("Pendientes: 0. Ejecuta «aprobar».");
    expect(salida).toContain("Nada bloquea la carga.");
  });

  it("una línea que no vale se dice con su número, sin datos, y no se aplica ninguna (RF-15)", () => {
    const ruta = excel();
    lanzar("informe", ruta, privada);
    contestar();
    writeFileSync(enPrivada("decisiones.txt"), `${decisiones()}ficha:F999 = Juan Robles\n`);
    salida = [];
    expect(lanzar("informe", ruta, privada)).toBe(0);
    expect(salida.join("\n")).toMatch(/decisiones\.txt, línea \d+: /);
    expect(salida).toContain("No se ha aplicado ninguna decisión.");
    expect(salida.join("\n")).not.toMatch(DATOS);
    expect(readFileSync(informeEn(privada), "utf8")).toContain("Líneas de decisiones.txt que no valen");
  });

  it("con el Excel cambiado se detiene, sin tocar las decisiones ni el informe", () => {
    lanzar("informe", excel(), privada);
    const antes = decisiones();
    const otro = empaquetar(partesDelExcel({ ...EXCEL, recuadros: [] }), mkdtempSync(path.join(base, "otro-")));
    salida = [];
    expect(lanzar("informe", otro, privada)).toBe(1);
    expect(salida[0]).toContain("El Excel no es el mismo");
    expect(decisiones()).toBe(antes);
  });
});

describe("aprobar (RF-17 y RF-18)", () => {
  const preparada = () => {
    const ruta = excel();
    lanzar("informe", ruta, privada);
    contestar();
    salida = [];
    return ruta;
  };
  const aprobacion = () => enPrivada("aprobacion.json");

  it("con dos preguntas guarda el contenido, solo para el usuario", () => {
    const ruta = preparada();
    terminal.respuestas = ["sí", "si"];
    expect(lanzar("aprobar", ruta, privada)).toBe(0);
    expect(terminal.preguntas).toEqual([
      "¿Aceptas en bloque los 0 vínculos claros? (sí/no) ",
      "¿Apruebas cargar este contenido? (sí/no) ",
    ]);
    expect(JSON.parse(readFileSync(aprobacion(), "utf8"))).toMatchObject({
      personas: [{ nombre: "Juan", apellidos: "Robles", nacimiento: "1867-03-12" }],
    });
    expect(statSync(aprobacion()).mode & 0o777).toBe(0o600);
    expect(salida.join("\n")).not.toMatch(DATOS);
  });

  it.each([[["no"]], [["sí", "no"]], [["sí", ""]]])("con las respuestas %j no se aprueba", (respuestas) => {
    const ruta = preparada();
    terminal.respuestas = [...respuestas];
    expect(lanzar("aprobar", ruta, privada)).toBe(1);
    expect(salida.at(-1)).toBe("No se ha aprobado nada.");
    expect(existsSync(aprobacion())).toBe(false);
  });

  it("sin terminal interactiva se rechaza sin preguntar nada", () => {
    const ruta = preparada();
    terminal.interactivo = false;
    expect(lanzar("aprobar", ruta, privada)).toBe(1);
    expect(salida).toEqual(["«aprobar» solo se puede ejecutar a mano, en una terminal."]);
    expect(terminal.preguntas).toEqual([]);
  });

  it("con decisiones pendientes se rechaza y dice cuántas faltan", () => {
    const ruta = excel();
    lanzar("informe", ruta, privada);
    salida = [];
    expect(lanzar("aprobar", ruta, privada)).toBe(1);
    expect(salida).toEqual(["Quedan 4 decisiones pendientes."]);
  });

  it.each([
    ["decisiones.txt", () => writeFileSync(enPrivada("decisiones.txt"), `${decisiones()}# otra nota\n`)],
    ["el Excel", (ruta: string) => writeFileSync(ruta, "otro")],
  ])("si %s cambia mientras se contesta, no aprueba", (_, cambiar) => {
    const ruta = preparada();
    terminal.respuestas = ["sí", "sí"];
    terminal.alPreguntar = () => cambiar(ruta);
    expect(lanzar("aprobar", ruta, privada)).toBe(1);
    expect(salida.at(-1)).toBe("decisiones.txt o el Excel han cambiado mientras aprobabas: no se ha aprobado nada.");
    expect(existsSync(aprobacion())).toBe(false);
  });

  it("guarda las huellas de decisiones.txt y del Excel, y dónde está el Excel", () => {
    const ruta = preparada();
    terminal.respuestas = ["sí", "sí"];
    lanzar("aprobar", ruta, privada);
    const huella = (fichero: string) => createHash("sha256").update(readFileSync(fichero)).digest("hex");
    expect(JSON.parse(readFileSync(aprobacion(), "utf8"))).toMatchObject({
      excel: huella(ruta),
      rutaDelExcel: realpathSync(ruta),
      decisiones: huella(enPrivada("decisiones.txt")),
    });
  });

  it("al regenerar, una aprobación que ya no vale se aparta", () => {
    const ruta = preparada();
    terminal.respuestas = ["sí", "sí"];
    lanzar("aprobar", ruta, privada);
    writeFileSync(enPrivada("decisiones.txt"), `${decisiones()}# otra nota\n`);
    salida = [];
    lanzar("informe", ruta, privada);
    expect(salida).toContain(
      "La aprobación guardada ya no vale y se ha apartado en aprobacion-caducada.json. Ha cambiado decisiones.txt: hay que aprobar otra vez.",
    );
    expect(existsSync(aprobacion())).toBe(false);
    expect(existsSync(enPrivada("aprobacion-caducada.json"))).toBe(true);
  });

  it("al regenerar, avisa si la aprobación ya no vale", () => {
    const ruta = preparada();
    terminal.respuestas = ["sí", "sí"];
    lanzar("aprobar", ruta, privada);
    salida = [];
    lanzar("informe", ruta, privada);
    expect(salida.join("\n")).not.toContain("aprobación");
    writeFileSync(enPrivada("decisiones.txt"), `${decisiones()}ficha:F2:apellidos = Soler\n`);
    lanzar("informe", ruta, privada);
    expect(salida).toContain(
      "La aprobación guardada ya no vale y se ha apartado en aprobacion-caducada.json. Ha cambiado el contenido: hay que aprobar otra vez.",
    );
  });
});
