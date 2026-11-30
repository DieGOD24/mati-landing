// Estado de cada matera y su bitácora de actividad, guardados en el servidor.
// Solo se usa en el servidor. Van en data/usuarios.json, en "estados".
//
// Cuentas reales: un estado por planta, el mismo desde cualquier dispositivo.
// Cuentas demo: un estado por planta y por sesión, para que dos personas que
// prueban la misma cuenta demo a la vez no se cambien la planta entre sí.
import { createHash } from 'node:crypto';
import { agregarActividad, describirCambios, textoEvento, validarSim } from './estadoPlanta.js';
import { leerDatos, modificarDatos } from './usuarios.js';

const huella = (token) => createHash('sha256').update(String(token)).digest('hex').slice(0, 24);

export function claveEstado(usuario, token, plantaId) {
  return usuario.demo ? `s:${huella(token)}:${plantaId}` : `u:${usuario.id}:${plantaId}`;
}

// { sim, actividad, guardado } o null si la planta todavía no tiene estado.
export async function leerEstado(clave) {
  const datos = await leerDatos();
  return datos.estados?.[clave] || null;
}

export async function leerEstados(claves) {
  const datos = await leerDatos();
  return Object.fromEntries(claves.map((c) => [c, datos.estados?.[c] || null]));
}

// Guarda el estado que mandó el navegador y anota en la bitácora lo que pasó.
// Devuelve { actividad, guardado } o { error }.
export function guardarEstado(usuario, token, plantaId, texto, eventos = []) {
  return modificarDatos((datos) => {
    const u = datos.usuarios.find((x) => x.id === usuario.id);
    const planta = u?.materas?.find((m) => m.id === plantaId);
    if (!planta) return { error: 'No encontramos esa planta.' };

    const sim = validarSim(texto, planta);
    if (!sim) return { error: 'El estado de la matera no es válido.' };

    datos.estados ||= {};
    const clave = claveEstado(u, token, plantaId);
    const anterior = datos.estados[clave];
    const reinicio = eventos.some((e) => e?.tipo === 'reinicio');

    const textos = [
      ...(Array.isArray(eventos) ? eventos.slice(0, 10) : []).map((e) => textoEvento(e, sim)).filter(Boolean),
      ...(reinicio ? [] : describirCambios(anterior?.sim, sim))
    ];
    const guardado = new Date().toISOString();
    const actividad = agregarActividad(anterior?.actividad, textos, guardado);
    datos.estados[clave] = { sim, actividad, guardado };

    limpiarSesionesVencidas(datos);
    return { actividad, guardado };
  });
}

// Al borrar una planta se borra también su estado.
export function borrarEstados(datos, usuarioId, plantaId) {
  if (!datos.estados) return;
  for (const clave of Object.keys(datos.estados)) {
    if (clave === `u:${usuarioId}:${plantaId}` || (clave.startsWith('s:') && clave.endsWith(`:${plantaId}`))) {
      delete datos.estados[clave];
    }
  }
}

// Los estados de las sesiones demo que ya expiraron no se vuelven a usar.
function limpiarSesionesVencidas(datos) {
  const vivas = new Set(datos.sesiones.filter((s) => s.expira > Date.now()).map((s) => huella(s.token)));
  for (const clave of Object.keys(datos.estados)) {
    if (clave.startsWith('s:') && !vivas.has(clave.split(':')[1])) delete datos.estados[clave];
  }
}
