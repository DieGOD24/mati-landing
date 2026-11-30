import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import BarraDemo from '../../../../components/BarraDemo';
import BotonEliminar from '../../../../components/BotonEliminar';
import MateraDemo from '../../../../components/MateraDemo';
import { esProtegida, nombreEspecie } from '../../../../lib/plantas';
import { claveEstado, leerEstado } from '../../../../lib/estados';
import { tokenActual, usuarioActual } from '../../../../lib/sesion';

export const metadata = { title: 'Mi planta · Mati' };

export default async function DetallePlanta({ params }) {
  const { id } = await params;
  const usuario = await usuarioActual();
  if (!usuario) redirect(`/ingresar?siguiente=/plantas/${encodeURIComponent(id)}`);
  const planta = usuario.materas?.find((m) => m.id === id);
  if (!planta) notFound();
  const protegida = esProtegida(planta);
  const guardado = await leerEstado(claveEstado(usuario, await tokenActual(), id));

  return (
    <main className="pagina-app app-ancha">
      <BarraDemo usuario={usuario} />

      <header className="app-encabezado">
        <div>
          <Link href="/plantas" className="enlace-sutil">
            ← Mis plantas
          </Link>
          <h1>{planta.nombre}</h1>
          <p>
            {nombreEspecie(planta.especie)} · {planta.ubicacion} · Matera <code>{planta.codigo}</code>
          </p>
        </div>
        {protegida ? (
          <span className="planta-etiqueta">Planta de la demo · no se puede editar</span>
        ) : (
          <div className="app-head-acciones">
            <Link href={`/plantas/${id}/editar`} className="btn btn-ghost btn-sm">
              Editar
            </Link>
            <BotonEliminar id={id} nombre={planta.nombre} />
          </div>
        )}
      </header>

      <MateraDemo
        matera={planta}
        inicial={guardado?.sim || null}
        actividadInicial={guardado?.actividad || []}
        guardadoInicial={guardado?.guardado || null}
      />
    </main>
  );
}
