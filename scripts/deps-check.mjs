// Comprueba que docs/dependencies.md está al día con package.json: cada paquete en la sección de su grupo,
// con su rango y para qué sirve, y ninguno de más. Se lanza con `npm run deps:check` (pre-commit y quality).
import { readFileSync } from "node:fs";

const DOC = "docs/dependencies.md";
const GROUPS = ["dependencies", "devDependencies"];

const unquote = (cell = "") => cell.trim().replaceAll("`", "");

/** Filas `| `paquete` | `rango` | para qué | … |` de las secciones «## … (`grupo`)». */
function readDocumented(markdown) {
  const rows = [];
  let group;
  for (const line of markdown.split(/\r?\n/)) {
    if (line.startsWith("## ")) group = GROUPS.find((name) => line.trimEnd().endsWith(`(\`${name}\`)`));
    if (!group || !line.startsWith("| `")) continue;
    const [, name, range, purpose, reason] = line.split("|");
    rows.push({ group, name: unquote(name), range: unquote(range), complete: Boolean(purpose?.trim() && reason?.trim()) });
  }
  return rows;
}

function problemOf({ name, range, group }, rows) {
  const matches = rows.filter((row) => row.name === name);
  if (matches.length === 0) return `falta ${name} (${range}, en ${group})`;
  if (matches.length > 1) return `${name} aparece ${matches.length} veces`;
  const [row] = matches;
  if (row.group !== group) return `${name} está documentado en ${row.group}, pero package.json lo tiene en ${group}`;
  if (row.range !== range) return `${name}: el documento dice ${row.range} y package.json ${range}`;
  return row.complete ? undefined : `${name}: falta para qué sirve o por qué está en ${group}`;
}

const manifest = JSON.parse(readFileSync("package.json", "utf8"));
const declared = GROUPS.flatMap((group) =>
  Object.entries(manifest[group] ?? {}).map(([name, range]) => ({ name, range, group })),
);
const documented = readDocumented(readFileSync(DOC, "utf8"));
const names = new Set(declared.map(({ name }) => name));
const problems = [
  ...declared.map((dependency) => problemOf(dependency, documented)).filter(Boolean),
  ...documented.filter(({ name }) => !names.has(name)).map(({ name }) => `sobra ${name}: ya no está en package.json`),
];

if (problems.length > 0) {
  const list = problems.map((problem) => `  - ${problem}`).join("\n");
  console.error(`${DOC} no está al día con package.json:\n${list}`);
  process.exitCode = 1;
} else {
  console.log(`${DOC} al día: ${declared.length} dependencias.`);
}
