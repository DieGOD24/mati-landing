// Cuentas y sesiones de la app. Solo se usa en el servidor.
//
// Se guardan en la base de datos SQLite (lib/db.js, tablas usuarios y sesiones).
// Las contraseñas van cifradas con scrypt (lib/claves.js).
import { randomBytes } from 'node:crypto';
import { coincide, cifrar } from './claves.js';
import { ejecutar, todos, transaccion, uno } from './db.js';

const DURACION_SESION = 1000 * 60 * 60 * 24 * 30; // 30 días

function nuevaSesion(usuarioId) {
  const ahora = Date.now();
  // Las sesiones vencidas se borran; en cascada, también el estado de sus materas demo.
  ejecutar('DELETE FROM sesiones WHERE expira <= ?', ahora);
  const token = randomBytes(32).toString('hex');
  ejecutar('INSERT INTO sesiones (token, usuario_id, expira) VALUES (?, ?, ?)', token, usuarioId, ahora + DURACION_SESION);
  return token;
}

export const normalizarCorreo = (correo) => correo.trim().toLowerCase();

// Devuelve { token } o { error }.
export async function crearUsuario({ nombre, correo, contrasena }) {
  const email = normalizarCorreo(correo);
  const hash = cifrar(contrasena); // fuera de la transacción: tarda unos milisegundos
  return transaccion(() => {
    if (uno('SELECT id FROM usuarios WHERE correo = ?', email)) {
      return { error: 'Ya existe una cuenta con ese correo. Inicia sesión.' };
    }
    const id = randomBytes(8).toString('hex');
    ejecutar(
      'INSERT INTO usuarios (id, nombre, correo, contrasena, creado) VALUES (?, ?, ?, ?, ?)',
      id,
      nombre.trim(),
      email,
      hash,
      new Date().toISOString()
    );
    return { token: nuevaSesion(id) };
  });
}

// Devuelve { token } o { error }.
export async function iniciarSesion({ correo, contrasena }) {
  const usuario = uno('SELECT id, contrasena FROM usuarios WHERE correo = ?', normalizarCorreo(correo));
  if (!usuario || !coincide(contrasena, usuario.contrasena)) {
    return { error: 'El correo o la contraseña no coinciden.' };
  }
  return { token: transaccion(() => nuevaSesion(usuario.id)) };
}

export async function cerrarSesion(token) {
  ejecutar('DELETE FROM sesiones WHERE token = ?', token);
}

// Planta con los nombres de campo que usa la app (lib/plantas.js, lib/cuidados.js).
export function filaAPlanta(f, cuidados = []) {
  const p = {
    id: f.id,
    nombre: f.nombre,
    especie: f.especie,
    ubicacion: f.ubicacion,
    codigo: f.codigo,
    creada: f.creada,
    cuidados
  };
  if (f.especie_personal != null) p.especiePersonal = f.especie_personal;
  if (f.riego_cada != null) p.riegoCada = f.riego_cada;
  if (f.escenario != null) p.escenario = f.escenario;
  if (f.protegida) p.protegida = true;
  if (f.actualizada) p.actualizada = f.actualizada;
  if (f.pospuesto_riego || f.pospuesto_abono) {
    p.pospuestos = {};
    if (f.pospuesto_riego) p.pospuestos.riego = f.pospuesto_riego;
    if (f.pospuesto_abono) p.pospuestos.abono = f.pospuesto_abono;
  }
  return p;
}

export function filaACuidado(c) {
  const cuidado = { id: c.id, tipo: c.tipo, fecha: c.fecha, nota: c.nota, anotado: c.anotado };
  if (c.sitio != null) cuidado.sitio = c.sitio;
  return cuidado;
}

// Las plantas de un usuario, en orden, cada una con sus cuidados (el más reciente primero).
export function plantasDe(usuarioId) {
  const filas = todos('SELECT * FROM plantas WHERE usuario_id = ? ORDER BY orden, creada, rowid', usuarioId);
  const cuidados = todos('SELECT * FROM cuidados WHERE usuario_id = ? ORDER BY fecha DESC, anotado DESC', usuarioId);
  return filas.map((f) =>
    filaAPlanta(
      f,
      cuidados.filter((c) => c.planta_id === f.id).map(filaACuidado)
    )
  );
}

// Usuario dueño de la sesión, sin la contraseña y con sus plantas, o null.
export async function usuarioDeSesion(token) {
  if (!token) return null;
  const u = uno(
    `SELECT u.id, u.nombre, u.correo, u.creado, u.demo, u.tipo, u.rol
       FROM sesiones s JOIN usuarios u ON u.id = s.usuario_id
      WHERE s.token = ? AND s.expira > ?`,
    token,
    Date.now()
  );
  if (!u) return null;
  const usuario = { id: u.id, nombre: u.nombre, correo: u.correo, creado: u.creado, materas: plantasDe(u.id) };
  if (u.demo) usuario.demo = true;
  if (u.tipo) usuario.tipo = u.tipo;
  if (u.rol) usuario.rol = u.rol;
  return usuario;
}

export { DURACION_SESION };
