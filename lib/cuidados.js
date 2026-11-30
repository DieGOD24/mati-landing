// Cuidados reales de una planta (sin sensores): el usuario anota lo que hace
// y la app calcula el estado con las fechas reales y la frecuencia de la especie.
// No toca archivos ni el navegador, así se prueba en test/cuidados.test.mjs.

export const ZONA = 'America/Bogota';
export const MAX_CUIDADOS = 200; // por planta
export const DIAS_ATRAS = 90; // se puede anotar un cuidado de hasta 90 días atrás

import { PERFILES } from './matera.js';

// Cada cuánto necesita cada especie riego y abono, en días. Salen de los
// perfiles de lib/matera.js, junto a sus rangos de humedad, pH y luz.
export const FRECUENCIAS = Object.fromEntries(Object.entries(PERFILES).map(([id, p]) => [id, p.cuidado]));

// Frecuencia de una planta. Con "Otra especie" manda lo que dijo el usuario:
// si la riega cada 5 días, le toca entre el día 5 y el 7.
export function frecuenciaDe(planta) {
  if (planta.especie === 'otra' && Number.isInteger(planta.riegoCada)) {
    const n = planta.riegoCada;
    return { riego: [n, n + Math.max(1, Math.round(n * 0.3))], abono: 30 };
  }
  return FRECUENCIAS[planta.especie] || FRECUENCIAS.potus;
}

export const TIPOS = {
  riego: { nombre: 'Riego', accion: 'La regué', icono: '💧' },
  abono: { nombre: 'Abono', accion: 'Le puse abono', icono: '🌱' },
  sitio: { nombre: 'Cambio de sitio', accion: 'La cambié de sitio', icono: '🪟' },
  trasplante: { nombre: 'Trasplante', accion: 'La trasplanté', icono: '🪴' },
  poda: { nombre: 'Poda', accion: 'La podé o limpié', icono: '✂️' },
  nota: { nombre: 'Nota', accion: 'Anotar algo', icono: '📝' }
};

// "2026-11-29" en hora de Colombia.
export const diaDe = (fecha) => new Date(fecha).toLocaleDateString('en-CA', { timeZone: ZONA });

const aUTC = (dia) => {
  const [a, m, d] = dia.split('-').map(Number);
  return Date.UTC(a, m - 1, d);
};

// Días de calendario entre dos fechas (en Colombia). Hoy = 0, ayer = 1.
export const diasEntre = (desde, hasta) => Math.round((aUTC(diaDe(hasta)) - aUTC(diaDe(desde))) / 86_400_000);

export const sumarDias = (dia, n) => new Date(aUTC(dia) + n * 86_400_000).toISOString().slice(0, 10);

// Valida un cuidado que llega del formulario. fecha: "AAAA-MM-DD".
export function validarCuidado(v, ahora = new Date()) {
  const errores = {};
  if (!TIPOS[v.tipo]) errores.tipo = 'Elige qué le hiciste a la planta.';
  const fecha = String(v.fecha || '');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha) || Number.isNaN(aUTC(fecha))) {
    errores.fecha = 'Elige la fecha.';
  } else {
    const hace = Math.round((aUTC(diaDe(ahora)) - aUTC(fecha)) / 86_400_000);
    if (hace < 0) errores.fecha = 'La fecha no puede ser en el futuro.';
    else if (hace > DIAS_ATRAS) errores.fecha = `Solo puedes anotar cuidados de los últimos ${DIAS_ATRAS} días.`;
  }
  const nota = String(v.nota || '').trim();
  if (nota.length > 200) errores.nota = 'La nota puede tener hasta 200 letras.';
  if (v.tipo === 'nota' && !nota) errores.nota = 'Escribe la nota.';
  const sitio = String(v.sitio || '').trim();
  if (v.tipo === 'sitio' && (sitio.length < 2 || sitio.length > 40)) errores.sitio = 'Escribe a dónde la moviste.';
  return errores;
}

// El cuidado listo para guardar. La hora es la de ahora si es de hoy, o el
// mediodía de ese día si es de otro, para ordenarlos bien.
export function armarCuidado(v, id, ahora = new Date()) {
  const fecha = String(v.fecha);
  const esHoy = fecha === diaDe(ahora);
  const cuidado = {
    id,
    tipo: v.tipo,
    fecha: esHoy ? ahora.toISOString() : `${fecha}T17:00:00.000Z`, // 12:00 m. en Colombia
    nota: String(v.nota || '').trim(),
    anotado: ahora.toISOString()
  };
  if (v.tipo === 'sitio') cuidado.sitio = String(v.sitio).trim().replace(/\s+/g, ' ');
  return cuidado;
}

const ultimo = (cuidados, tipo) =>
  cuidados.filter((c) => c.tipo === tipo).sort((a, b) => b.fecha.localeCompare(a.fecha))[0] || null;

