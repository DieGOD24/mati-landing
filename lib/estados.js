// Estado de cada matera y su bitácora de actividad, guardados en el servidor.
// Solo se usa en el servidor. Tabla estados_matera (lib/esquema.js).
//
// Cuentas reales: un estado por planta, el mismo desde cualquier dispositivo.
// Cuentas demo: un estado por planta y por sesión, para que dos personas que
// prueban la misma cuenta demo a la vez no se cambien la planta entre sí.
// Al vencer o cerrarse la sesión demo, su estado se borra en cascada.
import { agregarAviso } from './avisos.js';
import { huella } from './claves.js';
import { ejecutar, todos, transaccion, uno } from './db.js';
import { agregarActividad, describirCambios, textoEvento, validarSim } from './estadoPlanta.js';
import { filaAPlanta } from './usuarios.js';

const MAX_AVISOS_POR_GUARDADO = 3; // con el reloj acelerado pueden salir varias alertas juntas

export function claveEstado(usuario, token, plantaId) {
  return usuario.demo ? `s:${huella(token)}:${plantaId}` : `u:${usuario.id}:${plantaId}`;
}

const filaAEstado = (f) => (f ? { sim: JSON.parse(f.sim), actividad: JSON.parse(f.actividad), guardado: f.guardado } : null);

// { sim, actividad, guardado } o null si la planta todavía no tiene estado.
export async function leerEstado(clave) {
  return filaAEstado(uno('SELECT sim, actividad, guardado FROM estados_matera WHERE clave = ?', clave));
}

export async function leerEstados(claves) {
  if (!claves.length) return {};
  const filas = todos(
    `SELECT clave, sim, actividad, guardado FROM estados_matera WHERE clave IN (${claves.map(() => '?').join(', ')})`,
    ...claves
  );
  const porClave = new Map(filas.map((f) => [f.clave, filaAEstado(f)]));
  return Object.fromEntries(claves.map((c) => [c, porClave.get(c) || null]));
}

// Guarda el estado que mandó el navegador y anota en la bitácora lo que pasó.
// Devuelve { actividad, guardado } o { error }.
export async function guardarEstado(usuario, token, plantaId, texto, eventos = []) {
  return transaccion(() => {
    const fila = uno('SELECT * FROM plantas WHERE usuario_id = ? AND id = ?', usuario.id, plantaId);
    if (!fila) return { error: 'No encontramos esa planta.' };

    const sim = validarSim(texto, filaAPlanta(fila));
    if (!sim) return { error: 'El estado de la matera no es válido.' };

    const clave = claveEstado(usuario, token, plantaId);
    const anterior = filaAEstado(uno('SELECT sim, actividad, guardado FROM estados_matera WHERE clave = ?', clave));
    const reinicio = eventos.some((e) => e?.tipo === 'reinicio');

    const textos = [
      ...(Array.isArray(eventos) ? eventos.slice(0, 10) : []).map((e) => textoEvento(e, sim)).filter(Boolean),
      ...(reinicio ? [] : describirCambios(anterior?.sim, sim))
    ];
    const guardado = new Date().toISOString();
    const actividad = agregarActividad(anterior?.actividad, textos, guardado);
    ejecutar(
      `INSERT INTO estados_matera (clave, usuario_id, planta_id, sesion_token, sim, actividad, guardado)
       VALUES (?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(clave) DO UPDATE SET sim = excluded.sim, actividad = excluded.actividad, guardado = excluded.guardado`,
      clave,
      usuario.id,
      plantaId,
      usuario.demo ? token : null,
      JSON.stringify(sim),
      JSON.stringify(actividad),
      guardado
    );
    // Cuentas reales: cada alerta nueva de los datos simulados llega también a "Avisos",
    // como llegarían las de la matera física. Las cuentas demo no guardan avisos.
    if (!usuario.demo && anterior && !reinicio) {
      const vistas = new Set(anterior.sim.alertas.map((a) => a.id));
      for (const a of sim.alertas.filter((x) => x.activa && !vistas.has(x.id)).slice(0, MAX_AVISOS_POR_GUARDADO)) {
        agregarAviso(usuario.id, {
          titulo: a.titulo,
          texto: `${a.detalle || ''} (Datos simulados.)`.trim(),
          enlace: `/plantas/${plantaId}`
        });
      }
    }
    return { actividad, guardado };
  });
}
