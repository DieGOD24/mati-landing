'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { contarAvisos } from '../app/acciones';
import { EVENTO_CARRITO, leerCarrito, unidades } from '../lib/carrito';

const CADA = 30000; // revisa avisos nuevos cada 30 s mientras la pestaña está visible

const ICONOS = {
  plantas: (
    <path d="M12 21v-8m0 0c0-4 3-7 8-7 0 4-3 7-8 7Zm0 0c0-3.5-2.5-6-7-6 0 3.5 2.5 6 7 6ZM7 21h10" />
  ),
  tienda: (
    <>
      <path d="M6 6h15l-1.5 9h-12z" />
      <path d="M6 6 5 3H2" />
      <circle cx="9" cy="20" r="1.4" />
      <circle cx="18" cy="20" r="1.4" />
    </>
  ),
  pedidos: (
    <>
      <path d="M21 8 12 3 3 8v8l9 5 9-5z" />
      <path d="m3 8 9 5 9-5M12 13v8" />
    </>
  ),
  avisos: (
    <>
      <path d="M6 9a6 6 0 1 1 12 0c0 5 2 7 2 7H4s2-2 2-7" />
      <path d="M10 20a2 2 0 0 0 4 0" />
    </>
  ),
  materas: (
    <>
      <path d="M5 9h14l-1.6 11H6.6z" />
      <path d="M4 9h16M9 5.5a3 3 0 0 1 6 0" />
    </>
  ),
  operacion: (
    <>
      <rect x="3" y="4" width="18" height="16" rx="2" />
      <path d="M3 9h18M8 14h3M8 17h6" />
    </>
  )
};

const SECCIONES = [
  { href: '/plantas', nombre: 'Mis plantas', icono: 'plantas' },
  { href: '/tienda', nombre: 'Tienda', icono: 'tienda' },
  { href: '/pedidos', nombre: 'Mis pedidos', icono: 'pedidos' },
  { href: '/avisos', nombre: 'Avisos', icono: 'avisos' }
];

// El equipo (rol administrador) solo ve lo que necesita para operar: no compra
// ni tiene plantas, así que no ve las secciones del cliente.
const SECCIONES_EQUIPO = [
  { href: '/admin', nombre: 'Pedidos', icono: 'operacion', tambien: ['/admin/pedidos'] },
  { href: '/admin/materas', nombre: 'Materas', icono: 'materas' },
  { href: '/avisos', nombre: 'Avisos', icono: 'avisos' }
];

const esActiva = (ruta, s) =>
  ruta === s.href ||
  (s.href !== '/admin' && ruta.startsWith(s.href + '/')) ||
  (s.tambien || []).some((r) => ruta === r || ruta.startsWith(r + '/'));

function Icono({ id }) {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {ICONOS[id]}
    </svg>
  );
}

// Menú de la app. variante: "lateral" (computador) o "pestanas" (celular).
// sinLeer: avisos nuevos. admin: menú del equipo (pedidos, materas y avisos).
export default function NavApp({ variante, sinLeer = 0, admin = false }) {
  const ruta = usePathname();
  const [enCarrito, setEnCarrito] = useState(0);
  const [avisos, setAvisos] = useState(sinLeer);

  // Avisos sin leer: al cambiar de página, al volver a la pestaña y cada 30 s.
  useEffect(() => {
    let vivo = true;
    const revisar = () => {
      if (document.visibilityState !== 'visible') return;
      contarAvisos()
        .then((n) => vivo && setAvisos(n))
        .catch(() => {});
    };
    revisar();
    const reloj = setInterval(revisar, CADA);
    document.addEventListener('visibilitychange', revisar);
    return () => {
      vivo = false;
      clearInterval(reloj);
      document.removeEventListener('visibilitychange', revisar);
    };
  }, [ruta]);

  useEffect(() => {
    const actualizar = () => setEnCarrito(unidades(leerCarrito()));
    actualizar();
    window.addEventListener(EVENTO_CARRITO, actualizar);
    window.addEventListener('storage', actualizar);
    return () => {
      window.removeEventListener(EVENTO_CARRITO, actualizar);
      window.removeEventListener('storage', actualizar);
    };
  }, []);

  return (
    <nav className={`nav-app nav-${variante}`} aria-label="Secciones de la app">
      {(admin ? SECCIONES_EQUIPO : SECCIONES).map((s) => {
        const activa = esActiva(ruta, s);
        return (
          <Link key={s.href} href={s.href} className={activa ? 'activa' : undefined} aria-current={activa ? 'page' : undefined}>
            <span className="nav-icono">
              <Icono id={s.icono} />
              {s.icono === 'tienda' && enCarrito > 0 && <span className="nav-contador">{enCarrito}</span>}
              {s.icono === 'avisos' && avisos > 0 && (
                <span className="nav-contador nav-contador-aviso" aria-label={`${avisos} sin leer`}>
                  {avisos > 9 ? '9+' : avisos}
                </span>
              )}
            </span>
            <span>{s.nombre}</span>
          </Link>
        );
      })}
    </nav>
  );
}
