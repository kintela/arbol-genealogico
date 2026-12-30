/** El aviso permanente de RF-33, hasta que se puedan borrar el árbol y la cuenta. */
export function AvisoDePruebas() {
  return (
    <aside aria-label="Aviso sobre los datos" className="rounded border-2 border-amber-500 p-4">
      <p>
        Versión en pruebas: en las fichas usa solo datos ficticios. Tu email se guarda para darte acceso y todavía no se
        pueden borrar los datos.
      </p>
    </aside>
  );
}
