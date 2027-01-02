// Carga única del Excel de la familia (spec 005). Uso: npm run excel -- informe "<Excel>" "<carpeta privada>"
// Después: `cargar` y `comparar` "<carpeta privada>", en local o, con --produccion, en la real.
// `aprobar` y todo lo que lleve --produccion solo lo ejecuta el usuario, en su terminal.
// Vite resuelve los imports sin extensión y con «@/», así el script usa las reglas del dominio tal cual (P2).
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { runnerImport } from "vite";

const desde = (ruta) => fileURLToPath(new URL(ruta, import.meta.url));
const { module } = await runnerImport(desde("./importar-excel/principal.ts"), {
  configFile: false,
  root: desde(".."),
  resolve: { alias: { "@": desde("../src") } },
});

// Lee una línea de la terminal misma, no de la entrada estándar, y espera a que se escriba. Lo hace `bash`, que
// con -s no enseña lo tecleado y deja la terminal como estaba aunque se interrumpa.
function leer(pregunta, oculto) {
  process.stdout.write(pregunta);
  const orden = `IFS= read -r ${oculto ? "-s " : ""}linea < /dev/tty && printf %s "$linea"`;
  const leido = execFileSync("/bin/bash", ["-c", orden], { encoding: "utf8" });
  if (oculto) process.stdout.write("\n");
  return leido;
}

process.exitCode = module.ejecutar(process.argv.slice(2), {
  repositorio: desde(".."),
  escribir: (linea) => process.stdout.write(`${linea}\n`),
  interactivo: Boolean(process.stdin.isTTY && process.stdout.isTTY),
  preguntar: (pregunta) => leer(pregunta, false).trim(),
  preguntarSecreto: (pregunta) => leer(pregunta, true),
});
