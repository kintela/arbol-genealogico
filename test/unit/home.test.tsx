import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import Home from "@/app/page";
import { renderWithProviders } from "../utils/render";

describe("Home", () => {
  it("renderiza el contenido principal", () => {
    renderWithProviders(<Home />);
    expect(screen.getByRole("main")).toBeInTheDocument();
  });
});
