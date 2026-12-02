// Una base creada con la versión 1 del esquema (sin datos del comprador ni
// tablas de las materas físicas) se actualiza sola al arrancar, sin perder datos. Se corre con: npm test
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';

const carpeta = mkdtempSync(path.join(tmpdir(), 'mati-v1-'));
process.env.DATA_DIR = carpeta;

// Tabla de pedidos tal como la creaba la versión 1.
const v1 = new DatabaseSync(path.join(carpeta, 'mati.db'));
v1.exec(`
  CREATE TABLE meta (clave TEXT PRIMARY KEY, valor TEXT NOT NULL);
  INSERT INTO meta VALUES ('version_esquema', '1'), ('importado_json', 'no había archivo');
  CREATE TABLE usuarios (id TEXT PRIMARY KEY, nombre TEXT NOT NULL, correo TEXT NOT NULL UNIQUE, contrasena TEXT NOT NULL,
    creado TEXT NOT NULL, demo INTEGER NOT NULL DEFAULT 0, tipo TEXT, rol TEXT);
  INSERT INTO usuarios (id, nombre, correo, contrasena, creado) VALUES ('u1', 'Ana', 'ana@v1.test', 'x:y', '2026-11-01');
  CREATE TABLE pedidos (id TEXT PRIMARY KEY, usuario_id TEXT NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
    creado TEXT NOT NULL, estado TEXT NOT NULL, subtotal INTEGER NOT NULL, ahorro INTEGER NOT NULL DEFAULT 0,
    costo_envio INTEGER NOT NULL, total INTEGER NOT NULL, envio_nombre TEXT NOT NULL, envio_telefono TEXT NOT NULL,
    envio_ciudad TEXT NOT NULL, envio_direccion TEXT NOT NULL, envio_notas TEXT NOT NULL DEFAULT '');
  INSERT INTO pedidos VALUES ('MT-V1', 'u1', '2026-11-02', 'pagado', 100, 0, 0, 100, 'Ana', '3001234567', 'Pereira', 'Calle 1', '');
  CREATE TABLE plantas (usuario_id TEXT NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE, id TEXT NOT NULL,
    orden INTEGER NOT NULL DEFAULT 0, nombre TEXT NOT NULL, especie TEXT NOT NULL, especie_personal TEXT, riego_cada INTEGER,
    ubicacion TEXT NOT NULL, codigo TEXT NOT NULL DEFAULT '', escenario TEXT, protegida INTEGER NOT NULL DEFAULT 0,
    pospuesto_riego TEXT, pospuesto_abono TEXT, creada TEXT NOT NULL, actualizada TEXT, PRIMARY KEY (usuario_id, id));
  INSERT INTO plantas (usuario_id, id, nombre, especie, ubicacion, codigo, creada) VALUES ('u1', 'p1', 'Lulú', 'potus', 'Sala', 'MT-0042', '2026-11-01');
`);
v1.close();

const { db, uno } = await import('../lib/db.js');

test('agrega las columnas nuevas sin perder los pedidos', () => {
  db();
  const columnas = db().prepare('PRAGMA table_info(pedidos)').all().map((c) => c.name);
  for (const c of ['comprador_tipo_doc', 'comprador_documento', 'comprador_correo']) assert.ok(columnas.includes(c), `falta ${c}`);
  assert.equal(uno("SELECT total FROM pedidos WHERE id = 'MT-V1'").total, 100);
  assert.equal(uno("SELECT valor FROM meta WHERE clave = 'version_esquema'").valor, '3');
  assert.throws(() => db().prepare("UPDATE pedidos SET comprador_tipo_doc = 'XX' WHERE id = 'MT-V1'").run(), /CHECK/);
});

test('las plantas que ya existían conservan su código y se crean las tablas de las materas', () => {
  assert.equal(uno("SELECT codigo FROM plantas WHERE id = 'p1'").codigo, 'MT-0042');
  for (const t of ['dispositivos', 'lecturas', 'ordenes_riego']) {
    assert.ok(uno("SELECT name FROM sqlite_master WHERE type = 'table' AND name = ?", t), `falta la tabla ${t}`);
  }
  assert.throws(() => db().prepare("INSERT INTO dispositivos (codigo, clave, creado) VALUES ('X-1', 'c', 'hoy')").run(), /CHECK/);
});
