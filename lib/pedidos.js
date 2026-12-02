// Pedidos de la tienda. Solo se usa en el servidor.
// Tablas pedidos, lineas_pedido, pagos, reembolsos y eventos_pedido (lib/esquema.js).
//
// Cada operación es una transacción: el pedido, sus líneas, el pago, el cupo de
// la preventa, el historial y los avisos se guardan juntos, o no se guarda nada.
import { randomBytes } from 'node:crypto';
import { agregarAviso, avisarEquipo } from './avisos.js';
import { insertarEvento, insertarPedido, insertarReembolso, ejecutar, todos, transaccion, uno } from './db.js';
import { FLUJO, avisoCliente, validarAccion } from './flujoPedido.js';
import { calcularTotales, cuposRestantes, faltaCupo, formatoCOP, limpiarComprador, procesarPagoSimulado } from './tienda.js';

const nuevoId = () => 'MT-' + randomBytes(3).toString('hex').toUpperCase();
const referencia = (prefijo) => prefijo + '-' + randomBytes(5).toString('hex').toUpperCase();

// Unidades vendidas por producto en los pedidos que ocupan cupo.
function cuposActuales() {
  const filas = todos(
    `SELECT p.estado, l.producto_id AS id, l.cantidad
       FROM lineas_pedido l JOIN pedidos p ON p.id = l.pedido_id
      WHERE p.estado IN (${FLUJO.map(() => '?').join(', ')})`,
    ...FLUJO
  );
  return cuposRestantes(filas.map((f) => ({ estado: f.estado, lineas: [{ id: f.id, cantidad: f.cantidad }] })));
}

export async function cupos() {
  return cuposActuales();
}

// Arma el pedido completo con los nombres de campo que usan las páginas.
function armarPedido(f) {
  const lineas = todos('SELECT * FROM lineas_pedido WHERE pedido_id = ? ORDER BY rowid', f.id).map((l) => ({
    id: l.producto_id,
    nombre: l.nombre,
    cantidad: l.cantidad,
    precioUnitario: l.precio_unitario,
    precioLista: l.precio_lista,
    subtotal: l.subtotal
  }));
  const g = uno('SELECT * FROM pagos WHERE pedido_id = ?', f.id);
  const pago = { metodo: g.metodo, aprobado: Boolean(g.aprobado), motivo: g.motivo, referencia: g.referencia, fecha: g.fecha };
  for (const campo of ['marca', 'ultimos4', 'banco', 'celular']) if (g[campo] != null) pago[campo] = g[campo];

  const historial = todos('SELECT * FROM eventos_pedido WHERE pedido_id = ? ORDER BY id', f.id).map((e) => {
    const ev = { estado: e.estado, fecha: e.fecha, por: e.por };
    for (const campo of ['responsable', 'transportadora', 'guia', 'nota']) if (e[campo] != null) ev[campo] = e[campo];
    return ev;
  });
  const r = uno('SELECT referencia, monto, fecha FROM reembolsos WHERE pedido_id = ?', f.id);

  const pedido = {
    id: f.id,
    usuarioId: f.usuario_id,
    creado: f.creado,
    lineas,
    subtotal: f.subtotal,
    ahorro: f.ahorro,
    envio: f.costo_envio,
    total: f.total,
    datosEnvio: {
      nombre: f.envio_nombre,
      telefono: f.envio_telefono,
      ciudad: f.envio_ciudad,
      direccion: f.envio_direccion,
      notas: f.envio_notas
    },
    pago,
    estado: f.estado,
    historial
  };
  if (f.comprador_documento) {
    pedido.comprador = { tipoDocumento: f.comprador_tipo_doc, documento: f.comprador_documento, correo: f.comprador_correo };
  }
  if (r) pedido.reembolso = r;
  if (f.cliente_nombre !== undefined) pedido.cliente = { nombre: f.cliente_nombre || f.envio_nombre, correo: f.cliente_correo || '' };
  return pedido;
}

