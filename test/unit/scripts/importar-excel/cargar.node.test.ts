// `cargar` y `comparar` sin base de datos: `docker` es de mentira. Todos los datos son inventados.
import { mkdirSync, mkdtempSync, rmSync, statSync, utimesSync, writeFileSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ejecutar } from "../../../../scripts/importar-excel/principal.ts";
import { dejarAprobada } from "../../../utils/aprobacion-ficticia.ts";

let base: string;
let carpeta: string;
let salida: string[];

const lanzarDocker = vi.fn<(argumentos: readonly string[], opciones: { input: string; env: Record<string, string> }) => string>();

beforeEach(() => {
  base = mkdtempSync(path.join(tmpdir(), "cargar-"));
  carpeta = path.join(base, "privada");
  mkdirSync(carpeta);
  salida = [];
});
afterEach(() => rmSync(base, { recursive: true, force: true }));

// Lo que se contesta a cada pregunta; la cadena es la del panel, con su hueco para la contraseña
const CADENA = "postgresql://postgres.abcd:[YOUR-PASSWORD]@aws-0-eu.pooler.supabase.com:5432/postgres";
const CONTRASENA = "secreta-inventada";
const terminal = {
  interactivo: false,
  cadena: CADENA,
  nombre: "LosMartinez",
  preguntas: [] as string[],
  alPreguntar: () => {},
};
beforeEach(() =>
  Object.assign(terminal, { interactivo: false, cadena: CADENA, nombre: "LosMartinez", preguntas: [], alPreguntar: () => {} }),
);

function contestar(pregunta: string) {
  terminal.preguntas.push(pregunta);
  terminal.alPreguntar();
  if (pregunta.startsWith("Cadena")) return terminal.cadena;
  return pregunta.startsWith("Correo") ? "ana@example.com" : terminal.nombre;
}

const lanzar = (...argumentos: string[]) =>
  ejecutar(argumentos, {
    repositorio: path.join(base, "repo"),
    escribir: (linea) => salida.push(linea),
    interactivo: terminal.interactivo,
    preguntar: contestar,
    preguntarSecreto: (pregunta) => {
      terminal.preguntas.push(pregunta);
      return CONTRASENA;
    },
    lanzarDocker,
  });

const enCarpeta = (nombre: string) => path.join(carpeta, nombre);

const resultado = (orden: string, donde = carpeta) => ({
  codigo: lanzar(orden, donde),
  salida,
  llamadasADocker: lanzarDocker.mock.calls.length,
});
const rechazo = (mensaje: string) => ({ codigo: 1, salida: [mensaje], llamadasADocker: 0 });

describe.each(["cargar", "comparar"])("%s sin una aprobación que valga (RF-18)", (orden) => {
  it("sin aprobación", () => {
    expect(resultado(orden)).toEqual(rechazo("No hay ninguna aprobación en la carpeta: ejecuta «aprobar»."));
  });

  it.each([
    ["una fecha", /1867-03-12/, "1867-03-13"],
    ["el id de una persona", /"id": "[^"]+"/, '"id": "00000000-0000-4000-8000-000000000000"'],
    ["la huella de los vínculos claros", /"huellaDeClaros": "[^"]+"/, '"huellaDeClaros": "otra"'],
    ["la ruta del Excel", /ficticio\.xlsx/, "otro.xlsx"],
  ])("con %s retocada a mano", (_, buscado, puesto) => {
    dejarAprobada(carpeta);
    const retocada = readFileSync(enCarpeta("aprobacion.json"), "utf8").replace(buscado, puesto);
    writeFileSync(enCarpeta("aprobacion.json"), retocada);
    expect(resultado(orden)).toEqual(rechazo("aprobacion.json no es como lo dejó «aprobar»: ejecútalo otra vez."));
  });
});

