// Base de datos de la app (SQLite, con el módulo node:sqlite que trae Node).
// Solo se usa en el servidor.
//
// El archivo es DATA_DIR/mati.db (en Coolify, /app/data/mati.db, en el volumen
// persistente). La primera vez que arranca crea las tablas (lib/esquema.js) y,
// si existe el antiguo data/usuarios.json, copia sus datos. El JSON no se toca:
// queda como respaldo.
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { cifrar, huella } from './claves.js';
import { CUENTAS_DEMO, DEMO } from './contenido.js';
import { COLUMNAS_NUEVAS, ESQUEMA, VERSION_ESQUEMA } from './esquema.js';
import { MATERA_DEMO } from './matera.js';

let conexion = null;

export const carpetaDatos = () => process.env.DATA_DIR || path.join(process.cwd(), 'data');

// La conexión se abre la primera vez que se necesita (no al compilar).
export function db() {
  if (conexion) return conexion;
  const carpeta = carpetaDatos();
  mkdirSync(carpeta, { recursive: true });
  const base = new DatabaseSync(path.join(carpeta, 'mati.db'));
  base.exec('PRAGMA journal_mode = WAL');
  base.exec('PRAGMA foreign_keys = ON');
  base.exec('PRAGMA busy_timeout = 5000');
  base.exec(ESQUEMA);
  actualizarColumnas(base);
  conexion = base;
  transaccion(() => {
    poner('version_esquema', String(VERSION_ESQUEMA));
    if (!leerMeta('importado_json')) importarJSON(path.join(carpeta, 'usuarios.json'));
    asegurarDemo();
  });
  return conexion;
}

// Agrega las columnas que trae una versión nueva del esquema a una base ya creada.
function actualizarColumnas(base) {
  for (const [tabla, columnas] of Object.entries(COLUMNAS_NUEVAS)) {
    const existentes = new Set(base.prepare(`PRAGMA table_info(${tabla})`).all().map((c) => c.name));
    for (const [columna, tipo] of Object.entries(columnas)) {
      if (!existentes.has(columna)) base.exec(`ALTER TABLE ${tabla} ADD COLUMN ${columna} ${tipo}`);
    }
  }
}

// Ejecuta fn dentro de una transacción: o se guarda todo, o no se guarda nada.
// fn es síncrona (node:sqlite lo es), así que nadie más escribe en medio.
let profundidad = 0;
export function transaccion(fn) {
  const base = db();
  if (profundidad > 0) return fn(); // ya estamos dentro de una transacción
  base.exec('BEGIN IMMEDIATE');
  profundidad++;
  try {
    const resultado = fn();
    base.exec('COMMIT');
    return resultado;
  } catch (e) {
    base.exec('ROLLBACK');
    throw e;
  } finally {
    profundidad--;
  }
}

// Atajos para consultas.
export const uno = (sql, ...params) => db().prepare(sql).get(...params) || null;
export const todos = (sql, ...params) => db().prepare(sql).all(...params);
export const ejecutar = (sql, ...params) => db().prepare(sql).run(...params);

const leerMeta = (clave) => uno('SELECT valor FROM meta WHERE clave = ?', clave)?.valor || null;
const poner = (clave, valor) =>
  ejecutar('INSERT INTO meta (clave, valor) VALUES (?, ?) ON CONFLICT(clave) DO UPDATE SET valor = excluded.valor', clave, valor);

