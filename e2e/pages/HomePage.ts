import { expect, type Locator, type Page } from "@playwright/test";

// Page Object: encapsula localizadores y acciones de la portada, que es la lista de personas.
export class HomePage {
  readonly main: Locator;
  readonly titulo: Locator;
  readonly aviso: Locator;
  readonly enlaceCrear: Locator;

  constructor(private readonly page: Page) {
    this.main = page.getByRole("main");
    this.titulo = page.getByRole("heading", { name: "Personas del árbol" });
    this.aviso = page.getByRole("complementary", { name: "Aviso sobre los datos" });
    // Con el árbol vacío el enlace es «Crear la primera ficha»; los tests comparten el árbol
    this.enlaceCrear = page.getByRole("link", { name: /^Crear (una|la primera) ficha$/ });
  }

  async open() {
    await this.page.goto("/");
  }

  /** El enlace de la lista a la ficha de esa persona. */
  persona(nombreCompleto: string): Locator {
    return this.page.getByRole("link", { name: nombreCompleto });
  }

  async shouldBeLoaded() {
    await expect(this.main).toBeVisible();
    await expect(this.titulo).toBeVisible();
  }

  async shouldShowWarning() {
    await expect(this.aviso).toContainText("Los datos pueden desaparecer en cualquier momento.");
    await expect(this.aviso).toContainText("Cualquier persona puede verlos y cambiarlos.");
    await expect(this.aviso).toContainText("Usa solo datos ficticios.");
  }
}
