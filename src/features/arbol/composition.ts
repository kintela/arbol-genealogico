// Conecta los casos de uso con sus adaptadores. 
// Solo servidor: lo importan actions.ts y los Server Components.
// Es donde se montan las piezas: elige el repositorio concreto y se lo pasa a cada caso de uso
import { createClient } from "@/lib/supabase/server";
import { BusinessError } from "@/shared/observability/errors";
import { reportError } from "@/shared/observability/report";
import { trackBusinessMetric } from "@/shared/observability/track";
import { anadirPareja as anadirParejaCon } from "./application/anadir-pareja";
import { anadirProgenitor as anadirProgenitorCon } from "./application/anadir-progenitor";
import type { Avisar } from "./application/aplicar";
import { cambiarPareja as cambiarParejaCon } from "./application/cambiar-pareja";
import { crearArbol as crearArbolCon } from "./application/crear-arbol";
import { crearPersona as crearPersonaCon } from "./application/crear-persona";
import { editarPersona as editarPersonaCon } from "./application/editar-persona";
import { listarArboles as listarArbolesCon } from "./application/listar-arboles";
import { listarPersonas as listarPersonasCon } from "./application/listar-personas";
import { quitarPareja as quitarParejaCon } from "./application/quitar-pareja";
import { quitarProgenitor as quitarProgenitorCon } from "./application/quitar-progenitor";
import { renombrarArbol as renombrarArbolCon } from "./application/renombrar-arbol";
import { verFicha as verFichaCon } from "./application/ver-ficha";
import { verParejas as verParejasCon } from "./application/ver-parejas";
import type { FiliacionPedida } from "./domain/arbol";
import type { ArbolId } from "./domain/arbol-id";
import type { CambioPedido, Pedido, Retirada } from "./domain/emparejar";
import { fechaEnMadrid } from "./domain/fecha-parcial";
import type { EntradaPersona } from "./domain/persona";
import { leerPersonaId, type PersonaId } from "./domain/persona-id";
import { createSupabaseArbolRepository } from "./infrastructure/supabase-arbol-repository";
import { createSupabaseMisArbolesRepository } from "./infrastructure/supabase-mis-arboles-repository";

/** Un id que genera la aplicación tiene que pasar por la misma comprobación que los de fuera. */
function exigirId<Id>(id: Id | null): Id {
  if (!id) throw new BusinessError("arbol.datos_corruptos", "El identificador generado no es un UUID");
  return id;
}

export const avisarDesacuerdo: Avisar = (error) => {
  reportError(error, { feature: "arbol" });
  trackBusinessMetric("arbol.desacuerdo", 1, { motivo: error.message });
};

// Los repositorios se crean en cada petición, con la sesión de quien pregunta. Una sesión anulada no se
// borra aquí: repintaría la pantalla y se perdería lo escrito (RF-48)
const cliente = () => createClient({ conservarSesion: true });
const arboles = async () => createSupabaseArbolRepository(await cliente());
const puertos = async () => ({ repo: await arboles(), avisar: avisarDesacuerdo });

const hoy = () => fechaEnMadrid(new Date());
const nuevoId = (): PersonaId => exigirId(leerPersonaId(crypto.randomUUID()));

export const listarPersonas = async (arbolId: ArbolId | null) => listarPersonasCon(await arboles())(arbolId);

export const verFicha = async (arbolId: ArbolId | null, id: PersonaId | null) => verFichaCon(await arboles())(arbolId, id);

export const verParejas = async (arbolId: ArbolId | null, id: PersonaId | null) => verParejasCon(await arboles())(arbolId, id);

export const crearPersona = async (arbolId: ArbolId | null, entrada: EntradaPersona) =>
  crearPersonaCon(await puertos())(arbolId, entrada, { id: nuevoId(), hoy: hoy() });
export const editarPersona = async (arbolId: ArbolId | null, id: PersonaId | null, entrada: EntradaPersona) =>
  editarPersonaCon(await puertos())(arbolId, { id, entrada, hoy: hoy() });
export const anadirProgenitor = async (arbolId: ArbolId | null, filiacion: FiliacionPedida) =>
  anadirProgenitorCon(await puertos())(arbolId, filiacion);
export const quitarProgenitor = async (arbolId: ArbolId | null, filiacion: FiliacionPedida) =>
  quitarProgenitorCon(await puertos())(arbolId, filiacion);

export const anadirPareja = async (arbolId: ArbolId | null, pedido: Pedido) =>
  anadirParejaCon(await puertos())(arbolId, pedido, hoy());

export const cambiarPareja = async (arbolId: ArbolId | null, pedido: CambioPedido) =>
  cambiarParejaCon(await puertos())(arbolId, pedido, hoy());

export const quitarPareja = async (arbolId: ArbolId | null, retirada: Retirada) =>
  quitarParejaCon(await puertos())(arbolId, retirada);

export const renombrarArbol = async (arbolId: ArbolId | null, nombre: string) =>
  renombrarArbolCon(await puertos())(arbolId, nombre);

const misArboles = async () => createSupabaseMisArbolesRepository(await cliente());

export const listarArboles = async () => listarArbolesCon(await misArboles())();
export const crearArbol = async (nombre: string) => crearArbolCon({ repo: await misArboles(), avisar: avisarDesacuerdo })(nombre);
