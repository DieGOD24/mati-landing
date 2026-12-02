import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import BotonImprimir from '../../../components/BotonImprimir';
import { ESTADOS } from '../../../lib/flujoPedido';
import { pedidoParaEquipo } from '../../../lib/pedidos';
import { esAdmin } from '../../../lib/roles';
import { usuarioActual } from '../../../lib/sesion';
import { TIPOS_DOCUMENTO, describirPago, fechaLarga, formatoCOP } from '../../../lib/tienda';

export const metadata = { title: 'Comprobante · Mati' };

// Comprobante de la transacción: lo ve el dueño del pedido o el equipo.
// Es una página sola (sin el menú de la app) para que se imprima limpia.
export default async function Comprobante({ params }) {
  const { id } = await params;
  const usuario = await usuarioActual();
  if (!usuario) redirect(`/ingresar?siguiente=/comprobante/${encodeURIComponent(id)}`);
  const pedido = await pedidoParaEquipo(id);
  const equipo = esAdmin(usuario);
  if (!pedido || (pedido.usuarioId !== usuario.id && !equipo)) notFound();

  const aprobado = pedido.pago.aprobado;
  const volver = equipo && pedido.usuarioId !== usuario.id ? `/admin/pedidos/${pedido.id}` : `/pedidos/${pedido.id}`;
  const c = pedido.comprador;

  return (
    <main className="comprobante-pagina">
      <div className="comprobante-barra no-imprimir">
        <Link href={volver} className="enlace-sutil">
          ← Volver al pedido
        </Link>
        <BotonImprimir />
      </div>

      <article className="comprobante" aria-label={`Comprobante del pedido ${pedido.id}`}>
        <header className="comprobante-cabecera">
          <div className="comprobante-marca">
            <span className="logo-emoji" aria-hidden="true">
              🌱
            </span>
            <div>
              <b>Mati</b>
              <span>La matera que te dice qué necesita tu planta</span>
            </div>
          </div>
          <div className="comprobante-titulo">
            <h1>{aprobado ? 'Comprobante de pago' : 'Comprobante de transacción rechazada'}</h1>
            <dl>
              <dt>Pedido</dt>
              <dd>
                <code>{pedido.id}</code>
              </dd>
              <dt>Fecha</dt>
              <dd>{fechaLarga(pedido.creado, true)}</dd>
              <dt>Estado</dt>
              <dd>{ESTADOS[pedido.estado]?.nombre || pedido.estado}</dd>
            </dl>
          </div>
        </header>

        <section className="comprobante-partes">
          <div>
            <h2>Comprador</h2>
            <p>
              <b>{pedido.cliente?.nombre || pedido.datosEnvio.nombre}</b>
              {c ? (
                <>
                  <span>
                    {TIPOS_DOCUMENTO[c.tipoDocumento]?.replace(' (empresa)', '')} {c.documento}
                  </span>
                  <span>{c.correo}</span>
                </>
              ) : (
                <span>{pedido.cliente?.correo}</span>
              )}
            </p>
          </div>
          <div>
            <h2>Envío</h2>
            <p>
              <b>{pedido.datosEnvio.nombre}</b>
              <span>
                {pedido.datosEnvio.direccion}, {pedido.datosEnvio.ciudad}
              </span>
              <span>Celular {pedido.datosEnvio.telefono}</span>
            </p>
          </div>
        </section>

        <table className="comprobante-tabla">
          <thead>
            <tr>
              <th>Producto</th>
              <th>Cant.</th>
              <th className="col-unitario">Precio unitario</th>
              <th>Subtotal</th>
            </tr>
          </thead>
          <tbody>
            {pedido.lineas.map((l) => (
              <tr key={l.id}>
                <td>
                  {l.nombre}
                  <small className="solo-movil">{formatoCOP(l.precioUnitario)} c/u</small>
                  {l.precioLista > l.precioUnitario && <small>Precio de lista {formatoCOP(l.precioLista)}</small>}
                </td>
                <td>{l.cantidad}</td>
                <td className="col-unitario">{formatoCOP(l.precioUnitario)}</td>
                <td>{formatoCOP(l.subtotal)}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="comprobante-totales">
          <span>Subtotal</span>
          <span>{formatoCOP(pedido.subtotal)}</span>
          <span>Envío</span>
          <span>{pedido.envio ? formatoCOP(pedido.envio) : 'Gratis'}</span>
          <b className="total">{aprobado ? 'Total pagado' : 'Total (no cobrado)'}</b>
          <b className="total">{formatoCOP(pedido.total)}</b>
          {pedido.ahorro > 0 && <small>Incluye {formatoCOP(pedido.ahorro)} de descuento por preventa.</small>}
        </div>

        <section className="comprobante-pago">
          <h2>Pago</h2>
          <dl>
            <dt>Método</dt>
            <dd>{describirPago(pedido.pago)}</dd>
            <dt>Referencia</dt>
            <dd>
              <code>{pedido.pago.referencia}</code>
            </dd>
            <dt>Fecha del pago</dt>
            <dd>{fechaLarga(pedido.pago.fecha, true)}</dd>
            <dt>Resultado</dt>
            <dd className={aprobado ? 'ok' : 'mal'}>
              {aprobado ? 'Aprobado' : `Rechazado${pedido.pago.motivo ? `: ${pedido.pago.motivo}` : ''}`}
            </dd>
            {pedido.reembolso && (
              <>
                <dt>Reembolso</dt>
                <dd>
                  {formatoCOP(pedido.reembolso.monto)} el {fechaLarga(pedido.reembolso.fecha, true)} · ref.{' '}
                  <code>{pedido.reembolso.referencia}</code>
                </dd>
              </>
            )}
          </dl>
        </section>

        <footer className="comprobante-pie">
          <p>
            Mati · Proyecto de Emprendimiento, Universidad Tecnológica de Pereira. Comprobante generado el{' '}
            {fechaLarga(new Date().toISOString(), true)}
          </p>
          <p>
            Prototipo académico: el pago se procesó con una pasarela simulada y no se cobró dinero real. Este documento no es una
            factura electrónica.
          </p>
        </footer>
      </article>
    </main>
  );
}
