import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import VaciarCarrito from '../../../../components/VaciarCarrito';
import HistorialPedido from '../../../../components/HistorialPedido';
import LineaTiempo from '../../../../components/LineaTiempo';
import { tienda } from '../../../../lib/contenido';
import { ACCIONES, accionesPara, datosDeEnvio } from '../../../../lib/flujoPedido';
import { pedidoDe } from '../../../../lib/pedidos';
import { esAdmin } from '../../../../lib/roles';
import { usuarioActual } from '../../../../lib/sesion';
import { ESTADOS, TIPOS_DOCUMENTO, describirPago, fechaLarga, formatoCOP } from '../../../../lib/tienda';
import { moverMiPedido } from '../../../acciones';

export const metadata = { title: 'Pedido · Mati' };

export default async function DetallePedido({ params }) {
  const { id } = await params;
  const usuario = await usuarioActual();
  if (!usuario) redirect(`/ingresar?siguiente=/pedidos/${encodeURIComponent(id)}`);
  // El equipo ve los pedidos en su panel.
  if (esAdmin(usuario)) redirect(`/admin/pedidos/${encodeURIComponent(id)}`);
  const pedido = await pedidoDe(usuario.id, id);
  if (!pedido) notFound();

  const estado = ESTADOS[pedido.estado];
  const pagado = pedido.estado === 'pagado';
  const cerrado = pedido.estado === 'rechazado' || pedido.estado === 'cancelado';
  const envio = datosDeEnvio(pedido);

  return (
    <>
      {pagado && <VaciarCarrito />}
      <main className="pagina-tienda pagina-estrecha">
        <Link href="/pedidos" className="enlace-sutil">
          ← Mis pedidos
        </Link>

        <section className={`confirmacion confirmacion-${pedido.estado}`}>
          <span className="confirmacion-icono" aria-hidden="true">
            {pedido.estado === 'rechazado' ? '!' : pedido.estado === 'cancelado' ? '↺' : '✓'}
          </span>
          <div>
            <span className="eyebrow">Pedido {pedido.id}</span>
            <h1>{pagado ? '¡Listo, recibimos tu pago!' : estado.nombre}</h1>
            <p>{estado.texto}</p>
            {pedido.pago.motivo && <p className="confirmacion-motivo">{pedido.pago.motivo}</p>}
            {envio && (
              <p className="confirmacion-guia">
                Transportadora: <b>{envio.transportadora}</b>
                {envio.guia && (
                  <>
                    {' '}
                    · Guía <code>{envio.guia}</code>
                  </>
                )}
              </p>
            )}
          </div>
        </section>

        {!cerrado && (
          <>
            <LineaTiempo pedido={pedido} />
            {['pagado', 'confirmado', 'preparacion'].includes(pedido.estado) && (
              <p className="nota-despacho">{tienda.despacho}</p>
            )}
          </>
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
            {pedido.comprador && (
              <>
                <h2>Comprador</h2>
                <dl className="datos">
                  <dt>Documento</dt>
                  <dd>
                    {TIPOS_DOCUMENTO[pedido.comprador.tipoDocumento]?.replace(' (empresa)', '')} {pedido.comprador.documento}
                  </dd>
                  <dt>Correo</dt>
                  <dd>{pedido.comprador.correo}</dd>
                </dl>
              </>
            )}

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

        <HistorialPedido pedido={pedido} />

        <div className="detalle-acciones">
          <Link href={`/comprobante/${pedido.id}`} className={pedido.estado === 'rechazado' ? 'btn btn-ghost' : 'btn btn-main'}>
            Ver comprobante
          </Link>
          {pedido.estado === 'rechazado' && (
            <Link href="/tienda/pagar" className="btn btn-main">
              Intentar de nuevo
            </Link>
          )}
          {accionesPara(pedido, 'cliente').map((accion) => (
            <form key={accion} action={moverMiPedido}>
              <input type="hidden" name="id" value={pedido.id} />
              <input type="hidden" name="accion" value={accion} />
              <button className={accion === 'recibir' ? 'btn btn-main' : 'btn btn-ghost'}>{ACCIONES[accion].boton}</button>
            </form>
          ))}
          <Link href="/plantas" className="btn btn-ghost">
            Ir a mis plantas
          </Link>
        </div>
      </main>
    </>
  );
}
