import { expect, type Locator, type Page } from "@playwright/test";

// Page Object de la página principal y del aviso que llevan todas las pantallas.
export class HomePage {
  readonly aviso: Locator;

  constructor(private readonly page: Page) {
    this.aviso = page.getByRole("complementary", { name: "Aviso sobre los datos" });
  }

  async open() {
    await this.page.goto("/");
  }

  async shouldShowWarning() {
    await expect(this.aviso).toHaveText(
      "Versión en pruebas: en las fichas usa solo datos ficticios. Tu email se guarda para darte acceso y todavía no se pueden borrar los datos.",
    );
  }
}
