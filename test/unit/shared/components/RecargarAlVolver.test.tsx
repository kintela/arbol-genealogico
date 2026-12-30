import { render } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { RecargarAlVolver } from "@/shared/components/RecargarAlVolver";

let reload: ReturnType<typeof vi.fn>;

beforeEach(() => {
  reload = vi.fn();
  vi.stubGlobal("location", { reload });
});

const mostrar = (persisted: boolean) => window.dispatchEvent(Object.assign(new Event("pageshow"), { persisted }));

describe("RecargarAlVolver (RF-10, P12)", () => {
  it.each([
    [true, 1],
    [false, 0],
  ])("si el navegador restaura la página (%s), recarga %i veces", (persisted, veces) => {
    render(<RecargarAlVolver />);

    mostrar(persisted);

    expect(reload).toHaveBeenCalledTimes(veces);
  });

  it("al desaparecer deja de escuchar", () => {
    render(<RecargarAlVolver />).unmount();

    mostrar(true);

    expect(reload).not.toHaveBeenCalled();
  });
});
