import { expect, type Page } from "@playwright/test";

// Page Object de «Mis árboles» y de la creación de un árbol.
export class ArbolesPage {
  constructor(private readonly page: Page) {}

  /** Crea un árbol desde «Mis árboles», lo abre y devuelve su ruta. */
  async crear(nombre: string): Promise<string> {
    await this.page.getByRole("link", { name: "Crear árbol" }).click();
    await this.page.getByRole("textbox", { name: "Nombre del árbol" }).fill(nombre);
    await this.page.getByRole("button", { name: "Crear árbol" }).click();
    await this.page.getByRole("link", { name: nombre }).click();
    await expect(this.page.getByRole("heading", { level: 1, name: nombre })).toBeVisible();
    return new URL(this.page.url()).pathname;
  }
}
