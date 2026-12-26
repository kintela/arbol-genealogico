// Contexto de sesión para segmentar errores («solo móvil + 3G», «Safari falla más»). Sin datos personales.
type Connection = { effectiveType?: string; saveData?: boolean };
type SessionInput = { connection?: Connection; width: number };

const TABLET_MIN_WIDTH = 640;
const DESKTOP_MIN_WIDTH = 1024;

function viewportOf(width: number): string {
  if (width >= DESKTOP_MIN_WIDTH) return "desktop";
  return width >= TABLET_MIN_WIDTH ? "tablet" : "mobile";
}

export function sessionContext({ connection, width }: SessionInput): Record<string, string> {
  return {
    connection: connection?.effectiveType ?? "desconocida",
    save_data: String(connection?.saveData ?? false),
    viewport: viewportOf(width),
  };
}