describe("cargar con una aprobación que ya no vale (RF-16 y RF-18)", () => {
  const CAMBIADAS = rechazo("decisiones.txt ha cambiado después de aprobar: ejecuta «aprobar» otra vez.");
  beforeEach(() => dejarAprobada(carpeta));

  it("con otra cosa escrita en decisiones.txt, aunque conserve su fecha", () => {
    const { atime, mtime } = statSync(enCarpeta("decisiones.txt"));
    writeFileSync(enCarpeta("decisiones.txt"), `${readFileSync(enCarpeta("decisiones.txt"), "utf8")}ficha:F2 = omitir\n`);
    utimesSync(enCarpeta("decisiones.txt"), atime, mtime);
    expect(resultado("cargar")).toEqual(CAMBIADAS);
  });

  it("sin decisiones.txt", () => {
    rmSync(enCarpeta("decisiones.txt"));
    expect(resultado("cargar")).toEqual(CAMBIADAS);
  });

  it("con el Excel cambiado", () => {
    writeFileSync(enCarpeta("ficticio.xlsx"), "otro Excel");
    expect(resultado("cargar")).toEqual(rechazo("El Excel ha cambiado después de aprobar: ejecuta «aprobar» otra vez."));
  });

  it("sin el Excel", () => {
    rmSync(enCarpeta("ficticio.xlsx"));
    expect(resultado("cargar")).toEqual(
      rechazo("No se encuentra el Excel con el que se aprobó: ejecuta «aprobar» otra vez."),
    );
  });

  it("si cambia mientras se contesta, tampoco se carga", () => {
    terminal.interactivo = true;
    lanzarDocker.mockReturnValue(VACIO);
    terminal.alPreguntar = () => writeFileSync(enCarpeta("ficticio.xlsx"), "otro Excel");
    expect(lanzar("cargar", carpeta, "--produccion")).toBe(1);
    expect(salida.at(-1)).toBe("El Excel ha cambiado después de aprobar: ejecuta «aprobar» otra vez.");
    expect(lanzarDocker.mock.calls.filter(([, { input }]) => input.includes("insert into"))).toEqual([]);
  });

  it("con la carpeta dentro del repositorio (RF-27)", () => {
    const dentro = path.join(base, "repo", "privada");
    mkdirSync(dentro, { recursive: true });
    dejarAprobada(dentro);
    expect(resultado("cargar", dentro)).toEqual(rechazo("La carpeta está dentro del repositorio."));
  });
});

const VACIO = JSON.stringify({ arboles: 1, personas: [], progenitores: [], parejas: [] });

/** Lo que leería la base después de cargar lo aprobado. */
function guardadoDe({ personas, progenitores, parejas }: ReturnType<typeof dejarAprobada>) {
  const id = (ref: string) => personas.find((p) => p.ref === ref)!.id;
  return JSON.stringify({
    arboles: 1,
    personas,
    progenitores: progenitores.map((v) => ({ hijo_id: id(v.hijo), progenitor_id: id(v.progenitor) })),
    parejas: parejas.map(({ una, otra, ...datos }) => ({ persona_a_id: id(una), persona_b_id: id(otra), ...datos })),
  });
}

describe.each(["cargar", "comparar"])("%s --produccion (RF-23)", (orden) => {
  it("sin terminal interactiva se rechaza sin preguntar nada", () => {
    dejarAprobada(carpeta);
    expect(lanzar(orden, carpeta, "--produccion")).toBe(1);
    expect(salida).toEqual(["«--produccion» solo se puede usar a mano, en una terminal."]);
    expect(terminal.preguntas).toEqual([]);
    expect(lanzarDocker).not.toHaveBeenCalled();
  });
});

