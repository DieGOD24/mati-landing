// Reglas de la tienda: precios, totales, validaciones y el pago simulado.
// No toca archivos ni el navegador, así se usa igual en el servidor, en los
// componentes y en las pruebas (test/tienda.test.mjs).
import { productos, tienda } from './contenido.js';

export const ESTADOS = {
  pagado: { nombre: 'Pagado', texto: 'Recibimos tu pago. Tu Mati quedó reservada en la preventa.' },
  rechazado: { nombre: 'Pago rechazado', texto: 'El pago no se aprobó y no se te cobró nada. Puedes intentarlo de nuevo.' },
  cancelado: { nombre: 'Cancelado', texto: 'Cancelaste el pedido y el reembolso quedó registrado.' }
};

// Los pasos que sigue un pedido pagado, para la línea de tiempo.
export const PASOS_PEDIDO = ['Pagado', 'En preparación', 'Enviado', 'Entregado'];

export const METODOS_PAGO = {
  tarjeta: 'Tarjeta de crédito o débito',
  pse: 'PSE',
  nequi: 'Nequi'
};

export const formatoCOP = (n) => '$' + String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');

export const buscarProducto = (id) => productos.find((p) => p.id === id);

export const precioActual = (p) => p.precioPreventa ?? p.precio;

// Deja el carrito limpio: solo productos que existen, cantidades enteras entre
// 1 y el máximo, y una línea por producto.
export function normalizarCarrito(items) {
  if (!Array.isArray(items)) return [];
  const cantidades = new Map();
  for (const item of items) {
    if (!item || !buscarProducto(item.id)) continue;
    const n = Math.floor(Number(item.cantidad));
    if (!Number.isFinite(n) || n < 1) continue;
    cantidades.set(item.id, (cantidades.get(item.id) || 0) + n);
  }
  return [...cantidades].map(([id, cantidad]) => ({ id, cantidad: Math.min(cantidad, tienda.maxPorProducto) }));
}

export function calcularTotales(items) {
  const lineas = normalizarCarrito(items).map(({ id, cantidad }) => {
    const p = buscarProducto(id);
    const precioUnitario = precioActual(p);
    return {
      id,
      nombre: p.nombre,
      cantidad,
      precioUnitario,
      precioLista: p.precio,
      subtotal: precioUnitario * cantidad
    };
  });
  const subtotal = lineas.reduce((s, l) => s + l.subtotal, 0);
  const ahorro = lineas.reduce((s, l) => s + (l.precioLista - l.precioUnitario) * l.cantidad, 0);
  const envio = subtotal === 0 || subtotal >= tienda.envioGratisDesde ? 0 : tienda.envio;
  return { lineas, subtotal, ahorro, envio, total: subtotal + envio };
}

// Unidades que quedan en la preventa de cada producto, según los pedidos pagados.
export function cuposRestantes(pedidos = []) {
  const vendidos = {};
  for (const pedido of pedidos) {
    if (pedido.estado !== 'pagado') continue;
    for (const l of pedido.lineas) vendidos[l.id] = (vendidos[l.id] || 0) + l.cantidad;
  }
  const restantes = {};
  for (const p of productos) {
    restantes[p.id] = p.cupoPreventa == null ? null : Math.max(0, p.cupoPreventa - (vendidos[p.id] || 0));
  }
  return restantes;
}

// Devuelve el mensaje de error del primer producto que ya no tiene cupo, o null.
export function faltaCupo(lineas, restantes) {
  for (const l of lineas) {
    const quedan = restantes[l.id];
    if (quedan != null && l.cantidad > quedan) {
      return quedan === 0
        ? `Se agotó la preventa de ${l.nombre}.`
        : `De ${l.nombre} solo quedan ${quedan} en preventa.`;
    }
  }
  return null;
}

const soloDigitos = (s) => String(s || '').replace(/\D/g, '');

export function validarEnvio(v) {
  const errores = {};
  if (String(v.nombre || '').trim().length < 3) errores.nombre = 'Escribe el nombre de quien recibe.';
  if (!/^3\d{9}$/.test(soloDigitos(v.telefono))) errores.telefono = 'Escribe un celular de 10 dígitos que empiece por 3.';
  if (String(v.ciudad || '').trim().length < 3) errores.ciudad = 'Escribe la ciudad.';
  if (String(v.direccion || '').trim().length < 6) errores.direccion = 'Escribe la dirección completa.';
  return errores;
}

