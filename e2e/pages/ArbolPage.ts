import { expect, type Locator, type Page } from "@playwright/test";

// Page Object: la pantalla de un árbol, que es la lista de sus personas.
export class ArbolPage {
  readonly main: Locator;
  readonly titulo: Locator;

  constructor(private readonly page: Page) {
    this.main = page.getByRole("main");
    this.titulo = page.getByRole("heading", { name: "Personas del árbol" });
  }

  /** El enlace de la lista a la ficha de esa persona. */
  persona(nombreCompleto: string): Locator {
    return this.page.getByRole("link", { name: nombreCompleto });
  }

  async shouldBeLoaded() {
    await expect(this.main).toBeVisible();
    await expect(this.titulo).toBeVisible();
  }
}
