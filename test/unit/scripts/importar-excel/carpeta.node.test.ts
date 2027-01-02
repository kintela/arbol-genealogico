import { mkdirSync, mkdtempSync, realpathSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { comprobarRutas, pareceSincronizada } from "../../../../scripts/importar-excel/carpeta.ts";

let base: string;
let repositorio: string;
let fuera: string;

beforeEach(() => {
  base = realpathSync(mkdtempSync(path.join(tmpdir(), "carpeta-")));
  repositorio = path.join(base, "repo");
  fuera = path.join(base, "fuera");
  mkdirSync(repositorio);
  mkdirSync(fuera);
  writeFileSync(path.join(fuera, "arbol.xlsx"), "");
  writeFileSync(path.join(repositorio, "arbol.xlsx"), "");
});
afterEach(() => rmSync(base, { recursive: true, force: true }));

describe("comprobarRutas (RF-27)", () => {
  const comprobar = (excel: string, carpeta: string) => () => comprobarRutas({ excel, carpeta, repositorio });

  it("admite un Excel y una carpeta de fuera del repositorio, aunque la carpeta no exista", () => {
    const carpeta = path.join(fuera, "privado", "informe");
    expect(comprobar(path.join(fuera, "arbol.xlsx"), carpeta)()).toEqual({ excel: path.join(fuera, "arbol.xlsx"), carpeta });
  });

  it.each(["", "privado", "src/privado"])("rechaza la carpeta «%s» del repositorio", (dentro) => {
    expect(comprobar(path.join(fuera, "arbol.xlsx"), path.join(repositorio, dentro))).toThrow(
      "La carpeta está dentro del repositorio",
    );
  });

  it("rechaza un Excel que está en el repositorio", () => {
    expect(comprobar(path.join(repositorio, "arbol.xlsx"), fuera)).toThrow("El Excel está dentro del repositorio");
  });

  it("rechaza una carpeta de fuera que es un enlace al repositorio", () => {
    symlinkSync(repositorio, path.join(fuera, "enlace"));
    expect(comprobar(path.join(fuera, "arbol.xlsx"), path.join(fuera, "enlace", "nueva"))).toThrow(
      "La carpeta está dentro del repositorio",
    );
  });

  it("rechaza un Excel de fuera que es un enlace a uno del repositorio", () => {
    symlinkSync(path.join(repositorio, "arbol.xlsx"), path.join(fuera, "enlace.xlsx"));
    expect(comprobar(path.join(fuera, "enlace.xlsx"), fuera)).toThrow("El Excel está dentro del repositorio");
  });

  it("rechaza un enlace a una carpeta del repositorio que todavía no existe", () => {
    symlinkSync(path.join(repositorio, "pendiente"), path.join(fuera, "roto"));
    expect(comprobar(path.join(fuera, "arbol.xlsx"), path.join(fuera, "roto"))).toThrow(
      "La carpeta está dentro del repositorio",
    );
  });

  it("no confunde una carpeta vecina cuyo nombre empieza igual", () => {
    expect(comprobar(path.join(fuera, "arbol.xlsx"), `${repositorio}-privado`)().carpeta).toBe(`${repositorio}-privado`);
  });

  it("dice que no encuentra el Excel", () => {
    expect(comprobar(path.join(fuera, "no-esta.xlsx"), fuera)).toThrow("No se encuentra el Excel");
  });
});

describe("pareceSincronizada", () => {
  it.each([
    "/u/ana/Library/CloudStorage/OneDrive-Uno/x",
    "/u/ana/OneDrive/x",
    "/u/ana/Dropbox/x",
    "/u/ana/Library/Mobile Documents/com~apple~CloudDocs/x",
    "/u/ana/Google Drive/x",
    "/u/ana/iCloud Drive/x",
  ])("sí: %s", (ruta) => {
    expect(pareceSincronizada(ruta)).toBe(true);
  });

  it("no: una carpeta normal", () => {
    expect(pareceSincronizada("/u/ana/privado")).toBe(false);
  });
});
