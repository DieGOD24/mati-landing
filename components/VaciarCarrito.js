'use client';

import { useEffect } from 'react';
import { vaciarCarrito } from '../lib/carrito';

// Se pinta en la confirmación de un pedido pagado: el carrito ya se compró.
export default function VaciarCarrito() {
  useEffect(() => {
    vaciarCarrito();
  }, []);
  return null;
}
