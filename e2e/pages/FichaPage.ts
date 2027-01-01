import { expect, type Locator, type Page } from "@playwright/test";

type Relacion = { tipo?: string; inicio?: string; fin?: string };

// Page Object de la ficha de una persona, de sus progenitores y de sus parejas.
export class FichaPage {
  readonly progenitores: Locator;
  readonly selector: Locator;
  readonly noDisponible: Locator;
  readonly parejas: Locator;
  readonly sinParejas: Locator;
  /** El desplegable del alta de una pareja: sin él, no hay formulario de alta. */
  readonly elegida: Locator;

  constructor(private readonly page: Page) {
    this.progenitores = page.getByRole("list", { name: "Progenitores" });
    this.selector = page.getByRole("combobox", { name: "Progenitor" });
    // Filtrado por texto: Next tiene su propio anunciador con role="alert"
    this.noDisponible = page.getByRole("alert").filter({ hasText: "Esta ficha ya no está disponible." });
    this.parejas = page.getByRole("list", { name: "Parejas" });
    this.sinParejas = page.getByText("No tiene parejas registradas.");
    this.elegida = page.getByRole("combobox", { name: "Persona", exact: true });
  }

  async anadirProgenitor(nombreConAnios: string) {
    await this.selector.selectOption({ label: nombreConAnios });
    await this.page.getByRole("button", { name: "Añadir progenitor" }).click();
  }

  async quitarProgenitor(nombreCompleto: string) {
    await this.page.getByRole("button", { name: `Quitar a ${nombreCompleto}` }).click();
  }

  /** Abre la ficha por su dirección y espera a que responda a las pulsaciones. */
  async abrir(ruta: string) {
    await this.page.goto(ruta);
    await this.page.waitForLoadState("networkidle");
  }

  /** Los campos del alta. Con un formulario de cambio abierto están repetidos: ahí se usa `formularioDeCambio`. */
  campoDeRelacion(campo: keyof Relacion, dentro: Page | Locator = this.page): Locator {
    if (campo === "tipo") return dentro.getByRole("combobox", { name: "Tipo de relación" });
    return dentro.getByRole("textbox", { name: campo === "inicio" ? "Fecha de inicio" : "Fecha de fin" });
  }

  private async rellenarRelacion({ tipo, ...fechas }: Relacion, dentro?: Locator) {
    if (tipo) await this.campoDeRelacion("tipo", dentro).selectOption({ label: tipo });
    for (const [campo, valor] of Object.entries(fechas)) {
      await this.campoDeRelacion(campo as keyof Relacion, dentro).fill(valor);
    }
  }

  async rellenarPareja(nombreConAnios: string, relacion: Relacion) {
    await this.elegida.selectOption({ label: nombreConAnios });
    await this.rellenarRelacion(relacion);
  }

  async guardarPareja() {
    await this.page.getByRole("button", { name: "Añadir pareja" }).click();
  }

  async anadirPareja(nombreConAnios: string, relacion: Relacion) {
    await this.rellenarPareja(nombreConAnios, relacion);
    await this.guardarPareja();
  }

  formularioDeCambio(nombreCompleto: string): Locator {
    return this.page.getByRole("form", { name: `Cambiar la relación con ${nombreCompleto}` });
  }

  /** Abre el formulario de cambio de esa pareja y escribe en él, sin guardar. */
  async prepararCambio(nombreCompleto: string, relacion: Relacion) {
    await this.page.getByRole("button", { name: `Cambiar la relación con ${nombreCompleto}` }).click();
    await this.rellenarRelacion(relacion, this.formularioDeCambio(nombreCompleto));
  }

  async guardarCambio() {
    await this.page.getByRole("button", { name: "Guardar cambios" }).click();
  }

  async pedirQuitarPareja(nombreCompleto: string) {
    await this.page.getByRole("button", { name: `Quitar a ${nombreCompleto} como pareja` }).click();
  }

  /** La confirmación, con la pregunta como nombre. */
  confirmacion(pregunta: string): Locator {
    return this.page.getByRole("group", { name: pregunta, exact: true });
  }

  async responderConfirmacion(respuesta: "Cancelar" | "Quitar pareja") {
    await this.page.getByRole("group").getByRole("button", { name: respuesta }).click();
  }

  async shouldShowPareja(nombreConAnios: string, relacion: string) {
    await expect(this.parejas.getByRole("link", { name: nombreConAnios, exact: true })).toBeVisible();
    await expect(this.parejas.getByText(relacion, { exact: true })).toBeVisible();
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
