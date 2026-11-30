// Pruebas de los cuidados reales: fechas, validación y estado de la planta.
// Se corren con: npm test
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import {
  armarCuidado,
  diaDe,
  diasEntre,
  estadoCuidados,
  FRECUENCIAS,
  frecuenciaDe,
  nombreDia,
  sumarDias,
  validarCuidado
} from '../lib/cuidados.js';
import { PERFILES } from '../lib/matera.js';

// 29 de noviembre de 2026, 3:00 p. m. en Colombia (UTC-5).
const AHORA = new Date('2026-11-29T20:00:00.000Z');
const riegoHace = (dias, id = `r${dias}`) => ({ id, tipo: 'riego', fecha: `${sumarDias('2026-11-29', -dias)}T17:00:00.000Z` });
const potus = (cuidados = [], extra = {}) => ({ nombre: 'Lulú', especie: 'potus', cuidados, ...extra });

describe('fechas en hora de Colombia', () => {
  test('el día cambia a la medianoche de Colombia, no a la de UTC', () => {
    assert.equal(diaDe('2026-11-30T03:00:00.000Z'), '2026-11-29'); // 10 p. m. del 29 en Colombia
    assert.equal(diaDe('2026-11-30T06:00:00.000Z'), '2026-11-30');
  });

  test('cuenta días de calendario', () => {
    assert.equal(diasEntre(AHORA, AHORA), 0);
    assert.equal(diasEntre('2026-11-28T23:00:00.000Z', AHORA), 1);
    assert.equal(sumarDias('2026-11-29', 3), '2026-12-02');
    assert.equal(nombreDia('2026-11-29', AHORA), 'hoy');
    assert.equal(nombreDia('2026-11-30', AHORA), 'mañana');
    assert.match(nombreDia('2026-12-03', AHORA), /jueves.*3.*diciembre/);
  });
});

describe('anotar un cuidado', () => {
  test('acepta cuidados de hoy y de días pasados', () => {
    assert.deepEqual(validarCuidado({ tipo: 'riego', fecha: '2026-11-29' }, AHORA), {});
    assert.deepEqual(validarCuidado({ tipo: 'abono', fecha: '2026-11-01', nota: 'Abono líquido' }, AHORA), {});
  });

  test('no acepta fechas futuras, muy viejas ni tipos desconocidos', () => {
    assert.ok(validarCuidado({ tipo: 'riego', fecha: '2026-11-30' }, AHORA).fecha);
    assert.ok(validarCuidado({ tipo: 'riego', fecha: '2026-01-01' }, AHORA).fecha);
    assert.ok(validarCuidado({ tipo: 'riego', fecha: 'ayer' }, AHORA).fecha);
    assert.ok(validarCuidado({ tipo: 'bailarle', fecha: '2026-11-29' }, AHORA).tipo);
  });

  test('una nota necesita texto y un cambio de sitio necesita el sitio', () => {
    assert.ok(validarCuidado({ tipo: 'nota', fecha: '2026-11-29', nota: '' }, AHORA).nota);
    assert.ok(validarCuidado({ tipo: 'sitio', fecha: '2026-11-29' }, AHORA).sitio);
    assert.deepEqual(validarCuidado({ tipo: 'sitio', fecha: '2026-11-29', sitio: 'Balcón' }, AHORA), {});
  });

  test('un cuidado de hoy guarda la hora real; uno pasado, el mediodía de ese día', () => {
    assert.equal(armarCuidado({ tipo: 'riego', fecha: '2026-11-29' }, 'a', AHORA).fecha, AHORA.toISOString());
    assert.equal(diaDe(armarCuidado({ tipo: 'riego', fecha: '2026-11-20' }, 'b', AHORA).fecha), '2026-11-20');
  });
});

