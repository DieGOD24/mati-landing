// Pruebas de la base de datos: cuentas, plantas, pedidos, transacciones y reglas.
// Usa una base temporal (no toca data/). Se corren con: npm test
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { describe, test } from 'node:test';

process.env.DATA_DIR = mkdtempSync(path.join(tmpdir(), 'mati-db-'));
process.env.ADMIN_CORREOS = 'equipo@mati.test';

const { db, todos, uno } = await import('../lib/db.js');
const { crearUsuario, iniciarSesion, cerrarSesion, usuarioDeSesion } = await import('../lib/usuarios.js');
const { crearPlanta, actualizarPlanta, eliminarPlanta, registrarCuidado, posponerRecordatorio } = await import('../lib/materas.js');
const { guardarEstado, leerEstado, claveEstado } = await import('../lib/estados.js');
const { crearPedido, cambiarEstado, cupos, pedidoDe, todosLosPedidos } = await import('../lib/pedidos.js');
const { avisosDe, avisosSinLeer } = await import('../lib/avisos.js');
const { registrarDispositivo } = await import('../lib/dispositivos.js');
const { diaDe } = await import('../lib/cuidados.js'); // día en hora de Colombia

const cuenta = async (nombre) => {
  const { token } = await crearUsuario({ nombre, correo: `${nombre.toLowerCase()}@prueba.test`, contrasena: '12345678' });
  return { token, usuario: await usuarioDeSesion(token) };
};
const envio = { nombre: 'Ana Prueba', telefono: '300 123 4567', ciudad: 'Pereira', direccion: 'Calle 10 # 20-30' };
const tarjeta = (numero = '4242424242424242') => ({ titular: 'Ana', numero, vencimiento: '12/30', cvv: '123' });

describe('esquema', () => {
  test('crea las tablas y las cuentas demo', () => {
    db();
    const tablas = todos("SELECT name FROM sqlite_master WHERE type = 'table'").map((t) => t.name);
    for (const t of ['usuarios', 'sesiones', 'plantas', 'cuidados', 'estados_matera', 'pedidos', 'lineas_pedido', 'pagos', 'reembolsos', 'eventos_pedido', 'avisos']) {
      assert.ok(tablas.includes(t), `falta la tabla ${t}`);
    }
    assert.ok(uno('SELECT COUNT(*) AS n FROM usuarios WHERE demo = 1').n >= 1);
    assert.equal(uno('PRAGMA foreign_keys').foreign_keys, 1, 'las llaves foráneas están activas');
  });

  test('la base rechaza datos que rompen las reglas', () => {
    assert.throws(() => db().prepare("INSERT INTO sesiones (token, usuario_id, expira) VALUES ('x', 'no-existe', 1)").run(), /FOREIGN KEY/);
    const demo = uno('SELECT id FROM usuarios WHERE demo = 1').id;
    assert.throws(
      () => db().prepare("INSERT INTO avisos (id, usuario_id, fecha, titulo, texto, enlace, leido) VALUES ('a', ?, 'x', 't', 't', '/', 7)").run(demo),
      /CHECK/
    );
    assert.throws(() => db().prepare("INSERT INTO usuarios (id, nombre, correo, contrasena, creado) VALUES ('b', 'B', ?, 'x', 'x')").run(
      uno('SELECT correo FROM usuarios WHERE id = ?', demo).correo
    ), /UNIQUE/);
  });
});

describe('cuentas y sesiones', () => {
  test('registro, ingreso y cierre de sesión', async () => {
    const { token, usuario } = await cuenta('Lola');
    assert.equal(usuario.correo, 'lola@prueba.test');
    assert.ok(!('contrasena' in usuario), 'nunca devuelve la contraseña');
    assert.match(uno('SELECT contrasena FROM usuarios WHERE id = ?', usuario.id).contrasena, /^[0-9a-f]{32}:[0-9a-f]{128}$/);

    assert.equal((await crearUsuario({ nombre: 'Otra', correo: 'LOLA@prueba.test ', contrasena: '12345678' })).error?.includes('Ya existe'), true);
    assert.ok((await iniciarSesion({ correo: 'lola@prueba.test', contrasena: 'mala-clave' })).error);
    const otra = await iniciarSesion({ correo: 'Lola@Prueba.test', contrasena: '12345678' });
    assert.ok(otra.token);

    await cerrarSesion(token);
    assert.equal(await usuarioDeSesion(token), null);
    assert.ok(await usuarioDeSesion(otra.token), 'la otra sesión sigue abierta');
  });
});

