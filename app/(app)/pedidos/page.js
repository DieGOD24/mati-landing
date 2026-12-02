import Link from 'next/link';
import { redirect } from 'next/navigation';
import { pedidosDe } from '../../../lib/pedidos';
import { esAdmin } from '../../../lib/roles';
import { usuarioActual } from '../../../lib/sesion';
import { ESTADOS, fechaLarga, formatoCOP } from '../../../lib/tienda';

export const metadata = { title: 'Mis pedidos · Mati' };

export default async function MisPedidos() {
  const usuario = await usuarioActual();
  if (!usuario) redirect('/ingresar?siguiente=/pedidos');
  // El equipo no tiene plantas ni compra: su lugar es el panel de operación.
  if (esAdmin(usuario)) redirect('/admin');
  const pedidos = await pedidosDe(usuario.id);

  return (
    <>
      <main className="pagina-tienda pagina-estrecha">
        <div className="head">
          <span className="eyebrow">Hola, {usuario.nombre.split(' ')[0]}</span>
          <h1>Mis pedidos</h1>
        </div>

        {pedidos.length === 0 ? (
          <section className="vacio">
            <h2>Todavía no tienes pedidos</h2>
            <p>Cuando compres tu Mati, aquí podrás ver el pago y el estado del envío.</p>
            <Link href="/tienda" className="btn btn-main">
              Ir a la tienda
            </Link>
          </section>
        ) : (
          <ul className="lista-pedidos">
            {pedidos.map((p) => (
              <li key={p.id}>
                <Link href={`/pedidos/${p.id}`} className="fila-pedido">
                  <div>
                    <b>Pedido {p.id}</b>
                    <span>
                      {fechaLarga(p.creado)} · {p.lineas.map((l) => `${l.cantidad} × ${l.nombre}`).join(', ')}
                    </span>
                  </div>
                  <div className="fila-pedido-der">
                    <span className={`estado estado-${p.estado}`}>{ESTADOS[p.estado]?.nombre || p.estado}</span>
                    <b>{formatoCOP(p.total)}</b>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </main>
    </>
  );
}
