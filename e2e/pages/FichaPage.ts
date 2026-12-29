import { expect, type Locator, type Page } from "@playwright/test";

// Page Object de la ficha de una persona y de sus progenitores.
export class FichaPage {
  readonly progenitores: Locator;
  readonly selector: Locator;
  readonly noDisponible: Locator;

  constructor(private readonly page: Page) {
    this.progenitores = page.getByRole("list", { name: "Progenitores" });
    this.selector = page.getByRole("combobox", { name: "Progenitor" });
    // Filtrado por texto: Next tiene su propio anunciador con role="alert"
    this.noDisponible = page.getByRole("alert").filter({ hasText: "Esta ficha ya no está disponible." });
  }

  async anadirProgenitor(nombreConAnios: string) {
    await this.selector.selectOption({ label: nombreConAnios });
    await this.page.getByRole("button", { name: "Añadir progenitor" }).click();
  }

  async quitarProgenitor(nombreCompleto: string) {
    await this.page.getByRole("button", { name: `Quitar a ${nombreCompleto}` }).click();
  }

  async editar() {
    await this.page.getByRole("link", { name: "Editar ficha" }).click();
  }

  async volverALaLista() {
    await this.page.getByRole("link", { name: "Volver a la lista" }).click();
  }

  alerta(texto: string): Locator {
    return this.page.getByRole("alert").filter({ hasText: texto });
  }

  async shouldShow(nombreCompleto: string) {
    await expect(this.page.getByRole("heading", { level: 1, name: nombreCompleto, exact: true })).toBeVisible();
  }
}