describe('plantas y cuidados', () => {
  test('crear, editar, anotar cuidados y borrar en cascada', async () => {
    const { usuario } = await cuenta('Pepe');
    const r = await crearPlanta(usuario.id, { nombre: 'Bego', especie: 'otra', especiePersonal: 'Begonia', riegoCada: '3', ubicacion: 'Cocina', codigo: '', ultimoRiego: '' });
    assert.ok(r.planta, JSON.stringify(r));
    assert.ok((await crearPlanta(usuario.id, { nombre: 'bego', especie: 'potus', ubicacion: 'Sala', codigo: '' })).errores.nombre, 'no repite nombre');

    await registrarCuidado(usuario.id, r.planta.id, { tipo: 'riego', fecha: diaDe(new Date()), nota: 'bien' });
    await posponerRecordatorio(usuario.id, r.planta.id, 'abono');
    let p = (await usuarioDeSesion((await iniciarSesion({ correo: 'pepe@prueba.test', contrasena: '12345678' })).token)).materas[0];
    assert.equal(p.especiePersonal, 'Begonia');
    assert.equal(p.cuidados.length, 1);
    assert.ok(p.pospuestos.abono);

    // Solo se conecta una matera física que el equipo registró.
    assert.ok((await actualizarPlanta(usuario.id, r.planta.id, { nombre: 'Bego', especie: 'potus', ubicacion: 'Cocina', codigo: 'mt 1234' })).errores.codigo);
    await registrarDispositivo({ codigo: 'MT-1234' });
    await actualizarPlanta(usuario.id, r.planta.id, { nombre: 'Bego', especie: 'potus', ubicacion: 'Cocina', codigo: 'mt 1234' });
    p = uno('SELECT * FROM plantas WHERE id = ?', r.planta.id);
    assert.equal(p.especie_personal, null, 'al dejar de ser "otra" se borran sus datos');
    assert.equal(p.codigo, 'MT-1234');

    await eliminarPlanta(usuario.id, r.planta.id);
    assert.equal(uno('SELECT COUNT(*) AS n FROM cuidados WHERE planta_id = ?', r.planta.id).n, 0, 'sus cuidados se borran en cascada');
  });

  test('la planta de la demo está protegida y el estado demo es por sesión', async () => {
    const demo = uno("SELECT id FROM usuarios WHERE demo = 1 AND tipo = 'botanica'");
    const planta = uno('SELECT id FROM plantas WHERE usuario_id = ? AND protegida = 1', demo.id);
    assert.ok((await eliminarPlanta(demo.id, planta.id)).error);

    const correo = uno('SELECT correo FROM usuarios WHERE id = ?', demo.id).correo;
    const { contrasena } = (await import('../lib/contenido.js')).CUENTAS_DEMO.find((c) => c.correo === correo);
    const { token } = await iniciarSesion({ correo, contrasena });
    const usuario = await usuarioDeSesion(token);
    const { crearSimulacion } = await import('../lib/simulador.js');
    const fila = usuario.materas.find((m) => m.id === planta.id);
    const r = await guardarEstado(usuario, token, planta.id, JSON.stringify(crearSimulacion(fila)), []);
    assert.ok(r.guardado, JSON.stringify(r));
    const clave = claveEstado(usuario, token, planta.id);
    assert.ok(await leerEstado(clave));
    await cerrarSesion(token);
    assert.equal(await leerEstado(clave), null, 'el estado demo se borra con su sesión');
  });
});

