import { expect, type Locator, type Page } from "@playwright/test";

// Page Object: encapsula localizadores y acciones de la portada.
export class HomePage {
  readonly main: Locator;

  constructor(private readonly page: Page) {
    this.main = page.getByRole("main");
  }

  async open() {
    await this.page.goto("/");
  }

  async shouldBeLoaded() {
    await expect(this.main).toBeVisible();
  }
}
