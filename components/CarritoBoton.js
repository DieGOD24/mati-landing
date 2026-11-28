'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { EVENTO_CARRITO, leerCarrito, unidades } from '../lib/carrito';

export default function CarritoBoton() {
  const [n, setN] = useState(0);

  useEffect(() => {
    const actualizar = () => setN(unidades(leerCarrito()));
    actualizar();
    window.addEventListener(EVENTO_CARRITO, actualizar);
    window.addEventListener('storage', actualizar); // otras pestañas
    return () => {
      window.removeEventListener(EVENTO_CARRITO, actualizar);
      window.removeEventListener('storage', actualizar);
    };
  }, []);

  return (
    <Link href="/tienda" className="btn btn-ghost btn-sm btn-carrito" aria-label={`Tienda, ${n} productos en el carrito`}>
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M6 6h15l-1.5 9h-12z" />
        <path d="M6 6 5 3H2" />
        <circle cx="9" cy="20" r="1.4" />
        <circle cx="18" cy="20" r="1.4" />
      </svg>
      Tienda
      {n > 0 && <span className="carrito-contador">{n}</span>}
    </Link>
  );
}
