// Árboles ficticios contra Supabase LOCAL. Se montan con SQL de administración: ningún rol puede
// hacerse miembro por la API (RF-29).
import { randomUUID } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { clienteNuevo, emailNuevo } from "./cuentas";
import { ejecutarSql } from "./sql";


export type Cuenta = { id: string; cliente: SupabaseClient };
export type Rol = "propietario" | "editor" | "lector";

/** Cuenta confirmada y con la sesión iniciada en su propio cliente. */
export async function cuentaNueva(): Promise<Cuenta> {
  const email = emailNuevo();
  const frase = randomUUID(); // nadie la teclea: solo sirve para esta sesión
  const alta = await clienteNuevo("secreta").auth.admin.createUser({ email, password: frase, email_confirm: true });
  if (alta.error) throw alta.error;

  const cliente = clienteNuevo();
  const { error } = await cliente.auth.signInWithPassword({ email, password: frase });
  if (error) throw error;
  return { id: alta.data.user.id, cliente };
}

/** Además, ha elegido contraseña como en la aplicación: es un cambio de la que tenía al crearse. */
export async function cuentaCompleta(): Promise<Cuenta> {
  const cuenta = await cuentaNueva();
  const { error } = await cuenta.cliente.auth.updateUser({ password: randomUUID() });
  if (error) throw error;
  return cuenta;
}

export function hacerMiembro(arbolId: string, cuenta: Cuenta, rol: Rol): void {
  ejecutarSql("insert into public.miembros (arbol_id, usuario_id, rol) values (:'arbol', :'usuario', :'rol');", {
    arbol: arbolId,
    usuario: cuenta.id,
    rol,
  });
}

export function arbolDe(propietario: Cuenta, nombre: string): string {
  const id = randomUUID();
  ejecutarSql("insert into public.arboles (id, nombre, propietario_id) values (:'id', :'nombre', :'propietario');", {
    id,
    nombre,
    propietario: propietario.id,
  });
  hacerMiembro(id, propietario, "propietario");
  return id;
}

export function personaEn(arbolId: string, nombre: string, nacimiento = ""): string {
  const id = randomUUID();
  ejecutarSql("insert into public.personas (id, arbol_id, nombre, nacimiento) values (:'id', :'arbol', :'nombre', :'nacimiento');", {
    id,
    arbol: arbolId,
    nombre,
    nacimiento,
  });
  return id;
}

export function progenitorDe(arbolId: string, hijoId: string, progenitorId: string): void {
  ejecutarSql("insert into public.filiaciones (arbol_id, hijo_id, progenitor_id) values (:'arbol', :'hijo', :'progenitor');", {
    arbol: arbolId,
    hijo: hijoId,
    progenitor: progenitorId,
  });
}

/** Las dos personas, como las guarda la tabla: la de id menor primero. */
export function parOrdenado(una: string, otra: string): { persona_a_id: string; persona_b_id: string } {
  const [a, b] = [una, otra].sort() as [string, string];
  return { persona_a_id: a, persona_b_id: b };
}

export function parejaDe(arbolId: string, una: string, otra: string, tipo = "casados"): string {
  const id = randomUUID();
  const { persona_a_id, persona_b_id } = parOrdenado(una, otra);
  ejecutarSql("insert into public.parejas (id, arbol_id, persona_a_id, persona_b_id, tipo) values (:'id', :'arbol', :'a', :'b', :'tipo');", {
    id,
    arbol: arbolId,
    a: persona_a_id,
    b: persona_b_id,
    tipo,
  });
  return id;
}
