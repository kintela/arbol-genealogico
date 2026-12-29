import { afterEach, describe, expect, it, vi } from "vitest";

async function cargarAdaptador() {
  vi.resetModules();
  return import("@/features/arbol/infrastructure/in-memory-arbol-repository");
}

describe("almacenCompartido", () => {
  afterEach(() => {
    globalThis.almacenDelArbol = undefined;
  });

  it("conserva los datos cuando los módulos se vuelven a evaluar", async () => {
    const antes = await cargarAdaptador();
    await antes.createInMemoryArbolRepository(antes.almacenCompartido()).actualizar((arbol) => ({
      arbol: { ...arbol, personas: [{ id: "ana", nombre: "Ana", apellidos: "", nacimiento: null, defuncion: null }] },
      resultado: undefined,
    }));

    const despues = await cargarAdaptador();
    const { personas } = await despues.createInMemoryArbolRepository(despues.almacenCompartido()).leer();

    expect(despues).not.toBe(antes);
    expect(personas.map((p) => p.id)).toEqual(["ana"]);
  });
});
