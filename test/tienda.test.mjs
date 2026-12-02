// Pruebas de la tienda: precios, totales, cupos, validaciones y pago simulado.
// Se corren con: npm test
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { tienda } from '../lib/contenido.js';
import {
  calcularTotales,
  cuposRestantes,
  faltaCupo,
  formatoCOP,
  luhnValido,
  normalizarCarrito,
  procesarPagoSimulado,
  rutaInterna,
  digitoVerificacionNit,
  limpiarComprador,
  validarComprador,
  validarEnvio,
  validarPago,
  vencimientoValido
} from '../lib/tienda.js';

const HOY = new Date(2026, 10, 28);
const tarjetaOk = { titular: 'Ana Pérez', numero: '4242 4242 4242 4242', vencimiento: '12/28', cvv: '123' };
const envioOk = { nombre: 'Ana Pérez', telefono: '300 123 4567', ciudad: 'Pereira', direccion: 'Cra 7 # 20-15' };

describe('precios y totales', () => {
  test('formatea pesos colombianos con puntos de miles', () => {
    assert.equal(formatoCOP(180000), '$180.000');
    assert.equal(formatoCOP(1234567), '$1.234.567');
    assert.equal(formatoCOP(0), '$0');
  });

  test('usa el precio de preventa y calcula el ahorro', () => {
    const t = calcularTotales([{ id: 'mati-premium', cantidad: 1 }]);
    assert.equal(t.subtotal, 159000);
    assert.equal(t.ahorro, 21000);
    assert.equal(t.envio, 0, 'desde $150.000 el envío es gratis');
    assert.equal(t.total, 159000);
  });

  test('cobra el envío por debajo del mínimo', () => {
    const t = calcularTotales([{ id: 'sonda-ph', cantidad: 2 }]);
    assert.equal(t.subtotal, 70000);
    assert.equal(t.envio, tienda.envio);
    assert.equal(t.total, 70000 + tienda.envio);
  });

  test('ignora productos que no existen, cantidades inválidas y precios del navegador', () => {
    const items = normalizarCarrito([
      { id: 'mati-sensor', cantidad: 2, precio: 1 },
      { id: 'mati-sensor', cantidad: 1 },
      { id: 'no-existe', cantidad: 3 },
      { id: 'mati-estandar', cantidad: -4 },
      { id: 'sonda-ph', cantidad: 99 }
    ]);
    assert.deepEqual(items, [
      { id: 'mati-sensor', cantidad: 3 },
      { id: 'sonda-ph', cantidad: tienda.maxPorProducto }
    ]);
    assert.equal(calcularTotales(items).lineas[0].precioUnitario, 85000);
  });

  test('un carrito vacío o corrupto da total cero', () => {
    assert.equal(calcularTotales(null).total, 0);
    assert.equal(calcularTotales('basura').lineas.length, 0);
  });
});

describe('cupos de preventa', () => {
  const pedido = (estado, cantidad) => ({ estado, lineas: [{ id: 'mati-premium', cantidad }] });

  test('descuentan los pedidos pagados y en curso, no los rechazados ni cancelados', () => {
    const r = cuposRestantes([
      pedido('pagado', 3),
      pedido('enviado', 1),
      pedido('entregado', 1),
      pedido('rechazado', 5),
      pedido('cancelado', 2)
    ]);
    assert.equal(r['mati-premium'], 45);
    assert.equal(r['sonda-ph'], null, 'el repuesto no tiene cupo');
  });

  test('avisa cuando se pide más de lo que queda', () => {
    const { lineas } = calcularTotales([{ id: 'mati-premium', cantidad: 2 }]);
    assert.equal(faltaCupo(lineas, { 'mati-premium': 5 }), null);
    assert.match(faltaCupo(lineas, { 'mati-premium': 1 }), /solo quedan 1/);
    assert.match(faltaCupo(lineas, { 'mati-premium': 0 }), /Se agotó/);
  });
});

