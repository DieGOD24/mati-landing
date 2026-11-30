import Link from 'next/link';
import { entrarDemo } from '../app/acciones';
import { usuarioActual } from '../lib/sesion';
import CarritoBoton from './CarritoBoton';

export default async function Header() {
  const usuario = await usuarioActual();

  return (
    <header className="site-header">
      <div className="site-header-inner">
        <Link href="/" className="site-logo" aria-label="Mati - Inicio">
          <span className="logo-emoji">🌱</span>
          <span className="logo-text">Mati</span>
          <span className="logo-badge">UTP</span>
        </Link>

        <nav className="site-nav" aria-label="Navegación principal">
          <a href="/#como">Cómo funciona</a>
          <a href="/#diferencia">Comparativa</a>
          <a href="/#modelo">Precios</a>
          <a href="/#faq">Preguntas</a>
        </nav>

        <div className="site-actions">
          <CarritoBoton />
          {usuario ? (
            <>
              <Link href="/pedidos" className="btn btn-ghost btn-sm btn-header-ingreso">
                Mis pedidos
              </Link>
              <Link href="/plantas" className="btn btn-main btn-sm">
                Mis plantas
              </Link>
            </>
          ) : (
            <>
              <Link href="/ingresar" className="btn btn-ghost btn-sm btn-header-ingreso btn-header-entrar">
                Ingresar
              </Link>
              <form action={entrarDemo} className="header-demo-form">
                <button type="submit" className="btn btn-main btn-sm">
                  Probar Demo →
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
