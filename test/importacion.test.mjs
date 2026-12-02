// Prueba la importación del antiguo data/usuarios.json a la base de datos.
// Usa una carpeta temporal. Se corre con: npm test
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { cifrar, huella } from '../lib/claves.js';

const carpeta = mkdtempSync(path.join(tmpdir(), 'mati-imp-'));
process.env.DATA_DIR = carpeta;

const ahora = Date.now();
const iso = (dias = 0) => new Date(ahora - dias * 86400000).toISOString();
const sim = { version: 1, estado: { minuto: 0, humedad: 50, ph: 6, tanque: 80, lux: 500 }, config: {}, historial: [], alertas: [], probados: [] };

const viejo = {
  usuarios: [
    {
      id: 'u1',
      nombre: 'Ana Antigua',
      correo: 'ana@antes.test',
      contrasena: cifrar('clave-vieja'),
      creado: iso(20),
      materas: [
        {
          id: 'p1',
          nombre: 'Bego',
          especie: 'otra',
          especiePersonal: 'Begonia',
          riegoCada: 3,
          ubicacion: 'Cocina',
          codigo: '',
          creada: iso(10),
          pospuestos: { riego: '2026-12-31' },
          cuidados: [
            { id: 'c1', tipo: 'riego', fecha: iso(2), nota: '', anotado: iso(2) },
            { id: 'c2', tipo: 'sitio', fecha: iso(1), nota: 'más luz', sitio: 'Ventana', anotado: iso(1) }
          ]
        },
        { id: 'p2', nombre: 'Lulú', especie: 'potus', ubicacion: 'Sala', codigo: 'MT-0001', creada: iso(9), cuidados: [] }
      ]
    },
    // Registro dañado: le falta el nombre. Se salta sin detener la importación.
    { id: 'u2', correo: 'roto@antes.test', contrasena: 'x', creado: iso(5), materas: [] }
  ],
  sesiones: [
    { token: 'token-vigente', usuarioId: 'u1', expira: ahora + 86400000 },
    { token: 'token-vencido', usuarioId: 'u1', expira: ahora - 1000 }
  ],
  estados: {
    'u:u1:p2': { sim, actividad: [{ fecha: iso(1), texto: 'Riego' }], guardado: iso(1) },
    [`s:${huella('token-vencido')}:p2`]: { sim, actividad: [], guardado: iso(3) }
  },
  pedidos: [
    {
      id: 'MT-AAA111',
      usuarioId: 'u1',
      creado: iso(4),
      lineas: [{ id: 'mati-premium', nombre: 'Mati Premium', cantidad: 1, precioUnitario: 159000, precioLista: 180000, subtotal: 159000 }],
      subtotal: 159000,
      ahorro: 21000,
      envio: 0,
      total: 159000,
      datosEnvio: { nombre: 'Ana', telefono: '3001234567', ciudad: 'Pereira', direccion: 'Calle 1 # 2-3', notas: '' },
      pago: { metodo: 'tarjeta', aprobado: true, motivo: null, marca: 'Visa', ultimos4: '4242', referencia: 'PAY-OLD1', fecha: iso(4) },
      estado: 'cancelado',
      historial: [
        { estado: 'pagado', fecha: iso(4) },
        { estado: 'cancelado', fecha: iso(3) }
      ],
      reembolso: { monto: 159000, fecha: iso(3), referencia: 'REF-OLD1' }
    }
  ],
  avisos: [{ id: 'a1', usuarioId: 'u1', fecha: iso(3), titulo: 'Pedido cancelado', texto: '...', enlace: '/pedidos/MT-AAA111', leido: false }]
};
const archivo = path.join(carpeta, 'usuarios.json');
const original = JSON.stringify(viejo, null, 2);
writeFileSync(archivo, original);

const { db, uno } = await import('../lib/db.js');
const { iniciarSesion, usuarioDeSesion } = await import('../lib/usuarios.js');
const { pedidoDe } = await import('../lib/pedidos.js');
const { avisosSinLeer } = await import('../lib/avisos.js');
const { leerEstado } = await import('../lib/estados.js');

test('importa las cuentas, plantas, cuidados, pedidos y avisos del JSON', async () => {
  const avisosConsola = [];
  const warn = console.warn;
  console.warn = (m) => avisosConsola.push(m);
  try {
    db();
  } finally {
    console.warn = warn;
  }

  // La sesión vigente sigue funcionando; la contraseña vieja también.
  const ana = await usuarioDeSesion('token-vigente');
  assert.equal(ana.nombre, 'Ana Antigua');
  assert.ok((await iniciarSesion({ correo: 'ana@antes.test', contrasena: 'clave-vieja' })).token);
  assert.equal(await usuarioDeSesion('token-vencido'), null);

  // Plantas en el mismo orden, con sus datos y cuidados.
  assert.deepEqual(ana.materas.map((m) => m.nombre), ['Bego', 'Lulú']);
  const bego = ana.materas[0];
  assert.equal(bego.especiePersonal, 'Begonia');
  assert.equal(bego.riegoCada, 3);
  assert.equal(bego.pospuestos.riego, '2026-12-31');
  assert.deepEqual(bego.cuidados.map((c) => c.id), ['c2', 'c1'], 'el cuidado más reciente primero');
  assert.equal(bego.cuidados[0].sitio, 'Ventana');

  // Estado de la matera de la cuenta real; el de la sesión demo vencida no se importa.
  assert.ok(await leerEstado('u:u1:p2'));
  assert.equal(uno('SELECT COUNT(*) AS n FROM estados_matera').n, 1);

  // Pedido con su pago, reembolso e historial.
  const pedido = await pedidoDe('u1', 'MT-AAA111');
  assert.equal(pedido.estado, 'cancelado');
  assert.equal(pedido.pago.referencia, 'PAY-OLD1');
  assert.equal(pedido.reembolso.referencia, 'REF-OLD1');
  assert.deepEqual(pedido.historial.map((e) => `${e.estado}/${e.por}`), ['pagado/sistema', 'cancelado/cliente']);
  assert.equal(await avisosSinLeer('u1'), 1);

  // El registro dañado se saltó con un aviso en el log; las cuentas demo existen.
  assert.equal(uno("SELECT COUNT(*) AS n FROM usuarios WHERE id = 'u2'").n, 0);
  assert.ok(avisosConsola.some((m) => /u2/.test(m)));
  assert.ok(uno('SELECT COUNT(*) AS n FROM usuarios WHERE demo = 1').n >= 1);

  // El JSON queda intacto como respaldo y la importación queda registrada.
  assert.equal(readFileSync(archivo, 'utf8'), original);
  assert.ok(uno("SELECT valor FROM meta WHERE clave = 'importado_json'").valor);
});