describe('validaciones del checkout', () => {
  test('acepta un envío completo y rechaza uno incompleto', () => {
    assert.deepEqual(validarEnvio(envioOk), {});
    const e = validarEnvio({ nombre: 'A', telefono: '123', ciudad: '', direccion: 'x' });
    assert.deepEqual(Object.keys(e).sort(), ['ciudad', 'direccion', 'nombre', 'telefono']);
  });

  test('valida tarjetas con el algoritmo de Luhn', () => {
    assert.ok(luhnValido('4242 4242 4242 4242'));
    assert.ok(luhnValido(tienda.tarjetasPrueba.rechazada));
    assert.ok(!luhnValido('4242 4242 4242 4241'));
    assert.ok(!luhnValido('1234'));
  });

  test('el vencimiento debe ser futuro y con formato MM/AA', () => {
    assert.ok(vencimientoValido('11/26', HOY), 'vale hasta el final de su mes');
    assert.ok(!vencimientoValido('10/26', HOY));
    assert.ok(!vencimientoValido('13/30', HOY));
    assert.ok(!vencimientoValido('2030-01', HOY));
  });

  test('pide los datos de cada método de pago', () => {
    assert.deepEqual(validarPago('tarjeta', tarjetaOk, HOY), {});
    assert.ok(validarPago('tarjeta', { ...tarjetaOk, cvv: '1' }, HOY).cvv);
    assert.ok(validarPago('pse', { banco: 'Banco Inventado' }, HOY).banco);
    assert.deepEqual(validarPago('pse', { banco: 'Bancolombia' }, HOY), {});
    assert.ok(validarPago('nequi', { celularNequi: '123' }, HOY).celularNequi);
    assert.ok(validarPago('bitcoin', {}, HOY).metodo);
  });
});

describe('pago simulado', () => {
  test('aprueba una tarjeta válida y solo guarda los últimos 4 dígitos', () => {
    const pago = procesarPagoSimulado('tarjeta', tarjetaOk);
    assert.equal(pago.aprobado, true);
    assert.equal(pago.marca, 'Visa');
    assert.equal(pago.ultimos4, '4242');
    assert.ok(!JSON.stringify(pago).includes('42424242'), 'no guarda el número completo');
    assert.ok(!('cvv' in pago));
  });

  test('rechaza la tarjeta de prueba de fondos insuficientes', () => {
    const pago = procesarPagoSimulado('tarjeta', { ...tarjetaOk, numero: tienda.tarjetasPrueba.rechazada });
    assert.equal(pago.aprobado, false);
    assert.match(pago.motivo, /fondos insuficientes/);
  });

  test('PSE y Nequi se aprueban', () => {
    assert.equal(procesarPagoSimulado('pse', { banco: 'Davivienda' }).aprobado, true);
    const nequi = procesarPagoSimulado('nequi', { celularNequi: '3001234567' });
    assert.equal(nequi.aprobado, true);
    assert.equal(nequi.celular, '•••4567');
  });
});

describe('redirección después de iniciar sesión', () => {
  test('solo permite rutas de este mismo sitio', () => {
    assert.equal(rutaInterna('/tienda/pagar'), '/tienda/pagar');
    assert.equal(rutaInterna('//otro-sitio.com'), null);
    assert.equal(rutaInterna('https://otro-sitio.com'), null);
    assert.equal(rutaInterna('/' + String.fromCharCode(92) + 'otro-sitio.com'), null);
    assert.equal(rutaInterna(undefined), null);
  });
});

describe('datos del comprador', () => {
  const ok = { tipoDocumento: 'CC', documento: '1.088.123.456', correo: 'ana@correo.com' };

  test('acepta una cédula con puntos y un correo válido', () => {
    assert.deepEqual(validarComprador(ok), {});
    assert.deepEqual(limpiarComprador({ ...ok, correo: ' Ana@Correo.com ' }), {
      tipoDocumento: 'CC',
      documento: '1088123456',
      correo: 'ana@correo.com'
    });
  });

  test('rechaza tipo, documento o correo inválidos', () => {
    assert.ok(validarComprador({ ...ok, tipoDocumento: 'XX' }).tipoDocumento);
    assert.ok(validarComprador({ ...ok, documento: '123' }).documento);
    assert.ok(validarComprador({ ...ok, documento: '12345abc' }).documento, 'la cédula es solo números');
    assert.ok(validarComprador({ ...ok, correo: 'ana@correo' }).correo);
    assert.deepEqual(validarComprador({ tipoDocumento: 'PA', documento: 'ab123456', correo: 'a@b.co' }), {});
  });

  test('NIT: calcula y revisa el dígito de verificación de la DIAN', () => {
    assert.equal(digitoVerificacionNit('890900608'), 9); // Almacenes Éxito
    assert.equal(digitoVerificacionNit('860034313'), 7); // Davivienda
    const nit = { tipoDocumento: 'NIT', correo: 'compras@empresa.co' };
    assert.deepEqual(validarComprador({ ...nit, documento: '890.900.608-9' }), {});
    assert.ok(validarComprador({ ...nit, documento: '890900608-1' }).documento, 'dígito equivocado');
    assert.ok(validarComprador({ ...nit, documento: '89090060' }).documento, 'faltan números');
    assert.equal(limpiarComprador({ ...nit, documento: '890900608' }).documento, '890900608-9', 'se completa el dígito');
  });
});

