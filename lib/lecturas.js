// Matera física (ESP32): qué lecturas se aceptan y qué significan para la planta.
// No toca la base de datos, así se prueba en test/lecturas.test.mjs.
// La parte que guarda y consulta está en lib/dispositivos.js.
import { PERFILES, cara, formato } from './matera.js';

const { num } = formato;

export const CADA_SEGUNDOS = 30; // cada cuánto le pedimos a la matera que envíe una lectura
export const MINIMO_ENTRE_LECTURAS = 10; // s: si envía más seguido, se rechaza
export const SIN_CONEXION_DESPUES = 120; // s sin lecturas para mostrarla "sin conexión"
export const SEGUNDOS_RIEGO = 5; // duración de un riego pedido desde la app
export const ORDEN_VENCE_MINUTOS = 10; // una orden de riego que no se recogió en ese tiempo se descarta
export const DIAS_LECTURAS = 7; // se guardan las lecturas de la última semana

export const SENSORES = {
  humedad: { nombre: 'Humedad del suelo', unidad: '%', min: 0, max: 100 },
  ph: { nombre: 'pH del suelo', unidad: '', min: 0, max: 14 },
  luz: { nombre: 'Luz', unidad: 'lx', min: 0, max: 200000 }
};

export const perfilDe = (especie) => PERFILES[especie] || PERFILES.otra;

// Número dentro del rango del sensor, con un decimal. null si no vino; undefined si no sirve.
function medida(valor, { min, max }) {
  if (valor === undefined || valor === null || valor === '') return null;
  const n = Number(valor);
  if (!Number.isFinite(n) || n < min || n > max) return undefined;
  return Math.round(n * 10) / 10;
}

// Lo que envía la ESP32: { codigo, clave, humedad, ph, luz, bomba, firmware }.
// Devuelve { codigo, clave, lectura, bomba, firmware } o { error }.
export function validarLectura(cuerpo) {
  if (!cuerpo || typeof cuerpo !== 'object' || Array.isArray(cuerpo)) {
    return { error: 'Envía un JSON con codigo, clave y las lecturas de los sensores.' };
  }
  const codigo = String(cuerpo.codigo || '').trim().toUpperCase();
  const clave = String(cuerpo.clave || '');
  if (!/^MT-\d{4}$/.test(codigo) || !clave) return { error: 'Faltan el código de la matera (MT-0000) o su clave.' };

  const lectura = {};
  for (const [id, sensor] of Object.entries(SENSORES)) {
    const v = medida(cuerpo[id], sensor);
    if (v === undefined) return { error: `${id} debe ser un número entre ${sensor.min} y ${sensor.max}.` };
    lectura[id] = v;
  }
  if (Object.values(lectura).every((v) => v === null)) return { error: 'La lectura no trae datos de ningún sensor.' };

  return {
    codigo,
    clave,
    lectura,
    bomba: cuerpo.bomba === true,
    firmware: cuerpo.firmware ? String(cuerpo.firmware).slice(0, 20) : null
  };
}

// Hora del día en Colombia (0 a 24), para saber si la falta de luz importa.
export function horaColombia(fecha) {
  const d = new Date(fecha);
  return (((d.getUTCHours() - 5 + 24) % 24) * 60 + d.getUTCMinutes()) / 60;
}
const esDeDia = (fecha) => {
  const h = horaColombia(fecha);
  return h >= 8 && h < 16;
};

// Problemas de la planta según una lectura, en orden de urgencia (como la matera virtual).
// La luz solo cuenta de día: de noche todas las plantas están a oscuras.
export function evaluarLectura(lectura, especie, fecha = new Date()) {
  const perfil = perfilDe(especie);
  const problemas = [];
  if (lectura?.humedad != null) {
    if (lectura.humedad > perfil.humedadExceso) problemas.push('exceso');
    else if (lectura.humedad < perfil.humedad[0]) problemas.push('sed');
  }
  if (lectura?.ph != null && (lectura.ph < perfil.ph[0] || lectura.ph > perfil.ph[1])) problemas.push('ph');
  if (lectura?.luz != null && esDeDia(fecha) && lectura.luz < perfil.luz[0]) problemas.push('luz');
  return { problemas, cara: cara(problemas), perfil };
}

// Cómo está cada indicador frente al rango ideal de la especie.
export function nivel(valor, [min, max]) {
  if (valor == null) return null;
  if (valor < min) return 'bajo';
  if (valor > max) return 'alto';
  return 'ok';
}

// Lo que dice la planta debajo de su cara.
export function mensajePlanta(idCara, lectura, perfil) {
  switch (idCara) {
    case 'ahogada':
      return { titulo: 'Me estoy ahogando.', texto: `Mi tierra está al ${num(lectura.humedad)} % de humedad. No me riegues por ahora.` };
    case 'sedienta':
      return { titulo: 'Tengo sed.', texto: `Mi tierra está al ${num(lectura.humedad)} % y necesito mínimo ${perfil.humedad[0]} %.` };
    case 'mareada':
      return {
        titulo: 'Estoy mareada.',
        texto: `El pH de mi tierra está en ${num(lectura.ph, 1)} y lo necesito entre ${num(perfil.ph[0], 1)} y ${num(perfil.ph[1], 1)}.`
      };
    case 'sueno':
      return { titulo: 'Tengo sueño.', texto: `Me llegan ${num(lectura.luz)} lx y necesito al menos ${num(perfil.luz[0])} lx de día.` };
    default:
      return { titulo: '¡Estoy feliz!', texto: 'Mis sensores dicen que tengo lo que necesito.' };
  }
}

// El aviso que le llega a la persona cuando empieza un problema.
export function avisoProblema(tipo, lectura, perfil, nombre) {
  switch (tipo) {
    case 'sed':
      return {
        titulo: `${nombre} tiene sed`,
        texto: `La humedad del suelo bajó a ${num(lectura.humedad)} % (mínimo ${perfil.humedad[0]} %). Riégala desde la app o a mano.`
      };
    case 'exceso':
      return {
        titulo: `${nombre} tiene demasiada agua`,
        texto: `La humedad del suelo está en ${num(lectura.humedad)} %. No la riegues y revisa que el agua drene.`
      };
    case 'ph':
      return {
        titulo: `${nombre} está mareada`,
        texto: `El pH está en ${num(lectura.ph, 1)} (ideal ${num(perfil.ph[0], 1)}–${num(perfil.ph[1], 1)}). ${
          lectura.ph < perfil.ph[0] ? 'El suelo está ácido: agrega un poco de cal dolomita.' : 'Usa agua sin cal.'
        }`
      };
    case 'luz':
      return {
        titulo: `${nombre} tiene sueño`,
        texto: `Le llegan ${num(lectura.luz)} lx (mínimo ${num(perfil.luz[0])} lx). Muévela cerca de una ventana, sin sol directo.`
      };
    default:
      return null;
  }
}

// En línea si envió algo hace poco.
export const enLinea = (ultimaConexion, ahora = new Date()) =>
  Boolean(ultimaConexion) && (new Date(ahora) - new Date(ultimaConexion)) / 1000 <= SIN_CONEXION_DESPUES;