// Algoritmo de Luhn: el que usan las tarjetas reales para su dígito de control.
export function luhnValido(numero) {
  const d = soloDigitos(numero);
  if (d.length < 13 || d.length > 19) return false;
  let suma = 0;
  for (let i = 0; i < d.length; i++) {
    let x = Number(d[d.length - 1 - i]);
    if (i % 2 === 1) {
      x *= 2;
      if (x > 9) x -= 9;
    }
    suma += x;
  }
  return suma % 10 === 0;
}

export function marcaTarjeta(numero) {
  const d = soloDigitos(numero);
  if (/^4/.test(d)) return 'Visa';
  if (/^(5[1-5]|2[2-7])/.test(d)) return 'Mastercard';
  if (/^3[47]/.test(d)) return 'American Express';
  return 'Tarjeta';
}

// vencimiento en formato MM/AA. ahora se pasa para poder probarlo.
export function vencimientoValido(vencimiento, ahora = new Date()) {
  const m = /^(\d{2})\s*\/\s*(\d{2})$/.exec(String(vencimiento || '').trim());
  if (!m) return false;
  const mes = Number(m[1]);
  const anio = 2000 + Number(m[2]);
  if (mes < 1 || mes > 12) return false;
  // La tarjeta sirve hasta el último día de su mes de vencimiento.
  return new Date(anio, mes, 1) > ahora;
}

export function validarPago(metodo, v, ahora = new Date()) {
  const errores = {};
  if (!METODOS_PAGO[metodo]) {
    errores.metodo = 'Elige cómo quieres pagar.';
    return errores;
  }
  if (metodo === 'tarjeta') {
    if (String(v.titular || '').trim().length < 3) errores.titular = 'Escribe el nombre como aparece en la tarjeta.';
    if (!luhnValido(v.numero)) errores.numero = 'El número de la tarjeta no es válido.';
    if (!vencimientoValido(v.vencimiento, ahora)) errores.vencimiento = 'Usa el formato MM/AA y una fecha que no haya pasado.';
    if (!/^\d{3,4}$/.test(String(v.cvv || ''))) errores.cvv = 'El CVV son 3 o 4 dígitos.';
  }
  if (metodo === 'pse' && !tienda.bancosPse.includes(v.banco)) errores.banco = 'Elige tu banco.';
  if (metodo === 'nequi' && !/^3\d{9}$/.test(soloDigitos(v.celularNequi))) {
    errores.celularNequi = 'Escribe el celular de tu cuenta Nequi.';
  }
  return errores;
}

// Pasarela simulada: aprueba todo, salvo la tarjeta de prueba de rechazo.
// Nunca devuelve el número completo de la tarjeta, solo sus últimos 4 dígitos.
export function procesarPagoSimulado(metodo, v) {
  const pago = { metodo, aprobado: true, motivo: null };
  if (metodo === 'tarjeta') {
    const d = soloDigitos(v.numero);
    pago.marca = marcaTarjeta(d);
    pago.ultimos4 = d.slice(-4);
    if (d === soloDigitos(tienda.tarjetasPrueba.rechazada)) {
      pago.aprobado = false;
      pago.motivo = 'El banco rechazó la transacción por fondos insuficientes.';
    }
  }
  if (metodo === 'pse') pago.banco = v.banco;
  if (metodo === 'nequi') pago.celular = '•••' + soloDigitos(v.celularNequi).slice(-4);
  return pago;
}

export const cancelable = (pedido) => pedido.estado === 'pagado';

export function describirPago(pago) {
  if (pago.metodo === 'tarjeta') return `${pago.marca} terminada en ${pago.ultimos4}`;
  if (pago.metodo === 'pse') return `PSE · ${pago.banco}`;
  if (pago.metodo === 'nequi') return `Nequi ${pago.celular}`;
  return METODOS_PAGO[pago.metodo] || pago.metodo;
}

// Ruta interna segura para volver después de iniciar sesión, o null.
// Evita que un enlace ?siguiente=//otro-sitio.com mande al usuario fuera.
export function rutaInterna(valor) {
  const s = typeof valor === 'string' ? valor : '';
  const barraInvertida = String.fromCharCode(92);
  return s.startsWith('/') && !s.startsWith('//') && !s.includes(barraInvertida) ? s : null;
}

// Fecha en hora de Colombia, por ejemplo "28 de noviembre de 2026, 3:15 p. m.".
export const fechaLarga = (iso, conHora = false) =>
  new Date(iso).toLocaleString('es-CO', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    ...(conHora ? { hour: 'numeric', minute: '2-digit' } : {}),
    timeZone: 'America/Bogota'
  });
