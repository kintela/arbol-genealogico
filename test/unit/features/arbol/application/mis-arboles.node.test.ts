import { describe, expect, it, vi } from "vitest";
import { crearArbol } from "@/features/arbol/application/crear-arbol";
import { listarArboles } from "@/features/arbol/application/listar-arboles";
import type { MisArbolesRepository } from "@/features/arbol/application/ports/mis-arboles-repository";
import { ARBOL, resumen } from "./datos";

type MisArboles = Awaited<ReturnType<MisArbolesRepository["listar"]>>;

const SIN_ARBOLES = { arboles: [], limite: 1 };
const AL_LIMITE = { arboles: [resumen("Familia Robles", "propietario")], limite: 1 };

function preparar(...estados: MisArboles[]) {
  const listar = vi.fn<MisArbolesRepository["listar"]>();
  for (const estado of estados) listar.mockResolvedValueOnce(estado);
  const crear = vi.fn<MisArbolesRepository["crear"]>().mockResolvedValue({ id: ARBOL });
  const avisar = vi.fn();
  return { repo: { listar, crear }, crear, avisar };
}

describe("listarArboles (RF-17, RF-18)", () => {
  it("los ordena y ofrece crear mientras no se llega al límite", async () => {
    const robles = resumen("Familia Robles", "editor");
    const mar = resumen("Familia Mar", "propietario");
    const { repo } = preparar({ arboles: [robles, mar], limite: 2 });

    expect(await listarArboles(repo)()).toEqual({ ok: true, arboles: [mar, robles], puedeCrear: true });
  });

  it("al límite no ofrece crear", async () => {
    const { repo } = preparar(AL_LIMITE);

    expect(await listarArboles(repo)()).toMatchObject({ puedeCrear: false });
  });

  it("sin sesión no hay lista", async () => {
    const { repo } = preparar("sin_sesion");

    expect(await listarArboles(repo)()).toEqual({ ok: false, motivo: "sin_sesion" });
  });
});

describe("crearArbol (RF-13, RF-14, RF-42)", () => {
  it("guarda el nombre recortado y devuelve su id", async () => {
    const { repo, crear, avisar } = preparar(SIN_ARBOLES);

    expect(await crearArbol({ repo, avisar })(" Familia Mar ")).toEqual({ ok: true, id: ARBOL });
    expect(crear).toHaveBeenCalledWith("Familia Mar");
  });

  it("sin sesión va antes que el nombre", async () => {
    const { repo, crear, avisar } = preparar("sin_sesion");

    expect(await crearArbol({ repo, avisar })("")).toEqual({ ok: false, motivo: "sin_sesion" });
    expect(crear).not.toHaveBeenCalled();
  });

  it("al límite lo dice con el límite vigente, también con un nombre no válido", async () => {
    const { repo, crear, avisar } = preparar(AL_LIMITE);

    expect(await crearArbol({ repo, avisar })("")).toEqual({ ok: false, motivo: "limite_de_arboles", limite: 1 });
    expect(crear).not.toHaveBeenCalled();
  });

  it("con un nombre no válido no guarda", async () => {
    const { repo, crear, avisar } = preparar(SIN_ARBOLES);

    expect(await crearArbol({ repo, avisar })("  ")).toEqual({
      ok: false,
      motivo: "datos_no_validos",
      errores: { nombre: "obligatorio" },
    });
    expect(crear).not.toHaveBeenCalled();
  });

  it("si otra petición se ha adelantado, explica el límite y no avisa", async () => {
    const { repo, crear, avisar } = preparar(SIN_ARBOLES, AL_LIMITE);
    crear.mockResolvedValue({ motivo: "limite_de_arboles" });

    expect(await crearArbol({ repo, avisar })("Familia Mar")).toEqual({ ok: false, motivo: "limite_de_arboles", limite: 1 });
    expect(crear).toHaveBeenCalledTimes(1);
    expect(avisar).not.toHaveBeenCalled();
  });

  it("si la aplicación lo sigue aceptando, es un desacuerdo: avisa y no repite", async () => {
    const { repo, crear, avisar } = preparar(SIN_ARBOLES, SIN_ARBOLES);
    crear.mockResolvedValue({ motivo: "limite_de_arboles" });

    expect(await crearArbol({ repo, avisar })("Familia Mar")).toEqual({ ok: false, motivo: "limite_de_arboles", limite: 1 });
    expect(crear).toHaveBeenCalledTimes(1);
    expect(avisar).toHaveBeenCalledWith(expect.objectContaining({ code: "arbol.desacuerdo", message: "limite_de_arboles" }));
  });

  it("un nombre que Postgres no admite se explica en el campo", async () => {
    const { repo, crear, avisar } = preparar(SIN_ARBOLES, SIN_ARBOLES);
    const errores = { nombre: "demasiado_largo" } as const;
    crear.mockResolvedValue({ motivo: "datos_no_validos", errores });

    expect(await crearArbol({ repo, avisar })("Familia Mar")).toEqual({ ok: false, motivo: "datos_no_validos", errores });
    expect(avisar).toHaveBeenCalledWith(expect.objectContaining({ message: "nombre.demasiado_largo" }));
  });
});
