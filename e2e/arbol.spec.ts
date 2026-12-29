import { expect, test } from "./fixtures";
import { FichaPage } from "./pages/FichaPage";
import { FormularioPersonaPage } from "./pages/FormularioPersonaPage";

// Los tests comparten el árbol en memoria y van en paralelo: cada uno crea sus personas con un sufijo propio
const apellidoUnico = () => `Robles ${crypto.randomUUID().slice(0, 8)}`;

type Paginas = { formularioPage: FormularioPersonaPage; fichaPage: FichaPage };

/** Crea una ficha y espera a verla. */
async function crear({ formularioPage, fichaPage }: Paginas, nombre: string, apellidos: string, nacimiento = "") {
  await formularioPage.open();
  await formularioPage.rellenar({ nombre, apellidos, nacimiento });
  await formularioPage.guardar();
  await fichaPage.shouldShow(`${nombre} ${apellidos}`);
}

test.describe("Árbol", () => {
  test("se crean dos fichas, se vinculan y el vínculo sigue al recargar", async ({
    page,
    homePage,
    formularioPage,
    fichaPage,
  }) => {
    const apellidos = apellidoUnico();
    await crear({ formularioPage, fichaPage }, "Luis", apellidos);
    await crear({ formularioPage, fichaPage }, "Ana", apellidos);
    await homePage.shouldShowWarning();

    await fichaPage.anadirProgenitor(`Luis ${apellidos}`);
    await expect(fichaPage.progenitores).toContainText(`Luis ${apellidos}`);
    await page.reload();
    await fichaPage.shouldShow(`Ana ${apellidos}`);
    await expect(fichaPage.progenitores).toContainText(`Luis ${apellidos}`);

    await fichaPage.volverALaLista();
    await expect(homePage.persona(`Luis ${apellidos}`)).toBeVisible();
    await expect(homePage.persona(`Ana ${apellidos}`)).toBeVisible();
  });

  test("desde la interfaz no se puede crear un ciclo", async ({ homePage, formularioPage, fichaPage }) => {
    const apellidos = apellidoUnico();
    await crear({ formularioPage, fichaPage }, "Luis", apellidos);
    await crear({ formularioPage, fichaPage }, "Ana", apellidos);
    await fichaPage.anadirProgenitor(`Luis ${apellidos}`);
    await expect(fichaPage.progenitores).toContainText(`Luis ${apellidos}`);

    await fichaPage.volverALaLista();
    await homePage.shouldBeLoaded(); // la ficha de Ana también enlaza a Luis: hay que esperar a la lista
    await homePage.persona(`Luis ${apellidos}`).click();
    await fichaPage.shouldShow(`Luis ${apellidos}`);
    await fichaPage.anadirProgenitor(`Ana ${apellidos}`);

    await expect(fichaPage.alerta("se crearía un ciclo")).toBeVisible();
    await expect(fichaPage.progenitores).toBeHidden();
  });

  test("los 12 años de diferencia se exigen al añadir un progenitor y al editar su nacimiento", async ({
    homePage,
    formularioPage,
    fichaPage,
  }) => {
    const apellidos = apellidoUnico();
    const [luis, ana] = [`Luis ${apellidos}`, `Ana ${apellidos}`];
    const exigencia = `${luis} tiene que ser al menos 12 años mayor que ${ana}.`;
    const abrirDesdeLaLista = async (nombre: string) => {
      await fichaPage.volverALaLista();
      await homePage.shouldBeLoaded(); // las fichas también enlazan a personas: hay que esperar a la lista
      await homePage.persona(nombre).click();
      await fichaPage.shouldShow(nombre);
    };
    const cambiarNacimiento = async (nacimiento: string) => {
      await fichaPage.editar();
      await formularioPage.rellenar({ nacimiento });
      await formularioPage.guardar();
    };
    await crear({ formularioPage, fichaPage }, "Luis", apellidos, "1900");
    await crear({ formularioPage, fichaPage }, "Ana", apellidos, "1867");

    await fichaPage.anadirProgenitor(`${luis} n. 1900`);
    await expect(fichaPage.alerta(`No se puede añadir: ${exigencia}`)).toBeVisible();
    await expect(fichaPage.progenitores).toBeHidden();

    await abrirDesdeLaLista(luis);
    await cambiarNacimiento("1840");
    await fichaPage.shouldShow(luis);
    await abrirDesdeLaLista(ana);
    await fichaPage.anadirProgenitor(`${luis} n. 1840`);
    await expect(fichaPage.progenitores).toContainText(luis);

    await abrirDesdeLaLista(luis);
    await cambiarNacimiento("1900");

    await expect(formularioPage.campo("nacimiento")).toHaveAccessibleDescription(
      new RegExp(`La fecha de nacimiento no encaja: ${exigencia}`),
    );
    await expect(formularioPage.campo("nacimiento")).toHaveValue("1900");
  });

  // Next conserva oculta la ficha: al volver no puede enseñar lo que pasó en la visita anterior
  test("al volver a una ficha no sigue el rechazo anterior", async ({ homePage, formularioPage, fichaPage }) => {
    const apellidos = apellidoUnico();
    await crear({ formularioPage, fichaPage }, "Luis", apellidos);
    await crear({ formularioPage, fichaPage }, "Ana", apellidos);
    await fichaPage.anadirProgenitor(`Luis ${apellidos}`);
    await expect(fichaPage.progenitores).toContainText(`Luis ${apellidos}`);
    await fichaPage.volverALaLista();
    await homePage.shouldBeLoaded();
    await homePage.persona(`Luis ${apellidos}`).click();
    await fichaPage.shouldShow(`Luis ${apellidos}`);
    await fichaPage.anadirProgenitor(`Ana ${apellidos}`);
    await expect(fichaPage.alerta("se crearía un ciclo")).toBeVisible();

    await fichaPage.volverALaLista();
    await homePage.shouldBeLoaded();
    await homePage.persona(`Luis ${apellidos}`).click();
    await fichaPage.shouldShow(`Luis ${apellidos}`);

    await expect(fichaPage.alerta("se crearía un ciclo")).toBeHidden();
  });

  test("al volver a una ficha no sigue el fallo de red anterior", async ({
    page,
    homePage,
    formularioPage,
    fichaPage,
  }) => {
    const apellidos = apellidoUnico();
    await crear({ formularioPage, fichaPage }, "Luis", apellidos);
    await crear({ formularioPage, fichaPage }, "Ana", apellidos);
    await page.route("**/personas/**", (route) =>
      route.request().method() === "POST" ? route.abort() : route.fallback(),
    );
    await fichaPage.anadirProgenitor(`Luis ${apellidos}`);
    await expect(fichaPage.alerta("No se ha podido confirmar el guardado")).toBeVisible();
    await page.unroute("**/personas/**");

    await fichaPage.volverALaLista();
    await homePage.shouldBeLoaded();
    await homePage.persona(`Ana ${apellidos}`).click();
    await fichaPage.shouldShow(`Ana ${apellidos}`);

    await expect(fichaPage.alerta("No se ha podido confirmar el guardado")).toBeHidden();
  });

  test("al volver a una ficha no sigue el fallo al quitar un progenitor", async ({
    page,
    homePage,
    formularioPage,
    fichaPage,
  }) => {
    const apellidos = apellidoUnico();
    await crear({ formularioPage, fichaPage }, "Luis", apellidos);
    await crear({ formularioPage, fichaPage }, "Ana", apellidos);
    await fichaPage.anadirProgenitor(`Luis ${apellidos}`);
    await expect(fichaPage.progenitores).toContainText(`Luis ${apellidos}`);
    await page.route("**/personas/**", (route) =>
      route.request().method() === "POST" ? route.abort() : route.fallback(),
    );
    await fichaPage.quitarProgenitor(`Luis ${apellidos}`);
    await expect(fichaPage.alerta("No se ha podido confirmar que se haya quitado")).toBeVisible();
    await page.unroute("**/personas/**");

    await fichaPage.volverALaLista();
    await homePage.shouldBeLoaded();
    await homePage.persona(`Ana ${apellidos}`).click();
    await fichaPage.shouldShow(`Ana ${apellidos}`);

    await expect(fichaPage.alerta("No se ha podido confirmar que se haya quitado")).toBeHidden();
  });

  test("al volver a una ficha el selector no conserva la opción elegida", async ({
    homePage,
    formularioPage,
    fichaPage,
  }) => {
    const apellidos = apellidoUnico();
    await crear({ formularioPage, fichaPage }, "Luis", apellidos);
    await crear({ formularioPage, fichaPage }, "Zoe", apellidos);
    await crear({ formularioPage, fichaPage }, "Ana", apellidos);
    await fichaPage.selector.selectOption({ label: `Zoe ${apellidos}` }); // detrás de Luis: nunca es la primera

    await fichaPage.volverALaLista();
    await homePage.shouldBeLoaded();
    await homePage.persona(`Ana ${apellidos}`).click();
    await fichaPage.shouldShow(`Ana ${apellidos}`);

    await expect(fichaPage.selector).toHaveJSProperty("selectedIndex", 0);
  });

  test("un nombre editado se ve en la lista", async ({ homePage, formularioPage, fichaPage }) => {
    const apellidos = apellidoUnico();
    await crear({ formularioPage, fichaPage }, "Ana", apellidos);
    await fichaPage.volverALaLista();
    await expect(homePage.persona(`Ana ${apellidos}`)).toBeVisible();
    await homePage.persona(`Ana ${apellidos}`).click();

    await fichaPage.editar();
    await formularioPage.rellenar({ nombre: "Anna" });
    await formularioPage.guardar();
    await fichaPage.shouldShow(`Anna ${apellidos}`);
    await fichaPage.volverALaLista();

    await expect(homePage.persona(`Anna ${apellidos}`)).toBeVisible();
    await expect(homePage.persona(`Ana ${apellidos}`)).toBeHidden();
  });

  // Next conserva oculta la página de edición: al volver no puede enseñar lo que tenía entonces
  test("al volver a editar se ven los datos actuales", async ({ page, context, homePage, formularioPage, fichaPage }) => {
    const apellidos = apellidoUnico();
    await crear({ formularioPage, fichaPage }, "Ana", apellidos);
    const ficha = page.url();
    await fichaPage.editar();
    await expect(formularioPage.campo("nombre")).toHaveValue("Ana");
    await page.goBack();

    // Otro visitante cambia el nombre
    const otra = await context.newPage();
    const suFormulario = new FormularioPersonaPage(otra);
    await otra.goto(`${ficha}/editar`);
    await suFormulario.rellenar({ nombre: "Anita" });
    await suFormulario.guardar();
    await new FichaPage(otra).shouldShow(`Anita ${apellidos}`);
    await otra.close();

    await fichaPage.volverALaLista();
    await homePage.persona(`Anita ${apellidos}`).click();
    await fichaPage.editar();

    await expect(formularioPage.campo("nombre")).toHaveValue("Anita");
  });

  test("un borrador sin guardar no sustituye a los datos al volver a editar", async ({
    page,
    formularioPage,
    fichaPage,
  }) => {
    const apellidos = apellidoUnico();
    await crear({ formularioPage, fichaPage }, "Ana", apellidos);
    await fichaPage.editar();
    await formularioPage.rellenar({ nombre: "Borrador" });
    await page.goBack();
    await fichaPage.shouldShow(`Ana ${apellidos}`);

    await fichaPage.editar();

    await expect(formularioPage.campo("nombre")).toHaveValue("Ana");
  });

  test("una ficha que no existe lo dice y deja volver a la lista", async ({ page, homePage, fichaPage }) => {
    const respuesta = await page.goto("/personas/no-existe");

    expect(respuesta?.status()).toBe(200);
    await expect(fichaPage.noDisponible).toBeVisible();
    await homePage.shouldShowWarning();
    await fichaPage.volverALaLista();
    await homePage.shouldBeLoaded();
  });
});
