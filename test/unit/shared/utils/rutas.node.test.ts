import { describe, expect, it } from "vitest";
import { destinoDelProxy, rutaDeVuelta } from "@/shared/utils/rutas";

describe("rutaDeVuelta (RF-11)", () => {
  it.each(["https://otra-web.example", "https://otra-web.example/arboles", "//otra-web.example/arboles", "/\\otra-web.example/arboles", "//otra-web.example/arboles/a1"])(
    "no sale de la aplicación: %j lleva a «Mis árboles»",
    (volver) => {
      expect(rutaDeVuelta(volver)).toBe("/arboles");
    },
  );
});

describe("rutaDeVuelta a una pantalla de la aplicación (RF-11)", () => {
  it.each(["/arboles", "/arboles/a1/personas/p1", "/personas/p1", "/arboles/a1?orden=nombre", "/arboles?orden=nombre"])("vuelve a %j", (volver) => {
    expect(rutaDeVuelta(volver)).toBe(volver);
  });
});

describe("rutaDeVuelta con una ruta no permitida (RF-11)", () => {
  it.each(["", "/entrar", "/arbolesx", "/otra/arboles/a1", "/arboles/../entrar", "/arboles/%2e%2e/entrar", "/personas/..//otra-web.example", "arboles/a1"])(
    "%j lleva a «Mis árboles»",
    (volver) => {
      expect(rutaDeVuelta(volver)).toBe("/arboles");
    },
  );
});

describe("destinoDelProxy: método, ruta y sesión (RF-11, RF-37)", () => {
  it.each([
    ["GET", "/arboles", "", "cerrada", "/entrar?volver=%2Farboles"],
    ["GET", "/arboles/a1/personas/p1", "?orden=nombre", "cerrada", "/entrar?volver=%2Farboles%2Fa1%2Fpersonas%2Fp1%3Forden%3Dnombre"],
    ["HEAD", "/arboles/nuevo", "", "cerrada", "/entrar?volver=%2Farboles%2Fnuevo"],
    ["GET", "/arboles", "", "abierta", null],
    ["GET", "/arbolesx", "", "cerrada", null],
    ["GET", "/entrar", "", "cerrada", null],
    ["GET", "/registro", "", "cerrada", null],
    ["GET", "/entrar", "?volver=%2Farboles%2Fa1", "abierta", "/arboles"],
    ["GET", "/registro", "", "abierta", "/arboles"],
    ["GET", "/elegir-contrasena", "", "abierta", null],
    // La recuperación, con o sin sesión (003/RF-16)
    ["GET", "/elegir-contrasena", "", "cerrada", null],
    ["GET", "/recuperar-contrasena", "", "abierta", null],
    ["GET", "/recuperar-contrasena", "", "cerrada", null],
    // Los enlaces de la spec 001: primero se pide la sesión (RF-11)
    ["GET", "/personas/p1", "", "cerrada", "/entrar?volver=%2Fpersonas%2Fp1"],
    ["GET", "/personasx", "", "cerrada", null],
    ["GET", "/", "", "cerrada", null],
  ] as const)("%s %s%s con la sesión %s → %s", (metodo, ruta, busqueda, sesion, destino) => {
    expect(destinoDelProxy({ metodo, ruta, busqueda }, sesion)).toBe(destino);
  });
});

describe("destinoDelProxy con una petición que no abre una pantalla (RF-48)", () => {
  it.each([
    ["POST", "/arboles/a1", "cerrada"],
    ["POST", "/entrar", "abierta"],
    ["PUT", "/arboles", "cerrada"],
  ] as const)("un %s a %s con la sesión %s nunca se redirige", (metodo, ruta, sesion) => {
    expect(destinoDelProxy({ metodo, ruta, busqueda: "" }, sesion)).toBeNull();
  });
});

describe("destinoDelProxy si Auth no responde", () => {
  it.each(["/arboles", "/entrar"])("deja pasar %s: no es lo mismo que no tener sesión", (ruta) => {
    expect(destinoDelProxy({ metodo: "GET", ruta, busqueda: "" }, "desconocida")).toBeNull();
  });
});

describe("rutaDeVuelta con una dirección que no se puede leer (RF-11)", () => {
  it.each(["//", "/\\", "//["])("%j lleva a «Mis árboles»", (volver) => {
    expect(rutaDeVuelta(volver)).toBe("/arboles");
  });
});
