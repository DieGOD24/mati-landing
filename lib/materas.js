// "Mis plantas": crear, editar y eliminar las plantas de una cuenta.
// Solo se usa en el servidor. Se guardan dentro de cada usuario, en
// data/usuarios.json, con la misma cola de escritura que las cuentas.
import { randomBytes } from 'node:crypto';
import { MAX_PLANTAS, esProtegida, limpiarPlanta, validarPlanta } from './plantas.js';
import { borrarEstados } from './estados.js';
import { modificarDatos } from './usuarios.js';

const nuevoId = () => randomBytes(6).toString('hex');

// Devuelve { planta } o { errores } o { error }.
export function crearPlanta(usuarioId, valores) {
  return modificarDatos((datos) => {
    const usuario = datos.usuarios.find((u) => u.id === usuarioId);
    if (!usuario) return { error: 'Tu sesión terminó. Vuelve a entrar.' };
    usuario.materas ||= [];
    if (usuario.materas.length >= MAX_PLANTAS) {
      return { error: `Puedes tener hasta ${MAX_PLANTAS} plantas por cuenta.` };
    }
    const errores = validarPlanta(valores, usuario.materas);
    if (Object.keys(errores).length) return { errores };

    const planta = { id: nuevoId(), ...limpiarPlanta(valores), creada: new Date().toISOString() };
    usuario.materas.push(planta);
    return { planta };
  });
}

export function actualizarPlanta(usuarioId, id, valores) {
  return modificarDatos((datos) => {
    const usuario = datos.usuarios.find((u) => u.id === usuarioId);
    const planta = usuario?.materas?.find((m) => m.id === id);
    if (!planta) return { error: 'No encontramos esa planta.' };
    if (esProtegida(planta)) return { error: 'Esta planta es de la demostración y no se puede editar.' };

    const otras = usuario.materas.filter((m) => m.id !== id);
    const errores = validarPlanta(valores, otras);
    if (Object.keys(errores).length) return { errores };

    Object.assign(planta, limpiarPlanta(valores), { actualizada: new Date().toISOString() });
    return { planta };
  });
}

export function eliminarPlanta(usuarioId, id) {
  return modificarDatos((datos) => {
    const usuario = datos.usuarios.find((u) => u.id === usuarioId);
    const planta = usuario?.materas?.find((m) => m.id === id);
    if (!planta) return { error: 'No encontramos esa planta.' };
    if (esProtegida(planta)) return { error: 'Esta planta es de la demostración y no se puede eliminar.' };
    usuario.materas = usuario.materas.filter((m) => m.id !== id);
    borrarEstados(datos, usuarioId, id);
    return { ok: true };
  });
}
