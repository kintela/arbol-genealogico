import { describe, expect, it, vi } from "vitest";
import { renombrarArbol } from "@/features/arbol/application/renombrar-arbol";
import { createInMemoryArbolRepository, type Almacen } from "@/features/arbol/infrastructure/in-memory-arbol-repository";
import type { Rol } from "@/features/arbol/domain/acceso";
import { ARBOL, almacenDe, arbolDe } from "./datos";

function preparar(cambios: Partial<Almacen> = {}) {
  const almacen = almacenDe(arbolDe(["ana"]), cambios);
  const repo = createInMemoryArbolRepository(almacen);
  return { almacen, repo, avisar: vi.fn() };
}

describe("renombrarArbol (RF-13, RF-38, RF-39)", () => {
  it("guarda el nombre recortado sin tocar las personas", async () => {
    const { almacen, repo, avisar } = preparar();
    const { arbol } = almacen;

    expect(await renombrarArbol({ repo, avisar })(ARBOL, " Familia Mar ")).toEqual({ ok: true });
    expect(almacen.nombre).toBe("Familia Mar");
    expect(almacen.arbol).toBe(arbol);
  });

  it.each<Rol>(["editor", "lector"])("un %s no puede, aunque el nombre no valga", async (rol) => {
    const { almacen, repo, avisar } = preparar({ rol });

    expect(await renombrarArbol({ repo, avisar })(ARBOL, "")).toEqual({ ok: false, motivo: "sin_permiso" });
    expect(almacen.nombre).toBe("Familia Robles");
  });

  it("con un nombre no válido no guarda", async () => {
    const { almacen, repo, avisar } = preparar();

    expect(await renombrarArbol({ repo, avisar })(ARBOL, "")).toEqual({
      ok: false,
      motivo: "datos_no_validos",
      errores: { nombre: "obligatorio" },
    });
    expect(almacen.nombre).toBe("Familia Robles");
  });

  it("si la aplicación lo acepta y Postgres no, da el error en el campo", async () => {
    const { repo, avisar } = preparar();
    const errores = { nombre: "demasiado_largo" } as const;
    const guardar = vi.fn().mockResolvedValue({ motivo: "datos_no_validos", errores });

    const resultado = await renombrarArbol({ repo: { ...repo, guardar }, avisar })(ARBOL, "Familia Mar");

    expect(resultado).toEqual({ ok: false, motivo: "datos_no_validos", errores });
    expect(avisar).toHaveBeenCalledTimes(1);
  });
});
