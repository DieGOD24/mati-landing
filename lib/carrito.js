// Carrito del navegador. Solo guarda ids y cantidades; los precios los pone
// lib/tienda.js y el servidor los vuelve a calcular al pagar.
import { normalizarCarrito } from './tienda.js';

const CLAVE = 'mati-carrito';
export const EVENTO_CARRITO = 'mati-carrito';

export function leerCarrito() {
  try {
    return normalizarCarrito(JSON.parse(localStorage.getItem(CLAVE) || '[]'));
  } catch {
    return [];
  }
}

export function guardarCarrito(items) {
  const limpio = normalizarCarrito(items);
  try {
    localStorage.setItem(CLAVE, JSON.stringify(limpio));
  } catch {
    // Sin almacenamiento (modo privado): el carrito vive solo en esta página.
  }
  window.dispatchEvent(new Event(EVENTO_CARRITO));
  return limpio;
}

export const vaciarCarrito = () => guardarCarrito([]);

export const unidades = (items) => items.reduce((s, i) => s + i.cantidad, 0);
