import Link from "next/link";
import type { ResumenArbol } from "../domain/arboles";
import { rutaDeArbol } from "./rutas";
import { NOMBRES_DE_ROL } from "./textos";

type Props = { arboles: readonly ResumenArbol[]; puedeCrear: boolean };

export function MisArboles({ arboles, puedeCrear }: Props) {
  return (
    <section className="flex flex-col items-start gap-4">
      {arboles.length === 0 ? (
        <p>Todavía no tienes ningún árbol.</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {arboles.map(({ id, nombre, rol }) => (
            <li key={id}>
              <Link href={rutaDeArbol(id)} className="underline">{nombre}</Link> · {NOMBRES_DE_ROL[rol]}
            </li>
          ))}
        </ul>
      )}
      {puedeCrear && <Link href="/arboles/nuevo" className="rounded border px-4 py-2">Crear árbol</Link>}
    </section>
  );
}
