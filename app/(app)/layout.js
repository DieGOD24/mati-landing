import Link from 'next/link';
import Header from '../../components/Header';
import NavApp from '../../components/NavApp';
import { usuarioActual } from '../../lib/sesion';
import { salir } from '../acciones';

// Diseño de la app web (Mis plantas, Tienda, Mis pedidos).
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

  const iniciales = usuario.nombre
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join('');

  return (
    <div className="shell">
      <aside className="shell-lateral">
        <Link href="/plantas" className="site-logo" aria-label="Mati - Mis plantas">
          <span className="logo-emoji">🌱</span>
          <span className="logo-text">Mati</span>
          <span className="logo-badge">APP</span>
        </Link>

        <NavApp variante="lateral" />

        <div className="shell-usuario">
          <span className="shell-avatar" aria-hidden="true">
            {iniciales}
          </span>
          <div>
            <b>{usuario.nombre}</b>
            <span>{usuario.demo ? 'Cuenta demo' : usuario.correo}</span>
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
        <Link href="/plantas" className="site-logo" aria-label="Mati - Mis plantas">
          <span className="logo-emoji">🌱</span>
          <span className="logo-text">Mati</span>
        </Link>
        <form action={salir}>
          <button className="btn btn-ghost btn-sm">Salir</button>
        </form>
      </header>

      <div className="shell-contenido">{children}</div>

      <NavApp variante="pestanas" />
    </div>
  );
}
