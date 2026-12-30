import { useId } from "react";

type Props = {
  nombre: string;
  etiqueta: string;
  valorInicial: string;
  obligatorio?: boolean;
  ayuda?: string;
  error?: string;
  tipo?: "text" | "email" | "password";
  autoCompletar?: string;
};

/** Sin `required`: los errores son siempre los del servidor, unidos a su campo. */
export function Campo({ nombre, etiqueta, valorInicial, obligatorio, ayuda, error, tipo, autoCompletar = "off" }: Props) {
  const id = useId();
  const idAyuda = `${id}ayuda`;
  const idError = `${id}error`;
  const descripciones = [ayuda && idAyuda, error && idError].filter(Boolean).join(" ");
  return (
    <div className="flex w-full flex-col gap-1">
      <label htmlFor={id}>{etiqueta}</label>
      <input
        id={id}
        name={nombre}
        type={tipo}
        defaultValue={valorInicial}
        autoComplete={autoCompletar}
        aria-required={obligatorio}
        aria-invalid={Boolean(error)}
        aria-describedby={descripciones || undefined}
        className="rounded border px-3 py-2"
      />
      {ayuda && <p id={idAyuda} className="text-sm opacity-70">{ayuda}</p>}
      {error && <p id={idError} role="alert" className="text-sm">{error}</p>}
    </div>
  );
}
