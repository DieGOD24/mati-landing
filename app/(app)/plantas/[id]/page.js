import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import BarraDemo from '../../../../components/BarraDemo';
import BitacoraCuidados from '../../../../components/BitacoraCuidados';
import BotonEliminar from '../../../../components/BotonEliminar';
import EsperaMatera from '../../../../components/EsperaMatera';
import MateraConectada from '../../../../components/MateraConectada';
import MateraDemo from '../../../../components/MateraDemo';
import { panelMatera } from '../../../../lib/dispositivos';
import { esProtegida, nombreEspecie } from '../../../../lib/plantas';
import { claveEstado, leerEstado } from '../../../../lib/estados';
import { esAdmin } from '../../../../lib/roles';
import { tokenActual, usuarioActual } from '../../../../lib/sesion';

export const metadata = { title: 'Mi planta · Mati' };

// Cada planta vive en una matera Mati. La pantalla siempre muestra la matera:
// - con los datos reales, cuando su matera (ESP32) ya envió lecturas;
// - con datos simulados, mientras no tenga código o la matera no se haya conectado.
// Debajo va la bitácora con lo que la matera no mide (solo cuentas reales).
export default async function DetallePlanta({ params }) {
  const { id } = await params;
  const usuario = await usuarioActual();
  if (!usuario) redirect(`/ingresar?siguiente=/plantas/${encodeURIComponent(id)}`);
  // El equipo no tiene plantas ni compra: su lugar es el panel de operación.
  if (esAdmin(usuario)) redirect('/admin');
  const planta = usuario.materas?.find((m) => m.id === id);
  if (!planta) notFound();
  const protegida = esProtegida(planta);

  const panel = !usuario.demo && planta.codigo ? await panelMatera(usuario.id, id) : null;
  const reales = Boolean(panel?.registrada && panel.ultima);
  const guardado = reales ? null : await leerEstado(claveEstado(usuario, await tokenActual(), id));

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
            {nombreEspecie(planta)} · {planta.ubicacion}
            {planta.codigo ? (
              <>
                {' · Matera '}
                <code>{planta.codigo}</code>
              </>
            ) : (
              ' · Matera sin código'
            )}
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

      {usuario.demo ? (
        <p className="aviso-demo">
          <b>Vista previa con sensores.</b> En la cuenta demo ves cómo funciona la app con la matera conectada: los datos de
          humedad, pH y luz son simulados.
        </p>
      ) : !reales ? (
        <p className="aviso-demo">
          {!planta.codigo ? (
            <>
              <b>Datos simulados.</b> Así se verá {planta.nombre} en su matera. Cuando tengas tu Mati, toca <i>Editar</i> y
              escribe el código que viene debajo de la matera: la app pasará a sus datos reales.
            </>
          ) : panel?.registrada ? (
            <>
              <b>Esperando la primera lectura de la matera {planta.codigo}.</b> Mientras tanto ves datos simulados; cuando la
              matera se conecte al WiFi, esta pantalla cambia sola a sus datos reales.
            </>
          ) : (
            <>
              <b>El código {planta.codigo} no es de una matera registrada.</b> Revisa el que viene debajo de la matera y
              corrígelo en <i>Editar</i>. Mientras tanto ves datos simulados.
            </>
          )}
        </p>
      ) : null}

      {reales ? (
        <MateraConectada planta={planta} inicial={panel} />
      ) : (
        <>
          {panel?.registrada && <EsperaMatera plantaId={id} />}
          <MateraDemo
            virtual={!usuario.demo}
            matera={planta}
            inicial={guardado?.sim || null}
            actividadInicial={guardado?.actividad || []}
            guardadoInicial={guardado?.guardado || null}
          />
        </>
      )}

      {!usuario.demo && <BitacoraCuidados planta={planta} />}
    </main>
  );
}
