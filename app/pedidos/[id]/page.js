import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import Header from '../../../components/Header';
import VaciarCarrito from '../../../components/VaciarCarrito';
import { tienda } from '../../../lib/contenido';
import { pedidoDe } from '../../../lib/pedidos';
import { usuarioActual } from '../../../lib/sesion';
import { ESTADOS, PASOS_PEDIDO, cancelable, describirPago, fechaLarga, formatoCOP } from '../../../lib/tienda';
import { cancelar } from '../../acciones';

export const metadata = { title: 'Pedido · Mati' };

export default async function DetallePedido({ params }) {
  const { id } = await params;
  const usuario = await usuarioActual();
  if (!usuario) redirect(`/ingresar?siguiente=/pedidos/${encodeURIComponent(id)}`);
  const pedido = await pedidoDe(usuario.id, id);
  if (!pedido) notFound();

  const estado = ESTADOS[pedido.estado];
  const pagado = pedido.estado === 'pagado';

  return (
    <>
      <Header />
      {pagado && <VaciarCarrito />}
      <main className="pagina-tienda pagina-estrecha">
        <Link href="/pedidos" className="enlace-sutil">
          ← Mis pedidos
        </Link>

        <section className={`confirmacion confirmacion-${pedido.estado}`}>
          <span className="confirmacion-icono" aria-hidden="true">
            {pagado ? '✓' : pedido.estado === 'rechazado' ? '!' : '↺'}
          </span>
          <div>
            <span className="eyebrow">Pedido {pedido.id}</span>
            <h1>{pagado ? '¡Listo, tu Mati está reservada!' : estado.nombre}</h1>
            <p>{estado.texto}</p>
            {pedido.pago.motivo && <p className="confirmacion-motivo">{pedido.pago.motivo}</p>}
          </div>
        </section>

        {pagado && (
          <ol className="linea-tiempo" aria-label="Estado del envío">
            {PASOS_PEDIDO.map((paso, i) => (
              <li key={paso} className={i === 0 ? 'hecho' : undefined}>
                <span className="punto" />
                <b>{paso}</b>
                {i === 0 && <small>{fechaLarga(pedido.creado, true)}</small>}
                {i === 1 && <small>{tienda.despacho}</small>}
              </li>
            ))}
          </ol>
        )}

        <div className="detalle-grid">
          <section className="detalle-caja">
            <h2>Productos</h2>
            <ul className="carrito-lineas">
              {pedido.lineas.map((l) => (
                <li key={l.id}>
                  <span>
                    {l.cantidad} × {l.nombre}
                    <small>{formatoCOP(l.precioUnitario)} c/u</small>
                  </span>
                  <b>{formatoCOP(l.subtotal)}</b>
                </li>
              ))}
            </ul>
            <dl className="resumen">
              <div>
                <dt>Subtotal</dt>
                <dd>{formatoCOP(pedido.subtotal)}</dd>
              </div>
              <div>
                <dt>Envío</dt>
                <dd>{pedido.envio ? formatoCOP(pedido.envio) : 'Gratis'}</dd>
              </div>
              <div className="resumen-total">
                <dt>Total</dt>
                <dd>{formatoCOP(pedido.total)}</dd>
              </div>
            </dl>
          </section>

          <section className="detalle-caja">
            <h2>Pago</h2>
            <dl className="datos">
              <dt>Método</dt>
              <dd>{describirPago(pedido.pago)}</dd>
              <dt>Referencia</dt>
              <dd>
                <code>{pedido.pago.referencia}</code>
              </dd>
              <dt>Fecha</dt>
              <dd>{fechaLarga(pedido.pago.fecha, true)}</dd>
              {pedido.reembolso && (
                <>
                  <dt>Reembolso</dt>
                  <dd>
                    {formatoCOP(pedido.reembolso.monto)} · <code>{pedido.reembolso.referencia}</code>
                  </dd>
                </>
              )}
            </dl>

            <h2>Envío</h2>
            <dl className="datos">
              <dt>Recibe</dt>
              <dd>{pedido.datosEnvio.nombre}</dd>
              <dt>Celular</dt>
              <dd>{pedido.datosEnvio.telefono}</dd>
              <dt>Dirección</dt>
              <dd>
                {pedido.datosEnvio.direccion}, {pedido.datosEnvio.ciudad}
              </dd>
              {pedido.datosEnvio.notas && (
                <>
                  <dt>Notas</dt>
                  <dd>{pedido.datosEnvio.notas}</dd>
                </>
              )}
            </dl>
          </section>
        </div>

        <div className="detalle-acciones">
          {pedido.estado === 'rechazado' && (
            <Link href="/tienda/pagar" className="btn btn-main">
              Intentar de nuevo
            </Link>
          )}
          {cancelable(pedido) && (
            <form action={cancelar}>
              <input type="hidden" name="id" value={pedido.id} />
              <button className="btn btn-ghost">Cancelar pedido y pedir reembolso</button>
            </form>
          )}
          <Link href="/plantas" className="btn btn-ghost">
            Ir a mis plantas
          </Link>
        </div>
      </main>
    </>
  );
}
