import { ESTADOS } from '../lib/flujoPedido';
import { fechaLarga } from '../lib/tienda';

const quien = (e, paraEquipo) => {
  if (e.por === 'cliente') return paraEquipo ? 'El cliente' : 'Tú';
  if (e.por === 'equipo') return paraEquipo && e.responsable ? e.responsable : 'Equipo Mati';
  return 'Sistema de pagos';
};

// Registro de cada cambio del pedido: qué pasó, cuándo y quién lo hizo.
export default function HistorialPedido({ pedido, paraEquipo = false }) {
  const eventos = [...(pedido.historial || [])].reverse();
  return (
    <section className="detalle-caja historial-pedido">
      <h2>Historial del pedido</h2>
      <ol>
        {eventos.map((e, i) => (
          <li key={i}>
            <span className={`estado estado-${e.estado}`}>{ESTADOS[e.estado]?.nombre || e.estado}</span>
            <div>
              <small>
                {fechaLarga(e.fecha, true)} · {quien(e, paraEquipo)}
              </small>
              {e.transportadora && (
                <span>
                  {e.transportadora}
                  {e.guia ? ` · guía ${e.guia}` : ''}
                </span>
              )}
              {e.nota && <span>{e.nota}</span>}
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
