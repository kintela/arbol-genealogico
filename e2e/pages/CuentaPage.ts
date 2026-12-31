import { expect, type Locator, type Page } from "@playwright/test";
import { CONTRASENA, emailNuevo, enlacePara } from "../correo";

// Page Object del registro, la recuperación, la elección de contraseña y el inicio y cierre de sesión.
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

  /** Con la pantalla de recuperar la contraseña ya abierta. */
  private async enviarRecuperacion(email: string) {
    await expect(this.page.getByRole("heading", { name: "Recuperar la contraseña" })).toBeVisible();
    await this.hidratada();
    await this.page.getByRole("textbox", { name: "Email" }).fill(email);
    await this.page.getByRole("button", { name: "Enviarme el enlace" }).click();
    await expect(this.page.getByRole("heading", { name: "Revisa tu correo" })).toBeVisible();
    await expect(this.page.getByText("El enlace solo llega si ese email tiene cuenta.")).toBeVisible();
  }

  async pedirRecuperacion(email: string) {
    await this.page.goto("/recuperar-contrasena");
    await this.enviarRecuperacion(email);
  }

  async pedirRecuperacionDesdeElInicioDeSesion(email: string) {
    await this.page.goto("/entrar");
    await this.page.getByRole("link", { name: "Recuperar la contraseña" }).click();
    await this.enviarRecuperacion(email);
  }

  /** Desde el aviso de un enlace que no sirve. */
  async pedirOtroEnlace(email: string) {
    await this.page.getByRole("link", { name: "Pedir otro enlace" }).click();
    await this.enviarRecuperacion(email);
  }

  /** El título dice de qué tipo es el enlace: el de registro o el de recuperación. */
  async abrirEnlace(enlace: string, titulo = "Elige tu contraseña") {
    await this.page.goto(enlace);
    await expect(this.page.getByRole("heading", { name: titulo })).toBeVisible();
  }

  async abrirEnlaceDeRecuperacion(enlace: string) {
    await this.abrirEnlace(enlace, "Elige una contraseña nueva");
  }

  async abrirEnlaceQueNoSirve(enlace: string) {
    await this.abrirEnlace(enlace, "El enlace no sirve");
  }

  async elegirContrasena(contrasena = CONTRASENA) {
    await this.page.getByLabel("Contraseña", { exact: true }).fill(contrasena);
    await this.page.getByLabel("Repite la contraseña").fill(contrasena);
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
  async entrar(email: string, contrasena = CONTRASENA) {
    await expect(this.entrada).toBeVisible();
    await this.hidratada();
    await this.page.getByRole("textbox", { name: "Email" }).fill(email);
    await this.page.getByLabel("Contraseña").fill(contrasena);
    await this.page.getByRole("button", { name: "Entrar" }).click();
  }

  async shouldRechazarLaContrasena() {
    await expect(this.page.getByText("El email o la contraseña no son correctos.")).toBeVisible();
  }

  async cerrarSesion() {
    await this.hidratada();
    await this.page.getByRole("button", { name: "Cerrar sesión" }).click();
    await expect(this.entrada).toBeVisible();
  }
}
