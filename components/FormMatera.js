'use client';

import { useActionState } from 'react';
import { nuevaClaveMatera, registrarMatera } from '../app/acciones';

// La clave solo se ve una vez: en la base de datos queda cifrada.
function ClaveNueva({ codigo, clave }) {
  return (
    <div className="clave-nueva" role="status">
      <b>Matera {codigo} lista</b>
      <span>Copia esta clave en el firmware de la ESP32. No la volveremos a mostrar.</span>
      <code>
        #define MATI_CODIGO &quot;{codigo}&quot;
        <br />
        #define MATI_CLAVE &quot;{clave}&quot;
      </code>
    </div>
  );
}

// Registrar una matera nueva (código automático o escrito por el equipo).
export default function FormMatera() {
  const [estado, accion, enviando] = useActionState(registrarMatera, {});
  return (
    <form action={accion} className="form-matera">
      <div className="campos-2">
        <label className="campo">
          <span>Código (opcional)</span>
          <input name="codigo" placeholder="Automático" maxLength={7} defaultValue={estado.valores?.codigo} autoCapitalize="characters" />
          <small>Si lo dejas vacío, usamos el siguiente libre.</small>
        </label>
        <label className="campo">
          <span>Nota</span>
          <input name="nota" placeholder="Prototipo del equipo" maxLength={60} defaultValue={estado.valores?.nota} />
          <small>Para reconocerla en esta lista.</small>
        </label>
      </div>
      {estado.error && (
        <p className="aviso" role="alert">
          {estado.error}
        </p>
      )}
      {estado.clave && <ClaveNueva codigo={estado.codigo} clave={estado.clave} />}
      <button className="btn btn-main" disabled={enviando}>
        {enviando ? 'Registrando…' : 'Registrar matera'}
      </button>
    </form>
  );
}

// Genera otra clave para una matera (por ejemplo, si se perdió la anterior).
export function BotonNuevaClave({ codigo }) {
  const [estado, accion, enviando] = useActionState(nuevaClaveMatera, {});
  return (
    <form action={accion} className="nueva-clave">
      <input type="hidden" name="codigo" value={codigo} />
      {estado.clave ? (
        <ClaveNueva codigo={codigo} clave={estado.clave} />
      ) : (
        <button className="btn btn-ghost btn-sm" disabled={enviando}>
          {enviando ? 'Generando…' : 'Nueva clave'}
        </button>
      )}
      {estado.error && <small className="error">{estado.error}</small>}
    </form>
  );
}
