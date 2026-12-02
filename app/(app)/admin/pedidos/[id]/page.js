import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import AccionesEquipo from '../../../../../components/AccionesEquipo';
import HistorialPedido from '../../../../../components/HistorialPedido';
import LineaTiempo from '../../../../../components/LineaTiempo';
import { ESTADOS, accionesPara } from '../../../../../lib/flujoPedido';
import { pedidoParaEquipo } from '../../../../../lib/pedidos';
import { esAdmin } from '../../../../../lib/roles';
import { usuarioActual } from '../../../../../lib/sesion';
import { TIPOS_DOCUMENTO, describirPago, fechaLarga, formatoCOP } from '../../../../../lib/tienda';

export const metadata = { title: 'Pedido · Operación · Mati' };

export default async function PedidoEquipo({ params }) {
  const { id } = await params;
  const usuario = await usuarioActual();
  if (!usuario) redirect(`/ingresar?siguiente=/admin/pedidos/${encodeURIComponent(id)}`);
  if (!esAdmin(usuario)) redirect('/plantas');
  const pedido = await pedidoParaEquipo(id);
  if (!pedido) notFound();

  const acciones = accionesPara(pedido, 'equipo');
  const cerrado = pedido.estado === 'rechazado' || pedido.estado === 'cancelado';

  return (
    <main className="pagina-app">
      <Link href="/admin" className="enlace-sutil">
        ← Operación
      </Link>

      <div className="app-encabezado">
        <div>
          <span className="eyebrow">Pedido {pedido.id}</span>
          <h1>{pedido.cliente.nombre}</h1>
          <p>
            Creado el {fechaLarga(pedido.creado, true)} ·{' '}
            <span className={`estado estado-${pedido.estado}`}>{ESTADOS[pedido.estado]?.nombre}</span>
          </p>
        </div>
        <Link href={`/comprobante/${pedido.id}`} className="btn btn-ghost">
          Ver comprobante
        </Link>
      </div>

      {!cerrado && <LineaTiempo pedido={pedido} />}

      <section className="detalle-caja">
        <h2>Siguiente paso</h2>
        {acciones.length ? (
          <AccionesEquipo pedidoId={pedido.id} acciones={acciones} />
        ) : (
          <p className="sin-alertas">
            {pedido.estado === 'enviado'
              ? 'Falta que el cliente confirme que lo recibió, o márcalo como entregado.'
              : 'Este pedido está cerrado: no tiene más pasos.'}
          </p>
        )}
      </section>

      <div className="detalle-grid">
        <section className="detalle-caja">
          <h2>Cliente y envío</h2>
          <dl className="datos">
            <dt>Cuenta</dt>
            <dd>
              {pedido.cliente.nombre} · {pedido.cliente.correo}
            </dd>
            {pedido.comprador && (
              <>
                <dt>Documento</dt>
                <dd>
                  {TIPOS_DOCUMENTO[pedido.comprador.tipoDocumento]?.replace(' (empresa)', '')} {pedido.comprador.documento}
                </dd>
                <dt>Comprobante a</dt>
                <dd>{pedido.comprador.correo}</dd>
              </>
            )}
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

        <section className="detalle-caja">
          <h2>Productos y pago</h2>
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
          <dl className="datos">
            <dt>Total</dt>
            <dd>
              <b>{formatoCOP(pedido.total)}</b> (envío {pedido.envio ? formatoCOP(pedido.envio) : 'gratis'})
            </dd>
            <dt>Pago</dt>
            <dd>
              {describirPago(pedido.pago)} · {pedido.pago.aprobado ? 'aprobado' : 'rechazado'}
            </dd>
            <dt>Referencia</dt>
            <dd>
              <code>{pedido.pago.referencia}</code>
            </dd>
            {pedido.reembolso && (
              <>
                <dt>Reembolso</dt>
                <dd>
                  {formatoCOP(pedido.reembolso.monto)} · <code>{pedido.reembolso.referencia}</code>
                </dd>
              </>
            )}
          </dl>
        </section>
      </div>

      <HistorialPedido pedido={pedido} paraEquipo />
    </main>
  );
}
