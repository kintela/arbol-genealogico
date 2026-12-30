import { expect, type Locator, type Page } from "@playwright/test";
import { CONTRASENA, emailNuevo, enlacePara } from "../correo";

// Page Object del registro, la elección de contraseña y el inicio y cierre de sesión.
export class CuentaPage {
  readonly entrada: Locator;

  constructor(private readonly page: Page) {
    this.entrada = page.getByRole("heading", { name: "Iniciar sesión" });
  }

  /** Hasta que la pantalla no se hidrata, pulsar el botón no llama a la aplicación. */
  private async hidratada() {
    await this.page.waitForLoadState("networkidle");
  }

  async pedirRegistro(email: string) {
    await this.page.goto("/registro");
    await this.hidratada();
    await this.page.getByRole("textbox", { name: "Email" }).fill(email);
    await this.page.getByRole("button", { name: "Registrarme" }).click();
    await expect(this.page.getByRole("heading", { name: "Revisa tu correo" })).toBeVisible();
  }

  async abrirEnlace(enlace: string) {
    await this.page.goto(enlace);
    await expect(this.page.getByRole("heading", { name: "Elige tu contraseña" })).toBeVisible();
  }

  async elegirContrasena() {
    await this.page.getByLabel("Contraseña", { exact: true }).fill(CONTRASENA);
    await this.page.getByLabel("Repite la contraseña").fill(CONTRASENA);
    await this.page.getByRole("button", { name: "Guardar contraseña" }).click();
    await expect(this.page.getByRole("heading", { level: 1, name: "Mis árboles" })).toBeVisible();
  }

  /** Registro completo: deja la sesión iniciada en «Mis árboles» y devuelve el email. */
  async crearCuenta(): Promise<string> {
    const email = emailNuevo();
    await this.pedirRegistro(email);
    await this.abrirEnlace(await enlacePara(email));
    await this.elegirContrasena();
    return email;
  }

  /** En la pantalla de inicio de sesión que ya esté abierta. */
  async entrar(email: string) {
    await expect(this.entrada).toBeVisible();
    await this.hidratada();
    await this.page.getByRole("textbox", { name: "Email" }).fill(email);
    await this.page.getByLabel("Contraseña").fill(CONTRASENA);
    await this.page.getByRole("button", { name: "Entrar" }).click();
  }

  async cerrarSesion() {
    await this.hidratada();
    await this.page.getByRole("button", { name: "Cerrar sesión" }).click();
    await expect(this.entrada).toBeVisible();
  }
}
