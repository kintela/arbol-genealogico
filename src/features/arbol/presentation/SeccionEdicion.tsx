import { abrirFicha } from "./abrirFicha";
import { FichaNoDisponible } from "./FichaNoDisponible";
import { FormularioPersona } from "./FormularioPersona";

export async function SeccionEdicion({ id }: { id: string }) {
  const ficha = await abrirFicha(id);
  if (!ficha) return <FichaNoDisponible />;
  // La key sale de los datos: si han cambiado, el formulario que Next conservaba oculto se monta de nuevo
  return <FormularioPersona key={JSON.stringify(ficha.persona)} persona={ficha.persona} />;
}
