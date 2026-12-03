// Pruebas del flujo operativo de los pedidos y del rol de administrador.
// Se corren con: npm test
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import {
  FLUJO,
  accionesPara,
  avisoCliente,
  cancelable,
  datosDeEnvio,
  fechasPorEstado,
  validarAccion
} from '../lib/flujoPedido.js';
import { correosAdmin, esAdmin } from '../lib/roles.js';

const pedido = (estado, historial = []) => ({ id: 'MT-ABC123', estado, historial });

describe('flujo del pedido', () => {
  test('el equipo lo lleva paso a paso de pagado a entregado', () => {
    const p = pedido('pagado');
    const pasos = [
      ['confirmar', {}],
      ['preparar', {}],
      ['enviar', { transportadora: 'Servientrega', guia: '2401587733' }],
      ['entregar', {}]
    ];
    for (const [accion, datos] of pasos) {
      const r = validarAccion(p, accion, 'equipo', datos);
      assert.ok(r.evento, `${accion}: ${JSON.stringify(r.errores)}`);
      p.estado = r.evento.estado;
    }
    assert.equal(p.estado, 'entregado');
  });

  test('no se puede saltar pasos ni devolverse', () => {
    assert.ok(validarAccion(pedido('pagado'), 'enviar', 'equipo', { transportadora: 'Envía', guia: '12345' }).errores);
    assert.ok(validarAccion(pedido('enviado'), 'confirmar', 'equipo').errores);
    assert.ok(validarAccion(pedido('entregado'), 'cancelar', 'equipo', { nota: 'ya no' }).errores);
    assert.ok(validarAccion(pedido('rechazado'), 'confirmar', 'equipo').errores);
  });

  test('cada actor solo usa sus acciones', () => {
    assert.ok(validarAccion(pedido('pagado'), 'confirmar', 'cliente').errores, 'el cliente no confirma');
    assert.ok(validarAccion(pedido('enviado'), 'recibir', 'equipo').errores, 'el equipo no "recibe"');
    assert.equal(validarAccion(pedido('enviado'), 'recibir', 'cliente').evento.estado, 'entregado');
    assert.ok(validarAccion(pedido('pagado'), 'inventada', 'equipo').errores);
  });

  test('enviar pide transportadora y guía, salvo entrega directa', () => {
    const sinDatos = validarAccion(pedido('preparacion'), 'enviar', 'equipo', {});
    assert.ok(sinDatos.errores.transportadora && sinDatos.errores.guia);
    assert.ok(validarAccion(pedido('preparacion'), 'enviar', 'equipo', { transportadora: 'Coordinadora', guia: '12' }).errores.guia);
    const directa = validarAccion(pedido('preparacion'), 'enviar', 'equipo', { transportadora: 'Entrega directa del equipo' });
    assert.equal(directa.evento.estado, 'enviado');
  });

  test('el equipo cancela con un motivo; el cliente solo antes de la preparación', () => {
    assert.ok(validarAccion(pedido('confirmado'), 'cancelar', 'equipo', { nota: '' }).errores.nota);
    const r = validarAccion(pedido('preparacion'), 'cancelar', 'equipo', { nota: 'Sin cobertura en la ciudad' });
    assert.equal(r.evento.nota, 'Sin cobertura en la ciudad');
    assert.equal(cancelable(pedido('confirmado')), true);
    assert.equal(cancelable(pedido('preparacion')), false);
    assert.deepEqual(accionesPara(pedido('preparacion'), 'cliente'), []);
    assert.deepEqual(accionesPara(pedido('enviado'), 'cliente'), ['recibir']);
    assert.deepEqual(accionesPara(pedido('pagado'), 'equipo'), ['confirmar', 'cancelar']);
  });

  test('la línea de tiempo usa la fecha real de cada estado', () => {
    const p = pedido('enviado', [
      { estado: 'pagado', fecha: '2026-12-01T10:00:00Z' },
      { estado: 'confirmado', fecha: '2026-12-01T12:00:00Z' },
      { estado: 'preparacion', fecha: '2026-12-02T09:00:00Z' },
      { estado: 'enviado', fecha: '2026-12-03T09:00:00Z', transportadora: 'Envía', guia: 'ABC12345' }
    ]);
    const fechas = fechasPorEstado(p);
    assert.equal(fechas.confirmado, '2026-12-01T12:00:00Z');
    assert.equal(fechas.entregado, undefined);
    assert.equal(datosDeEnvio(p).guia, 'ABC12345');
    assert.deepEqual(FLUJO, ['pagado', 'confirmado', 'preparacion', 'enviado', 'entregado']);
  });

  test('el aviso al cliente dice qué pasó', () => {
    const a = avisoCliente(pedido('enviado'), { estado: 'enviado', transportadora: 'Servientrega', guia: '999888' });
    assert.match(a.texto, /Servientrega, guía 999888/);
    assert.equal(a.enlace, '/pedidos/MT-ABC123');
    const c = avisoCliente(pedido('cancelado'), { estado: 'cancelado', por: 'equipo', nota: 'Sin cobertura' });
    assert.match(c.texto, /Sin cobertura/);
  });
});

describe('rol de administrador', () => {
  test('sale de la lista de correos, sin importar mayúsculas ni espacios', () => {
    const lista = correosAdmin(' Equipo@Mati.co , otra@correo.com,');
    assert.deepEqual(lista, ['equipo@mati.co', 'otra@correo.com']);
    assert.equal(esAdmin({ correo: 'equipo@mati.co' }, lista), true);
    assert.equal(esAdmin({ correo: 'cliente@correo.com' }, lista), false);
  });

  test('sin ADMIN_CORREOS en el servidor, la administradora es admin@mail.com', () => {
    assert.deepEqual(correosAdmin(''), ['admin@mail.com']);
    assert.deepEqual(correosAdmin(undefined), ['admin@mail.com']);
    assert.equal(esAdmin({ correo: 'Admin@Mail.com' }, correosAdmin('')), true);
    assert.equal(esAdmin({ correo: 'equipo@prueba.com' }, correosAdmin('')), false);
    // Si la variable existe, manda ella: admin@mail.com ya no es administradora.
    assert.equal(esAdmin({ correo: 'admin@mail.com' }, correosAdmin('equipo@mati.co')), false);
  });

  test('las cuentas demo y la sesión vacía nunca son administradoras', () => {
    assert.equal(esAdmin({ correo: 'equipo@mati.co', demo: true }, ['equipo@mati.co']), false);
    assert.equal(esAdmin(null, ['equipo@mati.co']), false);
    assert.equal(esAdmin({ correo: 'equipo@mati.co' }, []), false);
  });
});
