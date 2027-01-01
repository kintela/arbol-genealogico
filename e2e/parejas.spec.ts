import { ejecutarSql } from "../test/integration/soporte/sql";
import { expect, test } from "./fixtures";
import { FichaPage } from "./pages/FichaPage";
import type { FormularioPersonaPage } from "./pages/FormularioPersonaPage";

// Cada test tiene su cuenta y su árbol: van en paralelo sin pisarse
const juan = "Juan Robles Mar";
const marta = "Marta Gil Sanz";
const martaConAnios = `${marta} n. 1867`;

type Paginas = { arbol: string; formularioPage: FormularioPersonaPage; fichaPage: FichaPage };

/** Crea las fichas de Marta, de Juan y de quien más se pida antes que él, y deja abierta la de Juan. */
async function crearAMartaYJuan({ arbol, formularioPage, fichaPage }: Paginas, ...otras: { nombre: string; apellidos: string }[]) {
  const fichas = [
    { nombre: "Marta", apellidos: "Gil Sanz", nacimiento: "1867-03" },
    ...otras,
    { nombre: "Juan", apellidos: "Robles Mar" },
  ];
  for (const ficha of fichas) {
    await formularioPage.open(arbol);
    await formularioPage.rellenar(ficha);
    await formularioPage.guardar();
    await fichaPage.shouldShow(`${ficha.nombre} ${ficha.apellidos}`);
  }
}

const idDelArbol = (ruta: string) => ruta.split("/").at(-1)!;

