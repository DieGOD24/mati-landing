// Flujo operativo de un pedido: sus estados, quién puede moverlo y hacia dónde.
// No toca archivos, así se usa igual en el servidor, en las páginas y en las
// pruebas (test/flujoPedido.test.mjs).
//
//   pagado → confirmado → preparacion → enviado → entregado
//      └──────────┴────────────┴──→ cancelado (con reembolso)
//   rechazado: el pago no se aprobó; el pedido queda cerrado.

export const ESTADOS = {
  pagado: {
    nombre: 'Pagado',
    texto: 'Recibimos tu pago. El equipo de Mati revisará tu pedido para confirmarlo.'
  },
  confirmado: {
    nombre: 'Confirmado',
    texto: 'Confirmamos tu pedido: tu Mati quedó reservada en la preventa.'
  },
  preparacion: {
    nombre: 'En preparación',
    texto: 'Estamos armando y probando tu Mati antes de enviarla.'
  },
  enviado: {
    nombre: 'Enviado',
    texto: 'Tu Mati va en camino. Cuando la recibas, confírmalo aquí.'
  },
  entregado: {
    nombre: 'Entregado',
    texto: 'Tu pedido fue entregado. ¡Que lo disfrutes!'
  },
  rechazado: {
    nombre: 'Pago rechazado',
    texto: 'El pago no se aprobó y no se te cobró nada. Puedes intentarlo de nuevo.'
  },
  cancelado: {
    nombre: 'Cancelado',
    texto: 'El pedido se canceló y el reembolso quedó registrado.'
  }
};

// Los pasos de un pedido pagado, en orden, para la línea de tiempo.
export const FLUJO = ['pagado', 'confirmado', 'preparacion', 'enviado', 'entregado'];

// Estados en los que el pedido ocupa una unidad de la preventa.
export const ocupaCupo = (estado) => FLUJO.includes(estado);

export const TRANSPORTADORAS = ['Servientrega', 'Coordinadora', 'Interrapidísimo', 'Envía', 'Entrega directa del equipo'];

// actor: "equipo" (administrador u operador) o "cliente" (dueño del pedido).
export const ACCIONES = {
  confirmar: { actor: 'equipo', desde: ['pagado'], hacia: 'confirmado', boton: 'Confirmar pedido' },
  preparar: { actor: 'equipo', desde: ['confirmado'], hacia: 'preparacion', boton: 'Pasar a preparación' },
  enviar: { actor: 'equipo', desde: ['preparacion'], hacia: 'enviado', boton: 'Marcar como enviado' },
  entregar: { actor: 'equipo', desde: ['enviado'], hacia: 'entregado', boton: 'Marcar como entregado' },
  cancelar: {
    actor: 'equipo',
    desde: ['pagado', 'confirmado', 'preparacion'],
    hacia: 'cancelado',
    boton: 'Cancelar y reembolsar'
  },
  recibir: { actor: 'cliente', desde: ['enviado'], hacia: 'entregado', boton: 'Ya recibí mi pedido' },
  // El cliente puede cancelar mientras el equipo no haya empezado a prepararlo.
  anular: { actor: 'cliente', desde: ['pagado', 'confirmado'], hacia: 'cancelado', boton: 'Cancelar pedido y pedir reembolso' }
};

export const accionesPara = (pedido, actor) =>
  Object.keys(ACCIONES).filter((a) => ACCIONES[a].actor === actor && ACCIONES[a].desde.includes(pedido.estado));

export const cancelable = (pedido) => ACCIONES.anular.desde.includes(pedido.estado);

const limpio = (s, max) => String(s || '').trim().slice(0, max);

// Revisa si la acción se puede hacer y arma el evento que se agrega al historial.
// datos: { transportadora, guia, nota }. Devuelve { evento } o { errores }.
export function validarAccion(pedido, accion, actor, datos = {}) {
  const def = ACCIONES[accion];
  if (!def || def.actor !== actor) return { errores: { accion: 'Esa acción no existe.' } };
  if (!def.desde.includes(pedido.estado)) {
    return {
      errores: {
        accion: `El pedido está "${ESTADOS[pedido.estado]?.nombre || pedido.estado}" y ya no se puede ${def.boton.toLowerCase()}.`
      }
    };
  }

  const errores = {};
  const evento = { estado: def.hacia, por: actor };
  const nota = limpio(datos.nota, 300);

  if (accion === 'enviar') {
    const transportadora = limpio(datos.transportadora, 60);
    const guia = limpio(datos.guia, 40);
    if (!TRANSPORTADORAS.includes(transportadora)) errores.transportadora = 'Elige la transportadora.';
    if (transportadora !== 'Entrega directa del equipo' && !/^[A-Za-z0-9-]{5,40}$/.test(guia)) {
      errores.guia = 'Escribe el número de guía (mínimo 5 letras o números).';
    }
    evento.transportadora = transportadora;
    if (guia) evento.guia = guia;
  }
  if (accion === 'cancelar' && nota.length < 5) errores.nota = 'Escribe el motivo de la cancelación para el cliente.';

  if (Object.keys(errores).length) return { errores };
  if (nota) evento.nota = nota;
  return { evento };
}

// Fecha del primer evento de cada estado, para la línea de tiempo.
export function fechasPorEstado(pedido) {
  const fechas = {};
  for (const e of pedido.historial || []) fechas[e.estado] ||= e.fecha;
  return fechas;
}

// Último evento de envío (transportadora y guía), o null.
export const datosDeEnvio = (pedido) => [...(pedido.historial || [])].reverse().find((e) => e.estado === 'enviado') || null;

// Lo que se le avisa al cliente con cada cambio de estado.
export function avisoCliente(pedido, evento) {
  const enlace = `/pedidos/${pedido.id}`;
  const textos = {
    pagado: ['Recibimos tu pago', `El pedido ${pedido.id} quedó pagado. Te avisaremos cuando lo confirmemos.`],
    rechazado: ['Tu pago no se aprobó', `El pedido ${pedido.id} no se cobró. Puedes intentarlo de nuevo.`],
    confirmado: ['Pedido confirmado', `Confirmamos el pedido ${pedido.id}: tu Mati quedó reservada.`],
    preparacion: ['Estamos preparando tu Mati', `El pedido ${pedido.id} está en preparación.`],
    enviado: [
      'Tu pedido va en camino',
      `El pedido ${pedido.id} salió con ${evento.transportadora}${evento.guia ? `, guía ${evento.guia}` : ''}.`
    ],
    entregado: ['Pedido entregado', `El pedido ${pedido.id} figura como entregado. ¡Gracias por comprar Mati!`],
    cancelado: [
      'Pedido cancelado',
      `El pedido ${pedido.id} se canceló${evento.nota && evento.por === 'equipo' ? `: ${evento.nota}` : ''}. El reembolso quedó registrado.`
    ]
  };
  const [titulo, texto] = textos[evento.estado] || ['Tu pedido cambió', `El pedido ${pedido.id} cambió de estado.`];
  return { titulo, texto, enlace };
}
