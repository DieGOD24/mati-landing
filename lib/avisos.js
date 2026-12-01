// Avisos dentro de la app (la campana de "Avisos"). Solo se usa en el servidor.
// Se guardan en data/usuarios.json, en la lista "avisos", junto a los pedidos.
import { randomBytes } from 'node:crypto';
import { esAdmin } from './roles.js';
import { leerDatos, modificarDatos } from './usuarios.js';

const MAX_POR_USUARIO = 50;

// Agrega un aviso dentro de una escritura que ya está en curso (modificarDatos).
export function agregarAviso(datos, usuarioId, { titulo, texto, enlace }) {
  datos.avisos ||= [];
  datos.avisos.push({
    id: randomBytes(6).toString('hex'),
    usuarioId,
    fecha: new Date().toISOString(),
    titulo,
    texto,
    enlace,
    leido: false
  });
  // Cada persona guarda solo sus últimos avisos.
  const suyos = datos.avisos.filter((a) => a.usuarioId === usuarioId);
  if (suyos.length > MAX_POR_USUARIO) {
    const sobran = new Set(suyos.slice(0, suyos.length - MAX_POR_USUARIO).map((a) => a.id));
    datos.avisos = datos.avisos.filter((a) => !sobran.has(a.id));
  }
}

// Le avisa a todo el equipo (las cuentas administradoras).
export function avisarEquipo(datos, aviso) {
  for (const u of datos.usuarios) if (esAdmin(u)) agregarAviso(datos, u.id, aviso);
}

export async function avisosDe(usuarioId) {
  const datos = await leerDatos();
  return (datos.avisos || []).filter((a) => a.usuarioId === usuarioId).sort((a, b) => b.fecha.localeCompare(a.fecha));
}

export async function avisosSinLeer(usuarioId) {
  const datos = await leerDatos();
  return (datos.avisos || []).filter((a) => a.usuarioId === usuarioId && !a.leido).length;
}

export function marcarLeidos(usuarioId) {
  return modificarDatos((datos) => {
    for (const a of datos.avisos || []) if (a.usuarioId === usuarioId) a.leido = true;
  });
}
