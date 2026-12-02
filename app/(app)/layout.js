import Link from 'next/link';
import Header from '../../components/Header';
import NavApp from '../../components/NavApp';
import { avisosSinLeer } from '../../lib/avisos';
import { esAdmin } from '../../lib/roles';
import { usuarioActual } from '../../lib/sesion';
import { salir } from '../acciones';

// Diseño de la app web. Clientes: Mis plantas, Tienda, Mis pedidos y Avisos.
// Equipo (administradores): Pedidos, Materas y Avisos.
// Con sesión: menú lateral en computador y pestañas abajo en celular.
// Sin sesión (alguien mirando la tienda): el header de la landing.
export default async function LayoutApp({ children }) {
  const usuario = await usuarioActual();

  if (!usuario) {
    return (
      <>
        <Header />
        {children}
      </>
    );
  }

  const sinLeer = await avisosSinLeer(usuario.id);
  const admin = esAdmin(usuario);
  const inicio = admin ? '/admin' : '/plantas';

  const iniciales = usuario.nombre
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join('');

  return (
    <div className="shell">
      <aside className="shell-lateral">
        <Link href={inicio} className="site-logo" aria-label={admin ? 'Mati - Operación' : 'Mati - Mis plantas'}>
          <span className="logo-emoji">🌱</span>
          <span className="logo-text">Mati</span>
          <span className="logo-badge">{admin ? 'EQUIPO' : 'APP'}</span>
        </Link>

        <NavApp variante="lateral" sinLeer={sinLeer} admin={admin} />

        <div className="shell-usuario">
          <span className="shell-avatar" aria-hidden="true">
            {iniciales}
          </span>
          <div>
            <b>{usuario.nombre}</b>
            <span>{usuario.demo ? 'Cuenta demo' : admin ? 'Equipo Mati' : usuario.correo}</span>
          </div>
        </div>
        <Link href="/" className="shell-enlace">
          Conoce Mati
        </Link>
        <form action={salir}>
          <button className="shell-enlace">Cerrar sesión</button>
        </form>
      </aside>

      <header className="shell-barra">
        <Link href={inicio} className="site-logo" aria-label={admin ? 'Mati - Operación' : 'Mati - Mis plantas'}>
          <span className="logo-emoji">🌱</span>
          <span className="logo-text">Mati</span>
        </Link>
        <form action={salir}>
          <button className="btn btn-ghost btn-sm">Salir</button>
        </form>
      </header>

      <div className="shell-contenido">{children}</div>

      <NavApp variante="pestanas" sinLeer={sinLeer} admin={admin} />
    </div>
  );
}
