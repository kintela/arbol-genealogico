/** La advertencia permanente de RF-15: la monta el layout de todas las pantallas del árbol. */
export function AvisoTemporal() {
  return (
    <aside aria-label="Aviso sobre los datos" className="rounded border-2 border-amber-500 p-4">
      <ul className="list-disc pl-5">
        <li>Los datos pueden desaparecer en cualquier momento.</li>
        <li>Cualquier persona puede verlos y cambiarlos.</li>
        <li>Usa solo datos ficticios.</li>
      </ul>
    </aside>
  );
}
