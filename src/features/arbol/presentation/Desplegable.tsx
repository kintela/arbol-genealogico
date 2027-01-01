import { useId } from "react";

type Props = {
  nombre: string;
  etiqueta: string;
  /** La opción sin valor: nada aparece elegido de antemano. */
  sinElegir: string;
  opciones: readonly { readonly valor: string; readonly texto: string }[];
  error?: string;
  valorInicial?: string;
};

/** La lista desplegable que acompaña a `Campo`, con su error unido igual. */
export function Desplegable({ nombre, etiqueta, sinElegir, opciones, error, valorInicial = "" }: Props) {
  const id = useId();
  const idError = `${id}error`;
  return (
    <div className="flex w-full flex-col gap-1">
      <label htmlFor={id}>{etiqueta}</label>
      <select
        id={id}
        name={nombre}
        defaultValue={valorInicial}
        aria-invalid={Boolean(error)}
        aria-describedby={error && idError}
        className="w-full rounded border bg-transparent px-3 py-2"
      >
        <option value="">{sinElegir}</option>
        {opciones.map(({ valor, texto }) => (
          <option key={valor} value={valor}>{texto}</option>
        ))}
      </select>
      {error && <p id={idError} role="alert" className="text-sm">{error}</p>}
    </div>
  );
}
