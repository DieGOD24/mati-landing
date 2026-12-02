// "Mis plantas": crear, editar y eliminar las plantas de una cuenta, y sus cuidados.
// Solo se usa en el servidor. Tablas plantas y cuidados (lib/esquema.js).
import { randomBytes } from 'node:crypto';
import { MAX_PLANTAS, esProtegida, limpiarPlanta, validarPlanta } from './plantas.js';
import { MAX_CUIDADOS, TIPOS, armarCuidado, diaDe, sumarDias, validarCuidado } from './cuidados.js';
import { ejecutar, insertarCuidado, insertarPlanta, transaccion, uno } from './db.js';
import { reiniciarAvisos, revisarConexion } from './dispositivos.js';
import { filaAPlanta, plantasDe } from './usuarios.js';

const nuevoId = () => randomBytes(6).toString('hex');

const existeUsuario = (usuarioId) => Boolean(uno('SELECT 1 AS si FROM usuarios WHERE id = ?', usuarioId));

const plantaDe = (usuarioId, plantaId) => {
  const f = uno('SELECT * FROM plantas WHERE usuario_id = ? AND id = ?', usuarioId, plantaId);
  return f ? filaAPlanta(f) : null;
};

// Devuelve { planta } o { errores } o { error }.
export async function crearPlanta(usuarioId, valores) {
  return transaccion(() => {
    if (!existeUsuario(usuarioId)) return { error: 'Tu sesión terminó. Vuelve a entrar.' };
    const actuales = plantasDe(usuarioId);
    if (actuales.length >= MAX_PLANTAS) {
      return { error: `Puedes tener hasta ${MAX_PLANTAS} plantas por cuenta.` };
    }
    const errores = validarPlanta(valores, actuales);
    if (Object.keys(errores).length) return { errores };

    const planta = { id: nuevoId(), ...limpiarPlanta(valores), creada: new Date().toISOString(), cuidados: [] };
    if (planta.codigo) {
      const error = revisarConexion(planta.codigo, usuarioId);
      if (error) return { errores: { codigo: error } };
      reiniciarAvisos(planta.codigo);
    }
    // Opcional al crearla: cuándo se regó por última vez, para calcular el próximo riego.
    let riego = null;
    if (valores.ultimoRiego) {
      const datos = { tipo: 'riego', fecha: valores.ultimoRiego, nota: '' };
      if (Object.keys(validarCuidado(datos)).length) return { errores: { ultimoRiego: 'Elige una fecha de los últimos 90 días.' } };
      riego = armarCuidado(datos, nuevoId());
    }
    const orden = (uno('SELECT MAX(orden) AS n FROM plantas WHERE usuario_id = ?', usuarioId)?.n ?? 0) + 1;
    insertarPlanta(usuarioId, planta, orden);
    if (riego) {
      insertarCuidado(usuarioId, planta.id, riego);
      planta.cuidados.push(riego);
    }
    return { planta };
  });
}

export async function actualizarPlanta(usuarioId, id, valores) {
  return transaccion(() => {
    const planta = plantaDe(usuarioId, id);
    if (!planta) return { error: 'No encontramos esa planta.' };
    if (esProtegida(planta)) return { error: 'Esta planta es de la demostración y no se puede editar.' };

    const otras = plantasDe(usuarioId).filter((m) => m.id !== id);
    const errores = validarPlanta(valores, otras);
    if (Object.keys(errores).length) return { errores };

    const p = limpiarPlanta(valores);
    if (p.codigo) {
      const error = revisarConexion(p.codigo, usuarioId, id);
      if (error) return { errores: { codigo: error } };
      if (planta.codigo !== p.codigo) reiniciarAvisos(p.codigo);
    }
    const otra = p.especie === 'otra';
    ejecutar(
      `UPDATE plantas SET nombre = ?, especie = ?, especie_personal = ?, riego_cada = ?, ubicacion = ?, codigo = ?,
         actualizada = ?
       WHERE usuario_id = ? AND id = ?`,
      p.nombre,
      p.especie,
      otra ? p.especiePersonal : null,
      otra ? p.riegoCada : null,
      p.ubicacion,
      p.codigo,
      new Date().toISOString(),
      usuarioId,
      id
    );
    return { planta: plantaDe(usuarioId, id) };
  });
}

// Sus cuidados y el estado de su matera se borran en cascada (llaves foráneas).
export async function eliminarPlanta(usuarioId, id) {
  return transaccion(() => {
    const planta = plantaDe(usuarioId, id);
    if (!planta) return { error: 'No encontramos esa planta.' };
    if (esProtegida(planta)) return { error: 'Esta planta es de la demostración y no se puede eliminar.' };
    ejecutar('DELETE FROM plantas WHERE usuario_id = ? AND id = ?', usuarioId, id);
    return { ok: true };
  });
}

// CUIDADOS (cuentas sin matera conectada)

// Anota un cuidado. Devuelve { cuidado } o { errores } o { error }.
export async function registrarCuidado(usuarioId, plantaId, valores) {
  return transaccion(() => {
    const planta = plantaDe(usuarioId, plantaId);
    if (!planta) return { error: 'No encontramos esa planta.' };
    const errores = validarCuidado(valores);
    if (Object.keys(errores).length) return { errores };

    const cuidado = armarCuidado(valores, nuevoId());
    insertarCuidado(usuarioId, plantaId, cuidado);
    // Cada planta guarda solo sus últimos cuidados.
    ejecutar(
      `DELETE FROM cuidados WHERE usuario_id = ? AND planta_id = ? AND id NOT IN (
         SELECT id FROM cuidados WHERE usuario_id = ? AND planta_id = ? ORDER BY fecha DESC, anotado DESC LIMIT ?)`,
      usuarioId,
      plantaId,
      usuarioId,
      plantaId,
      MAX_CUIDADOS
    );
    // Hacer el cuidado quita el "posponer" de ese recordatorio.
    if (cuidado.tipo === 'riego' || cuidado.tipo === 'abono') {
      ejecutar(`UPDATE plantas SET pospuesto_${cuidado.tipo} = NULL WHERE usuario_id = ? AND id = ?`, usuarioId, plantaId);
    }
    // Al cambiarla de sitio, la planta queda con su nueva ubicación.
    if (cuidado.tipo === 'sitio') {
      ejecutar('UPDATE plantas SET ubicacion = ? WHERE usuario_id = ? AND id = ?', cuidado.sitio, usuarioId, plantaId);
    }
    return { cuidado };
  });
}

export async function borrarCuidado(usuarioId, plantaId, cuidadoId) {
  const r = ejecutar('DELETE FROM cuidados WHERE id = ? AND usuario_id = ? AND planta_id = ?', cuidadoId, usuarioId, plantaId);
  return r.changes ? { ok: true } : { error: 'No encontramos ese cuidado.' };
}

// Pospone un recordatorio (riego o abono) hasta mañana.
export async function posponerRecordatorio(usuarioId, plantaId, tipo) {
  if (!['riego', 'abono'].includes(tipo) || !TIPOS[tipo]) return { error: 'Ese recordatorio no existe.' };
  const r = ejecutar(
    `UPDATE plantas SET pospuesto_${tipo} = ? WHERE usuario_id = ? AND id = ?`,
    sumarDias(diaDe(new Date()), 1),
    usuarioId,
    plantaId
  );
  return r.changes ? { ok: true } : { error: 'No encontramos esa planta.' };
}
