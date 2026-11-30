// Estado de la matera guardado en el servidor: qué se acepta del navegador y
// cómo se describe cada acción en la bitácora de actividad.
// No toca archivos, así se prueba en test/estadoPlanta.test.mjs.
import { AGUA_POR_RIEGO } from './matera.js';

export const MAX_ACTIVIDAD = 60; // entradas de la bitácora por planta
const MAX_BYTES = 80_000; // tamaño máximo de un estado (unos 30 KB en uso normal)
const MAX_HISTORIAL = 144;
const MAX_ALERTAS = 30;

const numero = (x) => typeof x === 'number' && Number.isFinite(x);

// Deja solo un estado de simulación con forma válida, o devuelve null.
// La planta (nombre, especie…) la pone el servidor: no se confía en la del navegador.
export function validarSim(texto, planta) {
  if (typeof texto !== 'string' || texto.length > MAX_BYTES) return null;
  let sim;
  try {
    sim = JSON.parse(texto);
  } catch {
    return null;
  }
  if (!sim || sim.version !== 1 || typeof sim.estado !== 'object' || typeof sim.config !== 'object') return null;

  const e = sim.estado;
  if (![e.minuto, e.humedad, e.ph, e.tanque, e.lux].every(numero)) return null;
  if (e.minuto < 0 || e.humedad < 0 || e.humedad > 100 || e.tanque < 0 || e.tanque > 100) return null;

  const c = sim.config;
  if (typeof c.auto !== 'boolean') return null;
  if (!Number.isInteger(c.umbral) || c.umbral < 15 || c.umbral > 55) return null;
  if (!AGUA_POR_RIEGO.some((a) => a.segundos === c.segundos)) return null;

  if (!Array.isArray(sim.historial) || !Array.isArray(sim.alertas) || !Array.isArray(sim.probados)) return null;
  sim.historial = sim.historial.filter((p) => p && numero(p.m) && numero(p.h)).slice(-MAX_HISTORIAL);
  sim.alertas = sim.alertas.filter((a) => a && typeof a.id === 'string').slice(0, MAX_ALERTAS);
  sim.probados = sim.probados.filter((p) => typeof p === 'string').slice(0, 30);

  const { id, nombre, especie, ubicacion, codigo, escenario } = planta;
  sim.matera = { id, nombre, especie, ubicacion, codigo, ...(escenario ? { escenario } : {}) };
  return sim;
}

const ESCENARIOS_TEXTO = {
  secar: 'Secaste la tierra (panel de pruebas)',
  encharcar: 'Encharcaste la matera (panel de pruebas)',
  sombra: 'Llevaste la planta a un rincón oscuro',
  ventana: 'Moviste la planta a un sitio con más luz',
  acidificar: 'Acidificaste el suelo (panel de pruebas)',
  corregirPh: 'Corregiste el pH del suelo',
  vaciarTanque: 'Vaciaste el tanque (panel de pruebas)',
  rellenar: 'Rellenaste el tanque de agua'
};

// Texto de una acción que avisó el navegador. Solo se aceptan las conocidas.
export function textoEvento(evento, sim) {
  if (!evento || typeof evento.tipo !== 'string') return null;
  const nombre = sim.matera.nombre;
  switch (evento.tipo) {
    case 'riego':
      return `Regaste a ${nombre} desde la app (${sim.config.segundos} s)`;
    case 'detener':
      return 'Detuviste el riego antes de tiempo';
    case 'escenario':
      return ESCENARIOS_TEXTO[evento.nombre] || null;
    case 'adelantar':
      return 'Adelantaste el reloj 3 horas';
    case 'reinicio':
      return `Reiniciaste la simulación de ${nombre}`;
    default:
      return null;
  }
}

const nombreAgua = (s) => AGUA_POR_RIEGO.find((a) => a.segundos === s)?.nombre.toLowerCase() || `${s} s`;

// Lo que cambió entre el estado guardado y el nuevo, aunque el navegador no lo
// haya avisado: ajustes, alertas marcadas como vistas y riegos automáticos.
export function describirCambios(antes, despues) {
  if (!antes) return [];
  const textos = [];
  const a = antes.config;
  const d = despues.config;
  if (a.auto !== d.auto) textos.push(d.auto ? 'Activaste el riego automático' : 'Desactivaste el riego automático');
  if (a.umbral !== d.umbral) textos.push(`Cambiaste el umbral de humedad de ${a.umbral} % a ${d.umbral} %`);
  if (a.segundos !== d.segundos) {
    textos.push(`Cambiaste el agua por riego a ${nombreAgua(d.segundos)} (${d.segundos} s)`);
  }

  const previas = new Map(antes.alertas.map((x) => [x.id, x]));
  const vistasAhora = despues.alertas.filter((x) => x.vista && previas.has(x.id) && !previas.get(x.id).vista);
  if (vistasAhora.length > 1) textos.push(`Marcaste ${vistasAhora.length} alertas como vistas`);
  else if (vistasAhora.length === 1) textos.push(`Marcaste como vista: “${vistasAhora[0].titulo}”`);

  for (const x of despues.alertas) {
    if (x.tipo === 'riego' && !previas.has(x.id) && /automático/.test(x.detalle || '')) {
      textos.push(`La matera regó sola a ${despues.matera.nombre}. ${x.detalle.replace(/^Riego automático de [^.]+\. /, '')}`);
    }
  }
  return textos;
}

// Agrega entradas nuevas a la bitácora (la más reciente primero).
export function agregarActividad(actividad, textos, fecha) {
  const nuevas = [...textos].reverse().map((texto) => ({ fecha, texto }));
  return [...nuevas, ...(actividad || [])].slice(0, MAX_ACTIVIDAD);
}
