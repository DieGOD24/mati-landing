import { entrarDemo } from '../app/acciones';
import { CUENTAS_DEMO } from '../lib/contenido';

// Franja de las cuentas demo: muestra el perfil actual y deja cambiar a otro.
export default function BarraDemo({ usuario }) {
  if (!usuario.demo) return null;
  const actual = CUENTAS_DEMO.find((c) => c.correo === usuario.correo || c.tipo === usuario.tipo);

  return (
    <aside className="demo-barra-superior">
      <div className="demo-barra-info">
        <span className="demo-barra-icono">{actual?.icono || '🌱'}</span>
        <div>
          <b>Modo Demo: {usuario.nombre}</b>
          <span>{actual?.rol || 'Simulación interactiva'}</span>
        </div>
      </div>

      <div className="demo-barra-cambio">
        <span className="demo-barra-label">Cambiar consumidor:</span>
        <div className="demo-barra-botones">
          {CUENTAS_DEMO.map((c) => (
            <form key={c.tipo} action={entrarDemo}>
              <input type="hidden" name="tipo" value={c.tipo} />
              <button
                type="submit"
                className={`btn-switcher ${actual?.tipo === c.tipo ? 'activo' : ''}`}
                title={`${c.rol}: ${c.planta}`}
              >
                <span>{c.icono}</span> {c.nombre.split(' ')[0]}
              </button>
            </form>
          ))}
        </div>
      </div>
    </aside>
  );
}
