// SQL de administración contra la base de datos LOCAL, con psql dentro del contenedor (sin dependencias).
import { execFileSync } from "node:child_process";

const CONTENEDOR = "supabase_db_arbol-genealogico";

/**
 * Ejecuta `sql` como `postgres` y devuelve las filas, con las columnas separadas por «|».
 * Los valores van aparte y se citan en el SQL como :'nombre', para no concatenarlos.
 */
export function ejecutarSql(sql: string, valores: Record<string, string> = {}): string[] {
  const variables = Object.entries(valores).flatMap(([nombre, valor]) => ["-v", `${nombre}=${valor}`]);
  const salida = execFileSync(
    // eslint-disable-next-line sonarjs/no-os-command-from-path -- PATH del usuario, igual que gh o vercel
    "docker",
    ["exec", "-i", CONTENEDOR, "psql", "-U", "postgres", "-d", "postgres", "-qtA", "-v", "ON_ERROR_STOP=1", ...variables],
    { input: sql, encoding: "utf8" },
  );
  return salida.split("\n").filter(Boolean);
}
