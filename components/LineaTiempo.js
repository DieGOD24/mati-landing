import { ESTADOS, FLUJO, fechasPorEstado } from '../lib/flujoPedido';
import { fechaLarga } from '../lib/tienda';

// Pasos del pedido con la fecha real en que llegó a cada uno.
export default function LineaTiempo({ pedido }) {
  const fechas = fechasPorEstado(pedido);
  const actual = FLUJO.indexOf(pedido.estado);
  return (
    <ol className="linea-tiempo" aria-label="Estado del pedido">
      {FLUJO.map((estado, i) => (
        <li key={estado} className={i <= actual ? 'hecho' : undefined} aria-current={i === actual ? 'step' : undefined}>
          <span className="punto" />
          <b>{ESTADOS[estado].nombre}</b>
          <small>{fechas[estado] ? fechaLarga(fechas[estado], true) : 'Pendiente'}</small>
        </li>
      ))}
    </ol>
  );
}
