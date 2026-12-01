// Pedidos de la tienda. Solo se usa en el servidor.
// Se guardan en el mismo archivo que las cuentas (data/usuarios.json), en la
// lista "pedidos", y pasan por la misma cola de escritura.
import { randomBytes } from 'node:crypto';
import { agregarAviso, avisarEquipo } from './avisos.js';
import { avisoCliente, validarAccion } from './flujoPedido.js';
import { calcularTotales, cuposRestantes, faltaCupo, formatoCOP, procesarPagoSimulado } from './tienda.js';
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
      historial: [{ estado: resultado.aprobado ? 'pagado' : 'rechazado', fecha: ahora, por: 'sistema' }]
    };
    datos.pedidos.push(pedido);
    agregarAviso(datos, usuarioId, avisoCliente(pedido, pedido.historial[0]));
    if (resultado.aprobado) {
      avisarEquipo(datos, {
        titulo: `Nuevo pedido ${pedido.id}`,
        texto: `${pedido.datosEnvio.nombre} pagó ${formatoCOP(pedido.total)}. Falta confirmarlo.`,
        enlace: `/admin/pedidos/${pedido.id}`
      });
    }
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

// Mueve un pedido a su siguiente estado (lib/flujoPedido.js).
// actor "cliente": solo sobre sus propios pedidos (quien.usuarioId).
// actor "equipo": cualquier pedido; quien.nombre queda en el historial.
// Devuelve { pedido } o { errores }.
export function cambiarEstado(id, accion, actor, quien, datosAccion = {}) {
  return modificarDatos((datos) => {
    const pedido = (datos.pedidos || []).find(
      (p) => p.id === id && (actor === 'equipo' || p.usuarioId === quien.usuarioId)
    );
    if (!pedido) return { errores: { accion: 'No encontramos ese pedido.' } };

    const r = validarAccion(pedido, accion, actor, datosAccion);
    if (r.errores) return r;

    const evento = { ...r.evento, fecha: new Date().toISOString() };
    if (actor === 'equipo') evento.responsable = quien.nombre;
    pedido.estado = evento.estado;
    pedido.historial.push(evento);
    if (evento.estado === 'cancelado') {
      pedido.reembolso = {
        monto: pedido.total,
        fecha: evento.fecha,
        referencia: 'REF-' + randomBytes(5).toString('hex').toUpperCase()
      };
    }

    // El cliente se entera de lo que hace el equipo, y el equipo de lo que hace el cliente.
    if (actor === 'equipo') agregarAviso(datos, pedido.usuarioId, avisoCliente(pedido, evento));
    else {
      avisarEquipo(datos, {
        titulo: evento.estado === 'entregado' ? `${pedido.id} recibido` : `${pedido.id} cancelado por el cliente`,
        texto:
          evento.estado === 'entregado'
            ? `${pedido.datosEnvio.nombre} confirmó que recibió su pedido.`
            : `${pedido.datosEnvio.nombre} canceló su pedido. El reembolso quedó registrado.`,
        enlace: `/admin/pedidos/${pedido.id}`
      });
    }
    return { pedido };
  });
}

// PARA EL EQUIPO (rol administrador)

const conCliente = (datos) => (p) => {
  const u = datos.usuarios.find((x) => x.id === p.usuarioId);
  return { ...p, cliente: { nombre: u?.nombre || p.datosEnvio.nombre, correo: u?.correo || '' } };
};

export async function todosLosPedidos() {
  const datos = await leerDatos();
  return (datos.pedidos || []).map(conCliente(datos)).sort((a, b) => b.creado.localeCompare(a.creado));
}

export async function pedidoParaEquipo(id) {
  const datos = await leerDatos();
  const p = (datos.pedidos || []).find((x) => x.id === id);
  return p ? conCliente(datos)(p) : null;
}