// items, comprador, envio y pago ya vienen validados por la acción.
// Devuelve { pedido } o { error } si el carrito está vacío o se acabó el cupo.
// Un pago rechazado también se guarda, como en una pasarela real.
export async function crearPedido(usuarioId, { items, comprador, envio, metodo, pago }) {
  return transaccion(() => {
    const totales = calcularTotales(items);
    if (!totales.lineas.length) return { error: 'Tu carrito está vacío.' };

    // El cupo se revisa dentro de la transacción: dos compras al mismo tiempo no
    // pueden quedarse con la última unidad.
    const sinCupo = faltaCupo(totales.lineas, cuposActuales());
    if (sinCupo) return { error: sinCupo };

    const resultado = procesarPagoSimulado(metodo, pago);
    const ahora = new Date().toISOString();
    let id = nuevoId();
    while (uno('SELECT 1 AS si FROM pedidos WHERE id = ?', id)) id = nuevoId();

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
      ...(comprador ? { comprador: limpiarComprador(comprador) } : {}),
      pago: { ...resultado, referencia: referencia('PAY'), fecha: ahora },
      estado: resultado.aprobado ? 'pagado' : 'rechazado'
    };
    insertarPedido(pedido);
    const evento = { estado: pedido.estado, fecha: ahora, por: 'sistema' };
    insertarEvento(id, evento);

    agregarAviso(usuarioId, avisoCliente(pedido, evento));
    if (resultado.aprobado) {
      avisarEquipo({
        titulo: `Nuevo pedido ${id}`,
        texto: `${pedido.datosEnvio.nombre} pagó ${formatoCOP(pedido.total)}. Falta confirmarlo.`,
        enlace: `/admin/pedidos/${id}`
      });
    }
    return { pedido: armarPedido(uno('SELECT * FROM pedidos WHERE id = ?', id)) };
  });
}

export async function pedidosDe(usuarioId) {
  return todos('SELECT * FROM pedidos WHERE usuario_id = ? ORDER BY creado DESC', usuarioId).map(armarPedido);
}

export async function pedidoDe(usuarioId, id) {
  const f = uno('SELECT * FROM pedidos WHERE id = ? AND usuario_id = ?', id, usuarioId);
  return f ? armarPedido(f) : null;
}

// Mueve un pedido a su siguiente estado (lib/flujoPedido.js).
// actor "cliente": solo sobre sus propios pedidos (quien.usuarioId).
// actor "equipo": cualquier pedido; quien.nombre queda en el historial.
// Devuelve { pedido } o { errores }.
export async function cambiarEstado(id, accion, actor, quien, datosAccion = {}) {
  return transaccion(() => {
    const f =
      actor === 'equipo'
        ? uno('SELECT * FROM pedidos WHERE id = ?', id)
        : uno('SELECT * FROM pedidos WHERE id = ? AND usuario_id = ?', id, quien.usuarioId);
    if (!f) return { errores: { accion: 'No encontramos ese pedido.' } };
    const pedido = armarPedido(f);

    const r = validarAccion(pedido, accion, actor, datosAccion);
    if (r.errores) return r;

    const evento = { ...r.evento, fecha: new Date().toISOString() };
    if (actor === 'equipo') evento.responsable = quien.nombre;
    ejecutar('UPDATE pedidos SET estado = ? WHERE id = ?', evento.estado, id);
    insertarEvento(id, evento);
    if (evento.estado === 'cancelado') {
      insertarReembolso(id, { referencia: referencia('REF'), monto: pedido.total, fecha: evento.fecha });
    }

    // El cliente se entera de lo que hace el equipo, y el equipo de lo que hace el cliente.
    if (actor === 'equipo') agregarAviso(pedido.usuarioId, avisoCliente(pedido, evento));
    else {
      avisarEquipo({
        titulo: evento.estado === 'entregado' ? `${id} recibido` : `${id} cancelado por el cliente`,
        texto:
          evento.estado === 'entregado'
            ? `${pedido.datosEnvio.nombre} confirmó que recibió su pedido.`
            : `${pedido.datosEnvio.nombre} canceló su pedido. El reembolso quedó registrado.`,
        enlace: `/admin/pedidos/${id}`
      });
    }
    return { pedido: armarPedido(uno('SELECT * FROM pedidos WHERE id = ?', id)) };
  });
}

// PARA EL EQUIPO (rol administrador)

const CON_CLIENTE = `SELECT p.*, u.nombre AS cliente_nombre, u.correo AS cliente_correo
                       FROM pedidos p LEFT JOIN usuarios u ON u.id = p.usuario_id`;

export async function todosLosPedidos() {
  return todos(`${CON_CLIENTE} ORDER BY p.creado DESC`).map(armarPedido);
}

export async function pedidoParaEquipo(id) {
  const f = uno(`${CON_CLIENTE} WHERE p.id = ?`, id);
  return f ? armarPedido(f) : null;
}