test.describe("Parejas", () => {
  test("una pareja se añade, se ve en las dos fichas, se cambia y se quita con confirmación", async ({
    page,
    arbolPage,
    arbol,
    formularioPage,
    fichaPage,
  }) => {
    await crearAMartaYJuan({ arbol, formularioPage, fichaPage });
    await expect(fichaPage.sinParejas).toBeVisible();

    await fichaPage.anadirPareja(martaConAnios, { tipo: "casados", inicio: "1890-05" });
    await fichaPage.shouldShowPareja(martaConAnios, "casados, inicio: mayo de 1890");
    await fichaPage.parejas.getByRole("link", { name: martaConAnios }).click();
    await fichaPage.shouldShow(marta);
    await fichaPage.shouldShowPareja(juan, "casados, inicio: mayo de 1890");
    await page.reload();
    await page.waitForLoadState("networkidle");
    await fichaPage.shouldShowPareja(juan, "casados, inicio: mayo de 1890");

    await fichaPage.prepararCambio(juan, { tipo: "separados", fin: "1900" });
    await fichaPage.guardarCambio();
    await fichaPage.shouldShowPareja(juan, "separados, inicio: mayo de 1890, fin: 1900");
    await expect(fichaPage.formularioDeCambio(juan)).toBeHidden();
    await fichaPage.parejas.getByRole("link", { name: juan }).click();
    await fichaPage.shouldShow(juan);
    await fichaPage.shouldShowPareja(martaConAnios, "separados, inicio: mayo de 1890, fin: 1900");

    const pregunta = `¿Quitar a ${marta} como pareja de ${juan}? Se borrarán también el tipo y las fechas de la relación.`;
    await fichaPage.pedirQuitarPareja(marta);
    await expect(fichaPage.confirmacion(pregunta)).toBeVisible();
    await fichaPage.responderConfirmacion("Cancelar");
    await expect(fichaPage.confirmacion(pregunta)).toBeHidden();
    await fichaPage.shouldShowPareja(martaConAnios, "separados, inicio: mayo de 1890, fin: 1900");

    await fichaPage.pedirQuitarPareja(marta);
    await fichaPage.responderConfirmacion("Quitar pareja");
    await expect(fichaPage.sinParejas).toBeVisible();
    await fichaPage.volverALaLista();
    await arbolPage.shouldBeLoaded();
    await expect(arbolPage.persona(marta)).toBeVisible();
    await expect(arbolPage.persona(juan)).toBeVisible();
  });

  test("una pareja quitada y vuelta a crear en otra pestaña no se toca y se avisa", async ({
    page,
    context,
    arbol,
    formularioPage,
    fichaPage,
  }) => {
    await crearAMartaYJuan({ arbol, formularioPage, fichaPage });
    await fichaPage.anadirPareja(martaConAnios, { tipo: "casados", inicio: "1890" });
    await fichaPage.shouldShowPareja(martaConAnios, "casados, inicio: 1890");
    await fichaPage.prepararCambio(marta, { tipo: "separados" });

    // Otro Editor la quita y la crea de nuevo
    const otra = await context.newPage();
    const suFicha = new FichaPage(otra);
    await suFicha.abrir(page.url());
    await suFicha.pedirQuitarPareja(marta);
    await suFicha.responderConfirmacion("Quitar pareja");
    await expect(suFicha.sinParejas).toBeVisible();
    await suFicha.anadirPareja(martaConAnios, { tipo: "pareja", inicio: "1895" });
    await suFicha.shouldShowPareja(martaConAnios, "pareja, inicio: 1895");
    await otra.close();

    await fichaPage.guardarCambio();

    // Primero lo repintado: así se comprueba que el aviso sigue después
    await fichaPage.shouldShowPareja(martaConAnios, "pareja, inicio: 1895");
    await expect(fichaPage.formularioDeCambio(marta)).toBeHidden();
    await expect(fichaPage.alerta("Esta pareja ya no existe.")).toBeVisible();
  });

  test("quien pasa a Lector con el formulario abierto ve el aviso y las parejas, sin formulario", async ({
    arbol,
    formularioPage,
    fichaPage,
  }) => {
    await crearAMartaYJuan({ arbol, formularioPage, fichaPage }, { nombre: "Eva", apellidos: "Sanz Rey" });
    await fichaPage.anadirPareja("Eva Sanz Rey", { tipo: "pareja" });
    await fichaPage.shouldShowPareja("Eva Sanz Rey", "pareja");
    await fichaPage.rellenarPareja(martaConAnios, { tipo: "casados", inicio: "1890" });

    // La aplicación todavía no permite cambiar un rol
    const roles = ejecutarSql("update public.miembros set rol = 'lector' where arbol_id = :'arbol' returning rol;", {
      arbol: idDelArbol(arbol),
    });
    expect(roles).toEqual(["lector"]);
    await fichaPage.guardarPareja();

    await expect(fichaPage.elegida).toBeHidden();
    await expect(fichaPage.alerta("Tu rol en este árbol solo permite consultar.")).toBeVisible();
    await fichaPage.shouldShowPareja("Eva Sanz Rey", "pareja");
    await expect(fichaPage.parejas.getByRole("listitem")).toHaveCount(1);
    await expect(fichaPage.parejas.getByRole("button")).toHaveCount(0);
  });

  test("si la persona elegida ya no existe, se vacía solo ese campo", async ({
    arbol,
    formularioPage,
    fichaPage,
  }) => {
    await crearAMartaYJuan({ arbol, formularioPage, fichaPage });
    await fichaPage.rellenarPareja(martaConAnios, { tipo: "casados", inicio: "1890" });

    // La aplicación todavía no permite borrar una ficha
    const borradas = ejecutarSql("delete from public.personas where arbol_id = :'arbol' and nombre = 'Marta' returning nombre;", {
      arbol: idDelArbol(arbol),
    });
    expect(borradas).toEqual(["Marta"]);
    await fichaPage.guardarPareja();

    await expect(fichaPage.alerta(`${marta} ya no está disponible.`)).toBeVisible();
    await expect(fichaPage.elegida.getByRole("option", { name: martaConAnios })).toHaveCount(0);
    await expect(fichaPage.elegida).toHaveValue("");
    await expect(fichaPage.campoDeRelacion("tipo")).toHaveValue("casados");
    await expect(fichaPage.campoDeRelacion("inicio")).toHaveValue("1890");
  });
});
