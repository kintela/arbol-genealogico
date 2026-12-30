// Buzón de Supabase local (Mailpit): lee los correos que habría recibido cada dirección.
const BUZON = "http://127.0.0.1:54324/api/v1";
const ESPERA_MAXIMA_MS = 10_000;
const PAUSA_MS = 100;

export type Correo = { asunto: string; html: string; texto: string };

async function pedir<T>(ruta: string): Promise<T> {
  const respuesta = await fetch(`${BUZON}${ruta}`);
  if (!respuesta.ok) throw new Error(`Mailpit respondió ${respuesta.status}`);
  return (await respuesta.json()) as T;
}

/** Espera a que haya `cuantos` correos para `email` y los devuelve del más antiguo al más reciente. */
export async function correosPara(email: string, cuantos: number): Promise<Correo[]> {
  const limite = Date.now() + ESPERA_MAXIMA_MS;
  const destinatario = `to:"${email}"`;
  const busqueda = `/search?query=${encodeURIComponent(destinatario)}`;

  let { messages } = await pedir<{ messages: { ID: string }[] }>(busqueda);
  while (messages.length < cuantos) {
    if (Date.now() > limite) throw new Error(`Han llegado ${messages.length} correos de ${cuantos}`);
    await new Promise((resolver) => setTimeout(resolver, PAUSA_MS));
    ({ messages } = await pedir<{ messages: { ID: string }[] }>(busqueda));
  }

  const mensajes = messages.toReversed();
  return Promise.all(
    mensajes.map(async ({ ID }) => {
      const mensaje = await pedir<{ Subject: string; HTML: string; Text: string }>(`/message/${ID}`);
      return { asunto: mensaje.Subject, html: mensaje.HTML, texto: mensaje.Text };
    }),
  );
}

/** Código que va detrás de `#codigo=` en el enlace del correo. */
export function codigoDe(correo: Correo): string {
  const codigo = /#codigo=([\w-]+)/.exec(correo.html)?.[1];
  if (!codigo) throw new Error("El correo no trae ningún enlace con #codigo=");
  return codigo;
}
