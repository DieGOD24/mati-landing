// Pedidos de la tienda. Solo se usa en el servidor.
// Se guardan en el mismo archivo que las cuentas (data/usuarios.json), en la
// lista "pedidos", y pasan por la misma cola de escritura.
import { randomBytes } from 'node:crypto';
import {
  calcularTotales,
  cancelable,
  cuposRestantes,
  faltaCupo,
  procesarPagoSimulado
} from './tienda.js';
import { leerDatos, modificarDatos } from './usuarios.js';

const nuevoId = () => 'MT-' + randomBytes(3).toString('hex').toUpperCase();

export async function cupos() {
  const datos = await leerDatos();
  return cuposRestantes(datos.pedidos);
}

// items, envio y pago ya vienen validados por la acción.
// Devuelve { pedido } o { error } si el carrito está vacío o se acabó el cupo.
// Un pago rechazado también se guarda, como en una pasarela real.
export function crearPedido(usuarioId, { items, envio, metodo, pago }) {
  return modificarDatos((datos) => {
    datos.pedidos ||= [];
    const totales = calcularTotales(items);
    if (!totales.lineas.length) return { error: 'Tu carrito está vacío.' };

    const sinCupo = faltaCupo(totales.lineas, cuposRestantes(datos.pedidos));
    if (sinCupo) return { error: sinCupo };

    const resultado = procesarPagoSimulado(metodo, pago);
    const ahora = new Date().toISOString();
    let id = nuevoId();
    while (datos.pedidos.some((p) => p.id === id)) id = nuevoId();

    const pedido = {
      id,
      usuarioId,
      creado: ahora,
      ...totales,
      datosEnvio: {
        nombre: envio.nombre.trim(),
        telefono: envio.telefono.replace(/\D/g, ''),
        ciudad: envio.ciudad.trim(),
        direccion: envio.direccion.trim(),
        notas: (envio.notas || '').trim().slice(0, 200)
      },
      pago: { ...resultado, referencia: 'PAY-' + randomBytes(5).toString('hex').toUpperCase(), fecha: ahora },
      estado: resultado.aprobado ? 'pagado' : 'rechazado',
      historial: [{ estado: resultado.aprobado ? 'pagado' : 'rechazado', fecha: ahora }]
    };
    datos.pedidos.push(pedido);
    return { pedido };
  });
}

export async function pedidosDe(usuarioId) {
  const datos = await leerDatos();
  return (datos.pedidos || [])
    .filter((p) => p.usuarioId === usuarioId)
    .sort((a, b) => b.creado.localeCompare(a.creado));
}

export async function pedidoDe(usuarioId, id) {
  const datos = await leerDatos();
  return (datos.pedidos || []).find((p) => p.id === id && p.usuarioId === usuarioId) || null;
}

// Cancela un pedido pagado y registra el reembolso simulado.
export function cancelarPedido(usuarioId, id) {
  return modificarDatos((datos) => {
    const pedido = (datos.pedidos || []).find((p) => p.id === id && p.usuarioId === usuarioId);
    if (!pedido) return { error: 'No encontramos ese pedido.' };
    if (!cancelable(pedido)) return { error: 'Este pedido ya no se puede cancelar.' };
    const fecha = new Date().toISOString();
    pedido.estado = 'cancelado';
    pedido.reembolso = { monto: pedido.total, fecha, referencia: 'REF-' + randomBytes(5).toString('hex').toUpperCase() };
    pedido.historial.push({ estado: 'cancelado', fecha });
    return { pedido };
  });
}