describe('estado de la planta según sus cuidados', () => {
  test('todas las especies tienen frecuencia de riego y abono válida', () => {
    assert.deepEqual(Object.keys(FRECUENCIAS).sort(), Object.keys(PERFILES).sort());
    for (const [id, f] of Object.entries(FRECUENCIAS)) {
      assert.ok(f.riego[0] >= 1 && f.riego[0] <= f.riego[1], id);
      assert.ok(f.abono >= 7, id);
    }
  });

  test('"Otra especie" usa los días que dijo el usuario', () => {
    assert.deepEqual(frecuenciaDe({ especie: 'otra', riegoCada: 5 }).riego, [5, 7]);
    assert.deepEqual(frecuenciaDe({ especie: 'otra', riegoCada: 1 }).riego, [1, 2]);
    const begonia = { nombre: 'Bego', especie: 'otra', riegoCada: 3, cuidados: [riegoHace(5)] };
    assert.equal(estadoCuidados(begonia, AHORA).cara, 'sedienta');
    assert.equal(estadoCuidados({ ...begonia, riegoCada: 10 }, AHORA).cara, 'feliz');
  });

  test('un helecho se seca mucho antes que un cactus', () => {
    const helecho = { nombre: 'Helo', especie: 'helecho', cuidados: [riegoHace(7)] };
    const cactus = { nombre: 'Pincho', especie: 'cactus', cuidados: [riegoHace(7)] };
    assert.equal(estadoCuidados(helecho, AHORA).cara, 'sedienta');
    assert.equal(estadoCuidados(cactus, AHORA).cara, 'feliz');
  });

  test('sin riegos anotados pide el último riego', () => {
    const e = estadoCuidados(potus(), AHORA);
    assert.equal(e.cara, 'feliz');
    assert.equal(e.alertas[0].titulo, 'Anota el último riego');
  });

  test('recién regada está feliz y su próximo riego es 7 días después del último', () => {
    const e = estadoCuidados(potus([riegoHace(2)]), AHORA);
    assert.equal(e.cara, 'feliz');
    assert.equal(e.alertas.length, 0);
    assert.deepEqual(e.proximos[0], { tipo: 'riego', dia: '2026-12-04', pospuesto: false }); // 27 nov + 7
  });

  test('dentro de su rango de riego avisa que hoy le toca', () => {
    const e = estadoCuidados(potus([riegoHace(8)]), AHORA);
    assert.equal(e.cara, 'feliz');
    assert.equal(e.alertas[0].titulo, 'Hoy le toca riego');
  });

  test('pasado el rango se pone sedienta', () => {
    const e = estadoCuidados(potus([riegoHace(12)]), AHORA);
    assert.equal(e.cara, 'sedienta');
    assert.equal(e.alertas[0].titulo, 'Lulú necesita agua');
    assert.equal(e.alertas[0].accion, 'riego');
  });

  test('dos riegos muy seguidos avisan del exceso de agua', () => {
    const e = estadoCuidados(potus([riegoHace(0, 'a'), riegoHace(1, 'b')]), AHORA);
    assert.equal(e.cara, 'ahogada');
    assert.equal(e.alertas[0].tipo, 'exceso');
  });

  test('una suculenta aguanta más que un potus', () => {
    const suculenta = { nombre: 'Panchito', especie: 'suculenta', cuidados: [riegoHace(12)] };
    assert.equal(estadoCuidados(suculenta, AHORA).cara, 'feliz');
    assert.equal(estadoCuidados(potus([riegoHace(12)]), AHORA).cara, 'sedienta');
  });

  test('"Recordar mañana" esconde la alerta solo hasta mañana', () => {
    const planta = potus([riegoHace(12)], { pospuestos: { riego: '2026-11-30' } });
    assert.equal(estadoCuidados(planta, AHORA).alertas.length, 0);
    assert.equal(estadoCuidados(planta, AHORA).cara, 'feliz');
    const manana = new Date('2026-11-30T20:00:00.000Z');
    assert.equal(estadoCuidados(planta, manana).cara, 'sedienta');
  });

  test('recuerda el abono según la especie', () => {
    const abono = { id: 'x', tipo: 'abono', fecha: `${sumarDias('2026-11-29', -31)}T17:00:00.000Z` };
    const e = estadoCuidados(potus([riegoHace(2), abono]), AHORA);
    assert.ok(e.alertas.some((a) => a.titulo === 'Le toca abono'));
  });
});
