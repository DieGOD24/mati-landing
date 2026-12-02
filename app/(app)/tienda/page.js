import { redirect } from 'next/navigation';
import Tienda from '../../../components/Tienda';
import { productos, tienda } from '../../../lib/contenido';
import { cupos } from '../../../lib/pedidos';
import { esAdmin } from '../../../lib/roles';
import { usuarioActual } from '../../../lib/sesion';
import { formatoCOP } from '../../../lib/tienda';

export const metadata = { title: 'Tienda · Mati' };

// Los cupos cambian con cada compra: la página se arma en cada visita.
export const dynamic = 'force-dynamic';

export default async function PaginaTienda() {
  // El equipo no tiene plantas ni compra: su lugar es el panel de operación.
  if (esAdmin(await usuarioActual())) redirect('/admin');
  const restantes = await cupos();

  return (
    <>
      <main className="pagina-tienda">
        <div className="head">
          <span className="eyebrow">Preventa · Primeras unidades</span>
          <h1>Reserva tu Mati</h1>
          <p>
            Paga hoy con precio de preventa y recíbela en la primera tanda de producción. Envío gratis desde{' '}
            {formatoCOP(tienda.envioGratisDesde)}.
          </p>
        </div>
        <Tienda productos={productos} cupos={restantes} />
      </main>
    </>
  );
}