// Inserta una planta con los nombres de campo que usa la app.
export function insertarPlanta(usuarioId, p, orden) {
  ejecutar(
    `INSERT INTO plantas (usuario_id, id, orden, nombre, especie, especie_personal, riego_cada, ubicacion, codigo,
       escenario, protegida, pospuesto_riego, pospuesto_abono, creada, actualizada)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    usuarioId,
    p.id,
    orden,
    p.nombre,
    p.especie,
    p.especiePersonal ?? null,
    p.riegoCada ?? null,
    p.ubicacion,
    p.codigo || '',
    p.escenario ?? null,
    p.protegida ? 1 : 0,
    p.pospuestos?.riego ?? null,
    p.pospuestos?.abono ?? null,
    p.creada || new Date().toISOString(),
    p.actualizada ?? null
  );
}

export function insertarCuidado(usuarioId, plantaId, c) {
  ejecutar(
    'INSERT INTO cuidados (id, usuario_id, planta_id, tipo, fecha, nota, sitio, anotado) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
    c.id,
    usuarioId,
    plantaId,
    c.tipo,
    c.fecha,
    c.nota || '',
    c.sitio ?? null,
    c.anotado || c.fecha
  );
}

// CUENTAS DEMO: existen siempre, con su planta de la presentación protegida y de primera.
const hashes = new Map();
function asegurarDemo() {
  const cuentas = [
    { ...DEMO, id: 'demo', tipo: 'visitante', rol: 'Visitante general', matera: MATERA_DEMO },
    ...CUENTAS_DEMO.map((c) => ({ ...c, id: `demo-${c.tipo}` }))
  ];
  for (const c of cuentas) {
    let u = uno('SELECT id FROM usuarios WHERE correo = ?', c.correo);
    if (!u) {
      if (!hashes.has(c.contrasena)) hashes.set(c.contrasena, cifrar(c.contrasena));
      ejecutar(
        'INSERT INTO usuarios (id, nombre, correo, contrasena, creado, demo, tipo, rol) VALUES (?, ?, ?, ?, ?, 1, ?, ?)',
        c.id,
        c.nombre,
        c.correo,
        hashes.get(c.contrasena),
        new Date().toISOString(),
        c.tipo,
        c.rol
      );
      u = { id: c.id };
    } else {
      ejecutar('UPDATE usuarios SET demo = 1, tipo = ?, rol = ? WHERE id = ?', c.tipo, c.rol, u.id);
    }
    if (!c.matera) continue;
    const existe = uno('SELECT id FROM plantas WHERE usuario_id = ? AND id = ?', u.id, c.matera.id);
    if (existe) ejecutar('UPDATE plantas SET protegida = 1, orden = -1 WHERE usuario_id = ? AND id = ?', u.id, c.matera.id);
    else insertarPlanta(u.id, { ...c.matera, protegida: true }, -1);
  }
}

// IMPORTACIÓN del antiguo data/usuarios.json (una sola vez).
// Si un registro viene dañado se salta y se avisa en el log, sin detener la app.
function importarJSON(archivo) {
  if (!existsSync(archivo)) {
    poner('importado_json', 'no había archivo');
    return;
  }
  const datos = JSON.parse(readFileSync(archivo, 'utf8'));
  const cuenta = { usuarios: 0, plantas: 0, cuidados: 0, pedidos: 0, avisos: 0, saltados: 0 };
  const intentar = (que, fn) => {
    ejecutar('SAVEPOINT registro');
    try {
      fn();
      ejecutar('RELEASE registro');
      return true;
    } catch (e) {
      ejecutar('ROLLBACK TO registro');
      ejecutar('RELEASE registro');
      cuenta.saltados++;
      console.warn(`[db] No se pudo importar ${que}: ${e.message}`);
      return false;
    }
  };

  for (const u of datos.usuarios || []) {
    const ok = intentar(`el usuario ${u.id}`, () =>
      ejecutar(
        'INSERT INTO usuarios (id, nombre, correo, contrasena, creado, demo, tipo, rol) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
        u.id,
        u.nombre,
        u.correo,
        u.contrasena,
        u.creado || new Date().toISOString(),
        u.demo ? 1 : 0,
        u.tipo ?? null,
        u.rol ?? null
      )
    );
    if (!ok) continue;
    cuenta.usuarios++;
    (u.materas || []).forEach((p, i) => {
      if (!intentar(`la planta ${p.id}`, () => insertarPlanta(u.id, p, p.protegida ? -1 : i))) return;
      cuenta.plantas++;
      for (const c of p.cuidados || []) {
        if (intentar(`el cuidado ${c.id}`, () => insertarCuidado(u.id, p.id, c))) cuenta.cuidados++;
      }
    });
  }

  const ahora = Date.now();
  const sesiones = (datos.sesiones || []).filter((s) => s.expira > ahora);
  for (const s of sesiones) {
    intentar('una sesión', () =>
      ejecutar('INSERT INTO sesiones (token, usuario_id, expira) VALUES (?, ?, ?)', s.token, s.usuarioId, s.expira)
    );
  }

  // Estado de las materas: "u:usuario:planta" (cuentas reales) o "s:huella:planta" (demo por sesión).
  const porHuella = new Map(sesiones.map((s) => [huella(s.token), s]));
  for (const [clave, e] of Object.entries(datos.estados || {})) {
    const [tipo, quien, ...resto] = clave.split(':');
    const plantaId = resto.join(':');
    const sesion = tipo === 's' ? porHuella.get(quien) : null;
    const usuarioId = tipo === 'u' ? quien : sesion?.usuarioId;
    if (!usuarioId || !e?.sim) continue; // sesiones demo vencidas: no se usan más
    intentar(`el estado ${clave}`, () =>
      ejecutar(
        `INSERT INTO estados_matera (clave, usuario_id, planta_id, sesion_token, sim, actividad, guardado)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        clave,
        usuarioId,
        plantaId,
        sesion?.token ?? null,
        JSON.stringify(e.sim),
        JSON.stringify(e.actividad || []),
        e.guardado || new Date().toISOString()
      )
    );
  }

  for (const p of datos.pedidos || []) {
    const ok = intentar(`el pedido ${p.id}`, () => {
      insertarPedido(p);
      // Antes del panel de operación solo el cliente podía cancelar.
      for (const ev of p.historial || []) {
        insertarEvento(p.id, { por: ev.estado === 'cancelado' ? 'cliente' : 'sistema', ...ev });
      }
    });
    if (ok) cuenta.pedidos++;
  }

  for (const a of datos.avisos || []) {
    if (intentar(`el aviso ${a.id}`, () => insertarAviso(a))) cuenta.avisos++;
  }

  poner('importado_json', new Date().toISOString());
  console.log(`[db] Datos importados de usuarios.json: ${JSON.stringify(cuenta)}`);
}

