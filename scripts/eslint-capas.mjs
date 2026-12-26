// Vigila la arquitectura (ver «Estructura» en AGENTS.md): las dependencias van siempre hacia el dominio.
//   domain ← application ← infrastructure / presentation ← composition.ts
// Las features sin capas (p. ej. auth) son válidas: solo se comprueba que nadie importe de otra feature.
import path from "node:path";

const CAPAS = {
  domain: ["domain"],
  application: ["domain", "application"],
  infrastructure: ["domain", "application", "infrastructure"],
  presentation: ["domain", "application", "presentation", "composition"],
  composition: ["domain", "application", "infrastructure", "presentation", "composition"],
};
const NUCLEO = ["domain", "application"];
// Lo único de fuera de la feature que puede usar el núcleo: código puro
const SHARED_PURO = /^shared\/(utils|types|constants)\/|^shared\/observability\/errors$/;

const sinExtension = (ruta) => ruta.replace(/\.[cm]?[jt]sx?$/, "");

/** Sitúa una ruta relativa a src/ (con "/") en su zona, feature y capa. */
function situar(ruta) {
  const [zona, feature, tercero] = sinExtension(ruta).split("/");
  if (zona !== "features") return { zona };
  return { zona, feature, capa: Object.hasOwn(CAPAS, tercero ?? "") ? tercero : null };
}

/** Ruta relativa a src/ del import, o null si es un paquete o está fuera de src/. */
function resolver(origen, especificador) {
  if (especificador.startsWith("@/")) return path.posix.normalize(especificador.slice(2));
  if (!especificador.startsWith(".")) return null;
  const ruta = path.posix.join(path.posix.dirname(origen), especificador);
  return ruta.startsWith("..") ? null : ruta;
}

function errorDePaquete(desde, especificador, paquetesNucleo) {
  if (!NUCLEO.includes(desde.capa) || especificador.startsWith(".")) return null;
  const permitido = paquetesNucleo.some((p) => especificador === p || especificador.startsWith(`${p}/`));
  return permitido ? null : `${desde.capa}/ no puede depender de «${especificador}»: define un puerto en application/ports/ e impleméntalo en infrastructure/.`;
}

function errorEntreFeatures(desde, hacia) {
  if (desde.feature !== hacia.feature) return `La feature «${desde.feature}» no puede importar de «${hacia.feature}»: súbelo a shared/ o únelas en src/app/.`;
  if (!desde.capa || CAPAS[desde.capa].includes(hacia.capa)) return null;
  return `${desde.capa} no puede importar de ${hacia.capa ?? "un fichero sin capa"}: las dependencias van hacia el dominio.`;
}

function errorDeFeature(desde, hacia, destino) {
  if (hacia.zona === "features") return errorEntreFeatures(desde, hacia);
  if (hacia.zona === "app") return "Una feature no puede importar de src/app/ (solo rutas).";
  if (NUCLEO.includes(desde.capa) && !SHARED_PURO.test(sinExtension(destino))) {
    return `${desde.capa}/ solo puede usar código puro de shared/ (utils, types, constants, observability/errors), no «${destino}».`;
  }
  if (desde.capa === "presentation" && destino.startsWith("lib/supabase")) {
    return "presentation/ no habla con Supabase: pide el caso de uso a composition.ts.";
  }
  return null;
}

/** Mensaje de error si `origen` (ruta relativa a src/) no puede importar `especificador`; si puede, null. */
function comprobarImport(origen, especificador, paquetesNucleo = []) {
  const desde = situar(origen);
  const destino = resolver(origen, especificador);
  if (desde.zona === "app") return null;
  if (destino === null) return errorDePaquete(desde, especificador, paquetesNucleo);
  const hacia = situar(destino);
  if (desde.zona === "features") return errorDeFeature(desde, hacia, destino);
  return ["features", "app"].includes(hacia.zona) ? `${desde.zona}/ no puede importar de ${hacia.zona}/.` : null;
}

const regla = {
  meta: { type: "problem", schema: [{ type: "array", items: { type: "string" } }], defaultOptions: [[]], messages: { capa: "{{motivo}}" } },
  create(context) {
    const origen = path.relative(path.join(context.cwd, "src"), context.filename).split(path.sep).join("/");
    const revisar = (nodo) => {
      if (typeof nodo?.value !== "string") return;
      const motivo = comprobarImport(origen, nodo.value, context.options[0]);
      if (motivo) context.report({ node: nodo, messageId: "capa", data: { motivo } });
    };
    return {
      ImportDeclaration: (n) => revisar(n.source),
      ExportNamedDeclaration: (n) => revisar(n.source),
      ExportAllDeclaration: (n) => revisar(n.source),
      ImportExpression: (n) => revisar(n.source),
      TSImportType: (n) => revisar(n.source ?? n.argument?.literal),
    };
  },
};

/** @param paquetesNucleo paquetes de npm que domain/ y application/ pueden usar. Añadir uno exige un ADR. */
export const capas = (paquetesNucleo) => ({
  files: ["src/**/*.{ts,tsx}"],
  plugins: { arquitectura: { rules: { capas: regla } } },
  rules: { "arquitectura/capas": ["error", paquetesNucleo] },
});
