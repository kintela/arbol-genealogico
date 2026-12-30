import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Campo } from "@/shared/components/Campo";
import { renderWithProviders } from "../../../utils/render";

describe("Campo", () => {
  it("une la etiqueta, la ayuda y el error a su entrada", () => {
    renderWithProviders(<Campo nombre="email" etiqueta="Email" valorInicial="eva@" ayuda="El de tu cuenta." error="No es válido." />);

    const entrada = screen.getByRole("textbox", { name: "Email" });
    expect(entrada).toHaveValue("eva@");
    expect(entrada).toHaveAccessibleDescription("El de tu cuenta. No es válido.");
    expect(entrada).toBeInvalid();
  });
});

describe("Campo para un dato que el navegador conoce", () => {
  it("usa el tipo y el autocompletado que le den", () => {
    renderWithProviders(<Campo nombre="email" etiqueta="Email" valorInicial="" tipo="email" autoCompletar="email" />);

    const entrada = screen.getByRole("textbox", { name: "Email" });
    expect(entrada).toHaveAttribute("type", "email");
    expect(entrada).toHaveAttribute("autocomplete", "email");
  });
});
