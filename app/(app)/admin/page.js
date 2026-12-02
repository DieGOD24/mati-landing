import Link from 'next/link';
import { redirect } from 'next/navigation';
import { ESTADOS, FLUJO, ocupaCupo } from '../../../lib/flujoPedido';
import { cupos, todosLosPedidos } from '../../../lib/pedidos';
import { esAdmin } from '../../../lib/roles';
import { usuarioActual } from '../../../lib/sesion';
import { productos } from '../../../lib/contenido';
import { fechaLarga, formatoCOP } from '../../../lib/tienda';

export const metadata = { title: 'Pedidos · Operación · Mati' };

// Lo que el equipo tiene que hacer con un pedido en cada estado.
const PENDIENTE = {
  pagado: 'Confirmar',
  confirmado: 'Preparar',
  preparacion: 'Enviar',
  enviado: 'Esperar entrega'
};

const FILTROS = [...FLUJO, 'cancelado', 'rechazado'];

export default async function Operacion({ searchParams }) {
  const usuario = await usuarioActual();
  if (!usuario) redirect('/ingresar?siguiente=/admin');
  if (!esAdmin(usuario)) redirect('/plantas');

  const { estado: filtro } = await searchParams;
  const todos = await todosLosPedidos();
  const restantes = await cupos();
  const lista = FILTROS.includes(filtro) ? todos.filter((p) => p.estado === filtro) : todos;

  const cuenta = (e) => todos.filter((p) => p.estado === e).length;
  const vendidos = todos.filter((p) => ocupaCupo(p.estado));
  const ventas = vendidos.reduce((s, p) => s + p.total, 0);
  const porAtender = todos.filter((p) => ['pagado', 'confirmado', 'preparacion'].includes(p.estado)).length;

  return (
    <main className="pagina-app">
      <div className="app-encabezado">
        <div>
          <span className="eyebrow">Operación · Equipo Mati</span>
          <h1>Pedidos</h1>
          <p>Los pedidos que entran por la tienda y el paso en el que va cada uno.</p>
        </div>
      </div>

      <section className="admin-resumen">
        <div>
          <span>Ventas activas</span>
          <b>{formatoCOP(ventas)}</b>
          <small>{vendidos.length} pedidos sin cancelar</small>
        </div>
        <div>
          <span>Por atender</span>
          <b>{porAtender}</b>
          <small>{cuenta('pagado')} por confirmar</small>
        </div>
        <div>
          <span>En camino</span>
          <b>{cuenta('enviado')}</b>
          <small>{cuenta('entregado')} entregados</small>
        </div>
        <div>
          <span>Cupos de preventa</span>
          <b>{productos.filter((p) => restantes[p.id] != null).reduce((s, p) => s + restantes[p.id], 0)}</b>
          <small>
            {productos
              .filter((p) => restantes[p.id] != null)
              .map((p) => `${p.nombre.replace('Mati ', '')}: ${restantes[p.id]}`)
              .join(' · ')}
          </small>
        </div>
      </section>

      <nav className="admin-filtros" aria-label="Filtrar por estado">
        <Link href="/admin" className={!FILTROS.includes(filtro) ? 'activo' : undefined}>
          Todos <span>{todos.length}</span>
        </Link>
        {FILTROS.map((e) => (
          <Link key={e} href={`/admin?estado=${e}`} className={filtro === e ? 'activo' : undefined}>
            {ESTADOS[e].nombre} <span>{cuenta(e)}</span>
          </Link>
        ))}
      </nav>

      {lista.length === 0 ? (
        <p className="sin-alertas">No hay pedidos {FILTROS.includes(filtro) ? 'en este estado' : 'todavía'}.</p>
      ) : (
        <div className="admin-tabla-caja">
          <table className="admin-tabla">
            <thead>
              <tr>
                <th>Pedido</th>
                <th>Cliente</th>
                <th>Productos</th>
                <th>Total</th>
                <th>Estado</th>
                <th>Siguiente paso</th>
              </tr>
            </thead>
            <tbody>
              {lista.map((p) => (
                <tr key={p.id}>
                  <td>
                    <Link href={`/admin/pedidos/${p.id}`}>
                      <b>{p.id}</b>
                    </Link>
                    <small>{fechaLarga(p.creado, true)}</small>
                  </td>
                  <td>
                    {p.cliente.nombre}
                    <small>{p.datosEnvio.ciudad}</small>
                  </td>
                  <td>{p.lineas.map((l) => `${l.cantidad} × ${l.nombre}`).join(', ')}</td>
                  <td>{formatoCOP(p.total)}</td>
                  <td>
                    <span className={`estado estado-${p.estado}`}>{ESTADOS[p.estado]?.nombre || p.estado}</span>
                  </td>
                  <td>
                    {PENDIENTE[p.estado] ? (
                      <Link href={`/admin/pedidos/${p.id}`} className="btn btn-ghost btn-sm">
                        {PENDIENTE[p.estado]}
                      </Link>
                    ) : (
                      <small>Cerrado</small>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </main>
  );
}
