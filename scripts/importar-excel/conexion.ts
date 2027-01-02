// Con quién habla `psql`: siempre el del contenedor local de Supabase, también hacia producción (P5).
import { execFileSync } from "node:child_process";
import { ErrorDeImportacion } from "./errores";

const CONTENEDOR = "supabase_db_arbol-genealogico";
const OPCIONES_DE_PSQL = ["-qtA", "-v", "ON_ERROR_STOP=1"];
const SALIDA_MAXIMA = 16 * 1024 * 1024;

/** El SQL va por la entrada estándar y lo secreto en el entorno: nada de eso sale en la lista de procesos. */
export type LanzarDocker = (argumentos: readonly string[], opciones: { input: string; env: Record<string, string> }) => string;

export const lanzarDocker: LanzarDocker = (argumentos, { input, env }) =>
  // eslint-disable-next-line sonarjs/no-os-command-from-path -- PATH del usuario, igual que gh o vercel
  execFileSync("docker", [...argumentos], {
    input,
    env: { ...process.env, ...env },
    encoding: "utf8",
    maxBuffer: SALIDA_MAXIMA,
    stdio: "pipe",
  });

export type Destino = { readonly argumentos: readonly string[]; readonly env: Record<string, string> };

export const LOCAL: Destino = {
  argumentos: ["exec", "-i", CONTENEDOR, "psql", "-U", "postgres", "-d", "postgres", ...OPCIONES_DE_PSQL],
  env: {},
};

const NO_VALE = "La cadena de conexión no vale: copia la de «Session pooler» del panel.";

function partesDe(cadena: string): URL {
  const partes = URL.canParse(cadena.trim()) ? new URL(cadena.trim()) : null;
  const vale = partes && /^postgres(ql)?:$/.test(partes.protocol) && partes.hostname && partes.username;
  if (!vale) throw new ErrorDeImportacion(NO_VALE);
  return partes;
}

/**
 * La base de datos real (A2). De la cadena no se usa la contraseña que traiga: es la que se escribe aparte.
 * Todo va en variables del entorno, que `docker exec -e NOMBRE` pasa al contenedor sin ponerlas en los argumentos.
 */
export function destinoDeProduccion(cadena: string, contrasena: string): Destino & { readonly servidor: string } {
  const { hostname, port, username, pathname } = partesDe(cadena);
  const env = {
    PGHOST: hostname,
    PGPORT: port || "5432",
    PGUSER: decodeURIComponent(username),
    PGDATABASE: pathname.slice(1) || "postgres",
    PGPASSWORD: contrasena,
    PGSSLMODE: "require",
    PGCONNECT_TIMEOUT: "15",
  };
  const variables = Object.keys(env).flatMap((nombre) => ["-e", nombre]);
  return { servidor: hostname, env, argumentos: ["exec", "-i", ...variables, CONTENEDOR, "psql", ...OPCIONES_DE_PSQL] };
}
