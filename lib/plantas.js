// Reglas de "Mis plantas": qué datos lleva una planta y cómo se validan.
// No toca archivos ni el navegador, así sirve en el servidor, en los
// formularios y en las pruebas (test/plantas.test.mjs).
import { PERFILES } from './matera.js';

export const MAX_PLANTAS = 12;

// Las especies que la app sabe cuidar (sus rangos están en lib/matera.js).
// "Otra especie" va de última: ahí el usuario escribe cuál es.
export const ESPECIES = Object.entries(PERFILES).map(([id, p]) => ({
  id,
  nombre: p.especie,
  cientifico: p.cientifico
}));

export const MAX_RIEGO_CADA = 60; // días, para "Otra especie"

// Nombre de la especie de una planta ("Potus", o lo que escribió el usuario).
export const nombreEspecie = (planta) =>
  planta.especie === 'otra' ? planta.especiePersonal || 'Otra especie' : PERFILES[planta.especie]?.especie || planta.especie;

// El código viene impreso debajo de la matera: MT- y cuatro dígitos.
// Acepta que lo escriban en minúscula, sin guion o con espacios.
export function normalizarCodigo(valor) {
  const s = String(valor || '').toUpperCase().replace(/\s+/g, '');
  const m = /^MT-?(\d{4})$/.exec(s);
  return m ? `MT-${m[1]}` : s;
}

export function limpiarPlanta(v) {
  const p = {
    nombre: String(v.nombre || '').trim().replace(/\s+/g, ' '),
    especie: String(v.especie || ''),
    ubicacion: String(v.ubicacion || '').trim().replace(/\s+/g, ' '),
    codigo: normalizarCodigo(v.codigo)
  };
  // Solo "Otra especie" guarda el nombre que escribió el usuario y cada cuánto la riega.
  if (p.especie === 'otra') {
    p.especiePersonal = String(v.especiePersonal || '').trim().replace(/\s+/g, ' ');
    p.riegoCada = Number(v.riegoCada);
  }
  return p;
}

// otras: las demás plantas de la cuenta, para no repetir nombre ni matera.
export function validarPlanta(v, otras = []) {
  const p = limpiarPlanta(v);
  const errores = {};
  if (p.nombre.length < 2 || p.nombre.length > 30) errores.nombre = 'El nombre debe tener entre 2 y 30 letras.';
  else if (otras.some((o) => o.nombre.toLowerCase() === p.nombre.toLowerCase())) {
    errores.nombre = 'Ya tienes una planta con ese nombre.';
  }
  if (!PERFILES[p.especie]) errores.especie = 'Elige la especie de tu planta.';
  if (p.especie === 'otra') {
    if (p.especiePersonal.length < 2 || p.especiePersonal.length > 40) errores.especiePersonal = 'Escribe qué planta es.';
    if (!Number.isInteger(p.riegoCada) || p.riegoCada < 1 || p.riegoCada > MAX_RIEGO_CADA) {
      errores.riegoCada = `Escribe cada cuántos días la riegas (de 1 a ${MAX_RIEGO_CADA}).`;
    }
  }
  if (p.ubicacion.length < 2 || p.ubicacion.length > 40) errores.ubicacion = 'Escribe dónde está (por ejemplo, Sala).';
  // Toda planta vive en una matera Mati. El código es opcional mientras llega la
  // matera: sin él, la app muestra la matera con datos simulados.
  if (p.codigo && !/^MT-\d{4}$/.test(p.codigo)) errores.codigo = 'El código está debajo de la matera: MT- y 4 números.';
  else if (p.codigo && otras.some((o) => o.codigo === p.codigo)) {
    errores.codigo = 'Esa matera ya está conectada a otra de tus plantas.';
  }
  return errores;
}

// Las plantas de las cuentas demo que se usan en la presentación no se
// pueden editar ni borrar, para que la demo siempre funcione igual.
export const esProtegida = (planta) => planta?.protegida === true;
