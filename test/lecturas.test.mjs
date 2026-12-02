// Matera física: validación de lo que envía la ESP32, estado de la planta y
// recorrido completo con la base de datos (temporal). Se corre con: npm test
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { describe, test } from 'node:test';

process.env.DATA_DIR = mkdtempSync(path.join(tmpdir(), 'mati-lecturas-'));

const { validarLectura, evaluarLectura, enLinea, nivel } = await import('../lib/lecturas.js');
const { uno } = await import('../lib/db.js');
const { crearUsuario, usuarioDeSesion } = await import('../lib/usuarios.js');
const { crearPlanta } = await import('../lib/materas.js');
const { avisosDe } = await import('../lib/avisos.js');
const disp = await import('../lib/dispositivos.js');

// 2 p. m. en Colombia (de día) y 10 p. m. (de noche).
const DIA = new Date('2026-12-01T19:00:00Z');
const NOCHE = new Date('2026-12-02T03:00:00Z');
const despues = (fecha, s) => new Date(fecha.getTime() + s * 1000);

describe('validarLectura', () => {
  const base = { codigo: 'mt-0007', clave: 'abc', humedad: 45.27, ph: '6.2', luz: 1800 };

  test('acepta una lectura completa y redondea a un decimal', () => {
    const r = validarLectura(base);
    assert.equal(r.codigo, 'MT-0007');
    assert.deepEqual(r.lectura, { humedad: 45.3, ph: 6.2, luz: 1800 });
    assert.equal(r.bomba, false);
  });

  test('acepta materas con solo algunos sensores', () => {
    assert.deepEqual(validarLectura({ codigo: 'MT-0007', clave: 'x', humedad: 30 }).lectura, { humedad: 30, ph: null, luz: null });
  });

  test('rechaza datos fuera de rango, sin sensores o sin credenciales', () => {
    assert.ok(validarLectura({ ...base, humedad: 140 }).error);
    assert.ok(validarLectura({ ...base, ph: 'ácido' }).error);
    assert.ok(validarLectura({ codigo: 'MT-0007', clave: 'x' }).error);
    assert.ok(validarLectura({ ...base, clave: '' }).error);
    assert.ok(validarLectura({ ...base, codigo: 'MT-7' }).error);
    assert.ok(validarLectura(null).error);
    assert.ok(validarLectura([1]).error);
  });
});

describe('evaluarLectura', () => {
  test('detecta sed, exceso y pH fuera de rango según la especie', () => {
    assert.deepEqual(evaluarLectura({ humedad: 50, ph: 6.2, luz: 3000 }, 'potus', DIA).problemas, []);
    assert.equal(evaluarLectura({ humedad: 20, ph: 6.2, luz: 3000 }, 'potus', DIA).cara, 'sedienta');
    assert.equal(evaluarLectura({ humedad: 90, ph: 6.2, luz: 3000 }, 'potus', DIA).cara, 'ahogada');
    assert.equal(evaluarLectura({ humedad: 50, ph: 4.9, luz: 3000 }, 'potus', DIA).cara, 'mareada');
    // 20 % es sed para un potus pero normal para un cactus.
    assert.deepEqual(evaluarLectura({ humedad: 20 }, 'cactus', DIA).problemas, []);
  });

  test('la falta de luz solo cuenta de día', () => {
    assert.equal(evaluarLectura({ humedad: 50, luz: 5 }, 'potus', DIA).cara, 'sueno');
    assert.deepEqual(evaluarLectura({ humedad: 50, luz: 5 }, 'potus', NOCHE).problemas, []);
  });

  test('niveles y conexión', () => {
    assert.equal(nivel(30, [40, 60]), 'bajo');
    assert.equal(nivel(50, [40, 60]), 'ok');
    assert.equal(nivel(null, [40, 60]), null);
    assert.equal(enLinea(DIA.toISOString(), despues(DIA, 60)), true);
    assert.equal(enLinea(DIA.toISOString(), despues(DIA, 600)), false);
    assert.equal(enLinea(null), false);
  });
});

