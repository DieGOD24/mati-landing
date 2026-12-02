// Avisos dentro de la app (la campana de "Avisos"). Solo se usa en el servidor.
// Tabla avisos (lib/esquema.js).
import { randomBytes } from 'node:crypto';
import { ejecutar, insertarAviso, todos, uno } from './db.js';
import { esAdmin } from './roles.js';

const MAX_POR_USUARIO = 50;

// Agrega un aviso. Se llama dentro de la transacción de la operación que lo causa,
// así el aviso se guarda solo si la operación se guarda.
export function agregarAviso(usuarioId, { titulo, texto, enlace }) {
  insertarAviso({
    id: randomBytes(6).toString('hex'),
    usuarioId,
    fecha: new Date().toISOString(),
    titulo,
    texto,
    enlace,
    leido: false
  });
  // Cada persona guarda solo sus últimos avisos.
  ejecutar(
    `DELETE FROM avisos WHERE usuario_id = ? AND id NOT IN (
       SELECT id FROM avisos WHERE usuario_id = ? ORDER BY fecha DESC, rowid DESC LIMIT ?)`,
    usuarioId,
    usuarioId,
    MAX_POR_USUARIO
  );
}

// Le avisa a todo el equipo (las cuentas administradoras).
export function avisarEquipo(aviso) {
  for (const u of todos('SELECT id, correo, demo FROM usuarios WHERE demo = 0')) {
    if (esAdmin(u)) agregarAviso(u.id, aviso);
  }
}

export async function avisosDe(usuarioId) {
  return todos(
    'SELECT id, fecha, titulo, texto, enlace, leido FROM avisos WHERE usuario_id = ? ORDER BY fecha DESC, rowid DESC',
    usuarioId
  ).map((a) => ({ ...a, leido: Boolean(a.leido) }));
}

export async function avisosSinLeer(usuarioId) {
  return uno('SELECT COUNT(*) AS n FROM avisos WHERE usuario_id = ? AND leido = 0', usuarioId)?.n || 0;
}

export async function marcarLeidos(usuarioId) {
  ejecutar('UPDATE avisos SET leido = 1 WHERE usuario_id = ? AND leido = 0', usuarioId);
}