describe('pedidos (transacciones)', () => {
  test('una compra guarda pedido, líneas, pago, historial y avisos juntos', async () => {
    const { usuario } = await cuenta('Compradora');
    const antes = (await cupos())['mati-premium'];
    const comprador = { tipoDocumento: 'NIT', documento: '890.900.608', correo: 'Compras@Empresa.co' };
    const { pedido } = await crearPedido(usuario.id, { items: [{ id: 'mati-premium', cantidad: 2 }], comprador, envio, metodo: 'tarjeta', pago: tarjeta() });
    assert.equal(pedido.estado, 'pagado');
    assert.deepEqual(pedido.comprador, { tipoDocumento: 'NIT', documento: '890900608-9', correo: 'compras@empresa.co' });
    assert.equal(pedido.lineas[0].cantidad, 2);
    assert.equal(pedido.pago.ultimos4, '4242');
    assert.equal(pedido.datosEnvio.telefono, '3001234567');
    assert.equal(uno('SELECT monto FROM pagos WHERE pedido_id = ?', pedido.id).monto, pedido.total);
    assert.equal((await cupos())['mati-premium'], antes - 2);
    assert.equal(await avisosSinLeer(usuario.id), 1);
    assert.deepEqual(await pedidoDe(usuario.id, pedido.id), pedido, 'se lee igual a como se guardó');
  });

  test('si no hay cupo no se guarda nada', async () => {
    const { usuario } = await cuenta('Tarde');
    const { tienda } = await import('../lib/contenido.js');
    // Se agota la preventa de Premium con compras normales.
    for (let quedan = (await cupos())['mati-premium']; quedan > 0; quedan = (await cupos())['mati-premium']) {
      const cantidad = Math.min(quedan, tienda.maxPorProducto);
      await crearPedido(usuario.id, { items: [{ id: 'mati-premium', cantidad }], envio, metodo: 'pse', pago: { banco: 'Bancolombia' } });
    }
    const n = uno('SELECT COUNT(*) AS n FROM pedidos').n;
    const avisos = await avisosSinLeer(usuario.id);
    const r = await crearPedido(usuario.id, { items: [{ id: 'mati-premium', cantidad: 1 }], envio, metodo: 'pse', pago: { banco: 'Bancolombia' } });
    assert.match(r.error, /Se agotó/);
    assert.equal(uno('SELECT COUNT(*) AS n FROM pedidos').n, n);
    assert.equal(await avisosSinLeer(usuario.id), avisos, 'tampoco queda un aviso suelto');
  });

  test('un error a mitad de la compra deshace todo (ROLLBACK)', async () => {
    const { usuario } = await cuenta('Fallo');
    const n = uno('SELECT COUNT(*) AS n FROM pedidos').n;
    // Un método que la base no acepta hace fallar el INSERT del pago, después del pedido y sus líneas.
    await assert.rejects(crearPedido(usuario.id, { items: [{ id: 'mati-sensor', cantidad: 1 }], envio, metodo: 'efectivo', pago: {} }));
    assert.equal(uno('SELECT COUNT(*) AS n FROM pedidos').n, n, 'no quedó el pedido a medias');
    assert.equal(uno("SELECT COUNT(*) AS n FROM lineas_pedido WHERE producto_id = 'mati-sensor' AND pedido_id NOT IN (SELECT id FROM pedidos)").n, 0);
  });

  test('pago rechazado: se registra, no ocupa cupo y no avisa al equipo', async () => {
    await cuenta('Equipo'); // equipo@prueba.test no es admin; el admin es equipo@mati.test
    const { usuario: admin } = await (async () => {
      const { token } = await crearUsuario({ nombre: 'Admin', correo: 'equipo@mati.test', contrasena: '12345678' });
      return { usuario: await usuarioDeSesion(token) };
    })();
    const { usuario } = await cuenta('Rechazo');
    const antes = (await cupos())['mati-estandar'];
    const { pedido } = await crearPedido(usuario.id, { items: [{ id: 'mati-estandar', cantidad: 1 }], envio, metodo: 'tarjeta', pago: tarjeta('4000000000000002') });
    assert.equal(pedido.estado, 'rechazado');
    assert.equal((await cupos())['mati-estandar'], antes);
    assert.equal(await avisosSinLeer(admin.id), 0);
  });

  test('el flujo completo queda en eventos_pedido y el reembolso en su tabla', async () => {
    const admin = uno("SELECT id FROM usuarios WHERE correo = 'equipo@mati.test'");
    const { usuario } = await cuenta('Flujo');
    const { pedido } = await crearPedido(usuario.id, { items: [{ id: 'mati-sensor', cantidad: 1 }], envio, metodo: 'nequi', pago: { celularNequi: '3001234567' } });
    assert.equal(await avisosSinLeer(admin.id) > 0, true, 'el equipo recibe el pedido nuevo');

    const eq = { nombre: 'Admin' };
    assert.ok((await cambiarEstado(pedido.id, 'enviar', 'equipo', eq, { transportadora: 'Envía', guia: '12345' })).errores, 'no salta pasos');
    await cambiarEstado(pedido.id, 'confirmar', 'equipo', eq);
    await cambiarEstado(pedido.id, 'preparar', 'equipo', eq);
    await cambiarEstado(pedido.id, 'enviar', 'equipo', eq, { transportadora: 'Envía', guia: 'ABC12345' });
    const fin = await cambiarEstado(pedido.id, 'recibir', 'cliente', { usuarioId: usuario.id });
    assert.deepEqual(fin.pedido.historial.map((e) => `${e.estado}/${e.por}`), [
      'pagado/sistema', 'confirmado/equipo', 'preparacion/equipo', 'enviado/equipo', 'entregado/cliente'
    ]);
    assert.equal(fin.pedido.historial[3].guia, 'ABC12345');
    // pagado, confirmado, en preparación y enviado (lo que hace el propio cliente no le genera aviso)
    assert.equal((await avisosDe(usuario.id)).length, 4);

    const otro = await crearPedido(usuario.id, { items: [{ id: 'mati-sensor', cantidad: 1 }], envio, metodo: 'pse', pago: { banco: 'Bancolombia' } });
    const intruso = await cuenta('Intruso');
    assert.ok((await cambiarEstado(otro.pedido.id, 'anular', 'cliente', { usuarioId: intruso.usuario.id })).errores);
    const c = await cambiarEstado(otro.pedido.id, 'cancelar', 'equipo', eq, { nota: 'Sin cobertura' });
    assert.equal(c.pedido.reembolso.monto, c.pedido.total);
    assert.equal(uno('SELECT COUNT(*) AS n FROM reembolsos WHERE pedido_id = ?', otro.pedido.id).n, 1);
    assert.ok((await todosLosPedidos()).find((p) => p.id === otro.pedido.id).cliente.correo);
  });
});
