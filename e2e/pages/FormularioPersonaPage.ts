import { expect, type Locator, type Page } from "@playwright/test";

type Datos = { nombre?: string; apellidos?: string; nacimiento?: string; defuncion?: string };

const ETIQUETAS = {
  nombre: "Nombre",
  apellidos: "Apellidos",
  nacimiento: "Fecha de nacimiento",
  defuncion: "Fecha de defunción",
} as const;

// Page Object del formulario de ficha, el de crear y el de editar.
export class FormularioPersonaPage {
  constructor(private readonly page: Page) {}

  async open(rutaDelArbol: string) {
    await this.page.goto(`${rutaDelArbol}/personas/nueva`);
    await expect(this.page.getByRole("heading", { name: "Nueva ficha" })).toBeVisible();
  }

  // Por rol y no por etiqueta: Next conserva ocultas las páginas anteriores, y así no cuentan
  campo(campo: keyof Datos): Locator {
    return this.page.getByRole("textbox", { name: ETIQUETAS[campo], exact: true });
  }

  async rellenar(datos: Datos) {
    for (const [campo, valor] of Object.entries(datos)) await this.campo(campo as keyof Datos).fill(valor);
  }

  async guardar() {
    await this.page.getByRole("button", { name: "Guardar ficha" }).click();
  }
}