const textoDias = (n) => (n === 0 ? 'hoy' : n === 1 ? 'ayer' : `hace ${n} días`);

// El estado de la planta según sus cuidados y el día de hoy.
// Devuelve la cara, un mensaje, las alertas activas y los próximos cuidados.
export function estadoCuidados(planta, ahora = new Date()) {
  const f = frecuenciaDe(planta);
  const cuidados = planta.cuidados || [];
  const pospuestos = planta.pospuestos || {};
  const hoy = diaDe(ahora);
  const pospuesto = (tipo) => Boolean(pospuestos[tipo] && pospuestos[tipo] > hoy);
  const nombre = planta.nombre;

  const alertas = [];
  const proximos = [];
  let cara = 'feliz';
  let mensaje;

  const riegos = cuidados.filter((c) => c.tipo === 'riego').sort((a, b) => b.fecha.localeCompare(a.fecha));
  const [min, max] = f.riego;

  if (!riegos.length) {
    mensaje = `Cuéntanos cuándo regaste a ${nombre} por última vez para calcular su próximo riego.`;
    alertas.push({ tipo: 'riego', nivel: 'info', titulo: 'Anota el último riego', detalle: `Así sabemos cuándo le toca a ${nombre}.` });
  } else {
    const dias = diasEntre(riegos[0].fecha, ahora);
    const proximo = sumarDias(diaDe(riegos[0].fecha), min);
    // Dos riegos muy seguidos: el exceso de agua es la causa número uno de muerte.
    const seguidos = riegos[1] && diasEntre(riegos[1].fecha, riegos[0].fecha) < Math.ceil(min * 0.4);

    if (seguidos && dias < Math.ceil(min / 2)) {
      cara = 'ahogada';
      mensaje = `Regaste a ${nombre} dos veces muy seguidas. Deja secar la tierra antes del próximo riego.`;
      alertas.push({
        tipo: 'exceso',
        nivel: 'alerta',
        titulo: `Cuidado con el exceso de agua`,
        detalle: `El último riego fue ${textoDias(dias)} y el anterior solo ${diasEntre(riegos[1].fecha, riegos[0].fecha)} días antes. A una ${planta.especie === 'suculenta' ? 'suculenta' : 'planta como esta'} le basta cada ${min}–${max} días.`
      });
    } else if (dias > max) {
      cara = pospuesto('riego') ? 'feliz' : 'sedienta';
      mensaje = `${nombre} tiene sed: su último riego fue ${textoDias(dias)}.`;
      if (!pospuesto('riego')) {
        alertas.push({ tipo: 'riego', nivel: 'alerta', titulo: `${nombre} necesita agua`, detalle: `Han pasado ${dias} días desde el último riego y le toca cada ${min}–${max}.`, accion: 'riego' });
      }
    } else if (dias >= min) {
      mensaje = `Hoy le toca riego a ${nombre} (lo último fue ${textoDias(dias)}).`;
      if (!pospuesto('riego')) {
        alertas.push({ tipo: 'riego', nivel: 'aviso', titulo: 'Hoy le toca riego', detalle: `Revisa que los primeros centímetros de tierra estén secos y riégala.`, accion: 'riego' });
      }
    } else {
      mensaje = `${nombre} está bien. La regaste ${textoDias(dias)}.`;
    }
    proximos.push({ tipo: 'riego', dia: pospuesto('riego') ? pospuestos.riego : proximo, pospuesto: pospuesto('riego') });
  }

  const abono = ultimo(cuidados, 'abono');
  if (abono) {
    const dias = diasEntre(abono.fecha, ahora);
    proximos.push({ tipo: 'abono', dia: pospuesto('abono') ? pospuestos.abono : sumarDias(diaDe(abono.fecha), f.abono), pospuesto: pospuesto('abono') });
    if (dias >= f.abono && !pospuesto('abono')) {
      alertas.push({ tipo: 'abono', nivel: 'aviso', titulo: 'Le toca abono', detalle: `El último fue ${textoDias(dias)}. Esta especie se abona cada ${f.abono} días.`, accion: 'abono' });
    }
  }

  proximos.sort((a, b) => a.dia.localeCompare(b.dia));
  return {
    cara,
    mensaje,
    alertas,
    proximos,
    frecuencia: f,
    ultimoRiego: riegos[0] || null,
    ultimoAbono: abono,
    diasSinRiego: riegos[0] ? diasEntre(riegos[0].fecha, ahora) : null
  };
}

// "jueves 3 de diciembre", "hoy" o "mañana".
export function nombreDia(dia, ahora = new Date()) {
  const n = Math.round((aUTC(dia) - aUTC(diaDe(ahora))) / 86_400_000);
  if (n === 0) return 'hoy';
  if (n === 1) return 'mañana';
  if (n < 0) return n === -1 ? 'ayer' : `hace ${-n} días`;
  return new Date(aUTC(dia) + 12 * 3_600_000).toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
}
