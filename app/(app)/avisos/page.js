import Link from 'next/link';
import { redirect } from 'next/navigation';
import { avisosDe, marcarLeidos } from '../../../lib/avisos';
import { usuarioActual } from '../../../lib/sesion';
import { fechaLarga } from '../../../lib/tienda';

export const metadata = { title: 'Avisos · Mati' };

export default async function Avisos() {
  const usuario = await usuarioActual();
  if (!usuario) redirect('/ingresar?siguiente=/avisos');
  const avisos = await avisosDe(usuario.id);
  // Al abrir la página quedan leídos; los nuevos se resaltan solo esta vez.
  if (avisos.some((a) => !a.leido)) await marcarLeidos(usuario.id);

  return (
    <main className="pagina-app pagina-avisos">
      <div className="app-encabezado">
        <div>
          <span className="eyebrow">Hola, {usuario.nombre.split(' ')[0]}</span>
          <h1>Avisos</h1>
          <p>Lo que ha pasado con tus pedidos.</p>
        </div>
      </div>

      {avisos.length === 0 ? (
        <section className="vacio">
          <h2>No tienes avisos</h2>
          <p>Cuando compres o cambie el estado de un pedido, te avisamos aquí.</p>
        </section>
      ) : (
        <ul className="lista-avisos">
          {avisos.map((a) => (
            <li key={a.id}>
              <Link href={a.enlace} className={a.leido ? 'aviso-item' : 'aviso-item nuevo'}>
                {!a.leido && <span className="aviso-punto" aria-label="Nuevo" />}
                <div>
                  <b>{a.titulo}</b>
                  <span>{a.texto}</span>
                  <small>{fechaLarga(a.fecha, true)}</small>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