describe("cargar --produccion (RF-23)", () => {
  let aprobada: ReturnType<typeof dejarAprobada>;
  beforeEach(() => {
    aprobada = dejarAprobada(carpeta);
    terminal.interactivo = true;
    lanzarDocker.mockReturnValue(VACIO);
  });

  it("enseña destino y recuentos, y con otro nombre se cancela sin conectar", () => {
    terminal.nombre = "Martinez";
    expect(lanzar("cargar", carpeta, "--produccion")).toBe(1);
    expect(terminal.preguntas).toEqual([
      "Cadena de conexión «Session pooler» (sin la contraseña): ",
      "Contraseña de la base de datos: ",
      "Correo de la cuenta: ",
      "Escribe el nombre del árbol para cargar en producción: ",
    ]);
    expect(salida).toEqual([
      "Destino: PRODUCCIÓN, aws-0-eu.pooler.supabase.com.",
      "Se van a cargar 3 fichas, 2 progenitores y 1 parejas.",
      "Cancelado: no se ha cargado nada.",
    ]);
    expect(lanzarDocker).not.toHaveBeenCalled();
  });

  it("la contraseña y la conexión van por el entorno, nunca en los argumentos, y cifradas", () => {
    // Antes de cargar está vacío; después, la base devuelve lo aprobado
    lanzarDocker.mockReturnValueOnce(VACIO).mockReturnValueOnce("").mockReturnValueOnce(guardadoDe(aprobada));
    expect(lanzar("cargar", carpeta, "--produccion")).toBe(0);
    for (const [argumentos, { env }] of lanzarDocker.mock.calls) {
      expect(argumentos.join(" ")).not.toMatch(/secreta-inventada|pooler|abcd/);
      expect(argumentos).toContain("PGPASSWORD");
      expect(env).toEqual({
        PGHOST: "aws-0-eu.pooler.supabase.com",
        PGPORT: "5432",
        PGUSER: "postgres.abcd",
        PGDATABASE: "postgres",
        PGPASSWORD: CONTRASENA,
        PGSSLMODE: "require",
        PGCONNECT_TIMEOUT: "15",
      });
    }
    expect(salida.join("\n")).not.toMatch(/secreta-inventada|ana@|Juan|Robles/);
  });

  it("con una cadena que no es de PostgreSQL no conecta ni la repite", () => {
    terminal.cadena = "Juan Robles";
    expect(lanzar("cargar", carpeta, "--produccion")).toBe(1);
    expect(salida).toEqual(["La cadena de conexión no vale: copia la de «Session pooler» del panel."]);
    expect(lanzarDocker).not.toHaveBeenCalled();
  });

  it("no acepta una opción mal escrita: nunca carga en local por error", () => {
    expect(lanzar("cargar", carpeta, "--producion")).toBe(1);
    expect(salida[0]).toContain("Uso:");
    expect(lanzarDocker).not.toHaveBeenCalled();
  });
});

describe("conexión perdida (RF-24)", () => {
  const cortada = Object.assign(new Error("psql"), { status: 2, stderr: "server closed the connection unexpectedly" });
  const fallaEn = (llamada: number) => {
    let hechas = 0;
    lanzarDocker.mockImplementation(() => {
      hechas += 1;
      if (hechas === llamada) throw cortada;
      return VACIO;
    });
  };

  beforeEach(() => dejarAprobada(carpeta));

  it("antes de cargar, no se ha cargado nada", () => {
    fallaEn(1);
    expect(lanzar("cargar", carpeta)).toBe(1);
    expect(salida).toEqual(["No se ha podido leer la base de datos. No se ha cargado nada."]);
    expect(lanzarDocker).toHaveBeenCalledTimes(1);
    expect(readFileSync(enCarpeta("error-de-carga.txt"), "utf8")).toContain("server closed");
  });

  it("al cargar, no lo da por hecho ni por fallido y remite a comparar", () => {
    fallaEn(2);
    expect(lanzar("cargar", carpeta)).toBe(1);
    expect(salida).toEqual(["No se sabe si la carga ha terminado: ejecuta «comparar» para verlo."]);
  });

  it("al comparar después de cargar, remite a comparar", () => {
    fallaEn(3);
    expect(lanzar("cargar", carpeta)).toBe(1);
    expect(salida).toEqual(["Carga terminada.", "No se ha podido leer la base de datos. Ejecuta «comparar» para comprobarla."]);
  });
});
