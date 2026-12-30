import { describe, expect, it, vi } from "vitest";
import { apartarCodigo, codigoApartado } from "@/shared/utils/codigo-del-enlace";

const ORIGEN = "https://app.test";

function ventana(hash: string, pathname = "/elegir-contrasena") {
  const guardado = new Map<string, string>();
  return {
    location: { origin: ORIGEN, pathname, search: "", hash, reload: vi.fn() },
    history: { replaceState: vi.fn() },
    sessionStorage: {
      getItem: (clave: string) => guardado.get(clave) ?? null,
      setItem: (clave: string, valor: string) => void guardado.set(clave, valor),
      removeItem: (clave: string) => void guardado.delete(clave),
    },
  };
}

describe("apartarCodigo (plan 002, P5)", () => {
  it("guarda el código y carga la página otra vez sin él", () => {
    const navegador = ventana("#codigo=abc123");

    expect(apartarCodigo(navegador)).toBe(true);

    expect(codigoApartado(navegador)).toBe("abc123");
    expect(navegador.history.replaceState).toHaveBeenCalledWith(null, "", `${ORIGEN}/elegir-contrasena`);
    expect(navegador.location.reload).toHaveBeenCalledOnce();
  });

  it("una ruta con dos barras no puede sacar de la aplicación", () => {
    const navegador = ventana("#codigo=abc123", "//otro.example/pagina");

    apartarCodigo(navegador);

    expect(navegador.history.replaceState).toHaveBeenCalledWith(null, "", `${ORIGEN}//otro.example/pagina`);
  });
});

describe("una dirección sin código", () => {
  it.each(["", "#seccion", "#otro=codigo="])("«%s» se deja como está", (hash) => {
    const navegador = ventana(hash);

    expect(apartarCodigo(navegador)).toBe(false);

    expect(codigoApartado(navegador)).toBe("");
    expect(navegador.location.reload).not.toHaveBeenCalled();
  });
});