// Inserta el pedido con sus líneas, su pago y su reembolso (si lo tiene).
export function insertarPedido(p) {
  ejecutar(
    `INSERT INTO pedidos (id, usuario_id, creado, estado, subtotal, ahorro, costo_envio, total,
       envio_nombre, envio_telefono, envio_ciudad, envio_direccion, envio_notas,
       comprador_tipo_doc, comprador_documento, comprador_correo)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    p.id,
    p.usuarioId,
    p.creado,
    p.estado,
    p.subtotal,
    p.ahorro || 0,
    p.envio,
    p.total,
    p.datosEnvio.nombre,
    p.datosEnvio.telefono,
    p.datosEnvio.ciudad,
    p.datosEnvio.direccion,
    p.datosEnvio.notas || '',
    p.comprador?.tipoDocumento ?? null,
    p.comprador?.documento ?? null,
    p.comprador?.correo ?? null
  );
  for (const l of p.lineas) {
    ejecutar(
      `INSERT INTO lineas_pedido (pedido_id, producto_id, nombre, cantidad, precio_unitario, precio_lista, subtotal)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      p.id,
      l.id,
      l.nombre,
      l.cantidad,
      l.precioUnitario,
      l.precioLista,
      l.subtotal
    );
  }
  const g = p.pago;
  ejecutar(
    `INSERT INTO pagos (referencia, pedido_id, metodo, aprobado, motivo, marca, ultimos4, banco, celular, monto, fecha)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    g.referencia,
    p.id,
    g.metodo,
    g.aprobado ? 1 : 0,
    g.motivo ?? null,
    g.marca ?? null,
    g.ultimos4 ?? null,
    g.banco ?? null,
    g.celular ?? null,
    p.total,
    g.fecha || p.creado
  );
  if (p.reembolso) insertarReembolso(p.id, p.reembolso);
}

export function insertarReembolso(pedidoId, r) {
  ejecutar(
    'INSERT INTO reembolsos (referencia, pedido_id, monto, fecha) VALUES (?, ?, ?, ?)',
    r.referencia,
    pedidoId,
    r.monto,
    r.fecha
  );
}

export function insertarEvento(pedidoId, e) {
  ejecutar(
    `INSERT INTO eventos_pedido (pedido_id, estado, fecha, por, responsable, transportadora, guia, nota)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    pedidoId,
    e.estado,
    e.fecha,
    e.por || 'sistema',
    e.responsable ?? null,
    e.transportadora ?? null,
    e.guia ?? null,
    e.nota ?? null
  );
}

export function insertarAviso(a) {
  ejecutar(
    'INSERT INTO avisos (id, usuario_id, fecha, titulo, texto, enlace, leido) VALUES (?, ?, ?, ?, ?, ?, ?)',
    a.id,
    a.usuarioId,
    a.fecha,
    a.titulo,
    a.texto,
    a.enlace,
    a.leido ? 1 : 0
  );
}
