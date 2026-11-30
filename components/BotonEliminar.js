'use client';

import { borrarPlanta } from '../app/acciones';

// Pide confirmación antes de borrar: no se puede deshacer.
export default function BotonEliminar({ id, nombre }) {
  return (
    <form
      action={borrarPlanta}
      onSubmit={(ev) => {
        if (!window.confirm(`¿Eliminar a ${nombre} de tus plantas? No se puede deshacer.`)) ev.preventDefault();
      }}
    >
      <input type="hidden" name="id" value={id} />
      <button className="btn btn-ghost btn-sm btn-peligro">Eliminar</button>
    </form>
  );
}