describe('matera física con la base de datos', () => {
  test('registrar, conectar, recibir lecturas, avisar y regar', async () => {
    const { codigo, clave } = await disp.registrarDispositivo({ nota: 'Prototipo' });
    assert.match(codigo, /^MT-\d{4}$/);
    assert.equal(clave.length, 16);
    assert.ok((await disp.registrarDispositivo({ codigo })).error, 'no repite código');
    assert.notEqual(uno('SELECT clave FROM dispositivos WHERE codigo = ?', codigo).clave, clave, 'la clave se guarda cifrada');

    const { token } = await crearUsuario({ nombre: 'Ana', correo: 'ana@lecturas.test', contrasena: '12345678' });
    const ana = await usuarioDeSesion(token);
    const otra = await crearUsuario({ nombre: 'Beto', correo: 'beto@lecturas.test', contrasena: '12345678' });
    const beto = await usuarioDeSesion(otra.token);

    assert.ok((await crearPlanta(ana.id, { nombre: 'Lulú', especie: 'potus', ubicacion: 'Sala', codigo: 'MT-9999' })).errores.codigo, 'código no registrado');
    const { planta } = await crearPlanta(ana.id, { nombre: 'Lulú', especie: 'potus', ubicacion: 'Sala', codigo });
    assert.ok(planta, 'se conecta');
    const choque = await crearPlanta(beto.id, { nombre: 'Pepa', especie: 'potus', ubicacion: 'Sala', codigo });
    assert.match(choque.errores.codigo, /otra cuenta/);

    // MT-0042 es el código de ejemplo de la planta de la demo: no impide conectar una matera real con ese código.
    await disp.registrarDispositivo({ codigo: 'MT-0042' });
    assert.ok((await crearPlanta(beto.id, { nombre: 'Pepa', especie: 'potus', ubicacion: 'Sala', codigo: 'MT-0042' })).planta);

    // Sin lecturas todavía.
    let panel = await disp.panelMatera(ana.id, planta.id, DIA);
    assert.equal(panel.ultima, null);
    assert.equal(panel.enLinea, false);

    // Clave equivocada.
    assert.equal((await disp.recibirLectura({ codigo, clave: 'mala', lectura: { humedad: 50, ph: 6.2, luz: 3000 } }, DIA)).estado, 401);

    // Lectura normal: sin avisos.
    let r = await disp.recibirLectura({ codigo, clave, lectura: { humedad: 50, ph: 6.2, luz: 3000 }, bomba: true }, DIA);
    assert.equal(r.estado, 200);
    assert.deepEqual(r.respuesta, { ok: true, regar: 0, cada: 30, problemas: [] });

    // Muy seguido: se rechaza.
    assert.equal((await disp.recibirLectura({ codigo, clave, lectura: { humedad: 50 } }, despues(DIA, 3))).estado, 429);

    // Se seca: un aviso, y no se repite mientras siga seca.
    await disp.recibirLectura({ codigo, clave, lectura: { humedad: 25, ph: 6.2, luz: 3000 }, bomba: true }, despues(DIA, 30));
    await disp.recibirLectura({ codigo, clave, lectura: { humedad: 24, ph: 6.2, luz: 3000 }, bomba: true }, despues(DIA, 60));
    const avisos = await avisosDe(ana.id);
    assert.equal(avisos.filter((a) => /tiene sed/.test(a.titulo)).length, 1);
    assert.equal(avisos[0].enlace, `/plantas/${planta.id}`);

    panel = await disp.panelMatera(ana.id, planta.id, despues(DIA, 70));
    assert.equal(panel.cara, 'sedienta');
    assert.equal(panel.enLinea, true);
    assert.equal(panel.historial.length, 3);
    assert.equal(panel.bomba, true);
    // Next.js solo envía al navegador objetos simples (las filas de node:sqlite no lo son).
    const simple = (o) => Object.getPrototypeOf(o) === Object.prototype;
    assert.ok(panel.historial.every(simple) && simple(panel.ultima), 'el panel se puede enviar al navegador');

    // Riego desde la app: una sola orden pendiente, que la matera recoge una vez.
    assert.ok((await disp.regarMatera(ana.id, planta.id, despues(DIA, 75))).orden);
    assert.ok((await disp.regarMatera(ana.id, planta.id, despues(DIA, 76))).error, 'no se acumulan órdenes');
    assert.ok((await disp.regarMatera(beto.id, planta.id, despues(DIA, 76))).error, 'otra cuenta no puede regarla');
    r = await disp.recibirLectura({ codigo, clave, lectura: { humedad: 24 }, bomba: true }, despues(DIA, 90));
    assert.equal(r.respuesta.regar, 5);
    r = await disp.recibirLectura({ codigo, clave, lectura: { humedad: 55 }, bomba: true }, despues(DIA, 120));
    assert.equal(r.respuesta.regar, 0, 'la orden se entrega una sola vez');
    panel = await disp.panelMatera(ana.id, planta.id, despues(DIA, 125));
    assert.equal(panel.riegos.length, 1, 'el riego queda en los cuidados');
    assert.ok(panel.riegos.every(simple));
    assert.equal(panel.cara, 'feliz');

    // Sin bomba: "Ya la regué" se anota como cuidado.
    await disp.recibirLectura({ codigo, clave, lectura: { humedad: 55 }, bomba: false }, despues(DIA, 150));
    assert.ok((await disp.regarMatera(ana.id, planta.id, despues(DIA, 155))).anotado);

    // El equipo ve la matera, en línea y conectada a la planta de Ana.
    const [m] = (await disp.listarDispositivos(despues(DIA, 160))).filter((d) => d.codigo === codigo);
    assert.equal(m.planta.nombre, 'Lulú');
    assert.equal(m.enLinea, true);

    // Nueva clave: la anterior deja de servir.
    const nueva = await disp.cambiarClave(codigo);
    assert.equal((await disp.recibirLectura({ codigo, clave, lectura: { humedad: 50 } }, despues(DIA, 400))).estado, 401);
    assert.equal((await disp.recibirLectura({ codigo, clave: nueva.clave, lectura: { humedad: 50 } }, despues(DIA, 400))).estado, 200);
  });
});
