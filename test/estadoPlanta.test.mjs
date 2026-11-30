// Pruebas del estado de la matera guardado en el servidor y su bitácora.
// Se corren con: npm test
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { agregarActividad, describirCambios, MAX_ACTIVIDAD, textoEvento, validarSim } from '../lib/estadoPlanta.js';
import { MATERA_DEMO } from '../lib/matera.js';
import { aplicarEscenario, avanzar, configurar, crearSimulacion, iniciarRiego, marcarVistas, terminarRiego } from '../lib/simulador.js';

const planta = { ...MATERA_DEMO, nombre: 'Lulú' };
const nueva = () => crearSimulacion(planta);
const texto = (sim) => JSON.stringify(sim);

describe('estado que llega del navegador', () => {
  test('acepta una simulación normal', () => {
    const sim = avanzar(nueva(), 30, 0);
    const limpio = validarSim(texto(sim), planta);
    assert.ok(limpio);
    assert.equal(limpio.estado.minuto, sim.estado.minuto);
  });

  test('la planta la pone el servidor, no el navegador', () => {
    const sim = nueva();
    sim.matera = { ...sim.matera, nombre: 'Hackeada', especie: 'inventada' };
    const limpio = validarSim(texto(sim), planta);
    assert.equal(limpio.matera.nombre, 'Lulú');
    assert.equal(limpio.matera.especie, 'potus');
  });

  test('rechaza datos rotos, enormes o fuera de rango', () => {
    assert.equal(validarSim('no es json', planta), null);
    assert.equal(validarSim('x'.repeat(100_000), planta), null);
    assert.equal(validarSim(texto({ ...nueva(), version: 2 }), planta), null);
    const humedad = nueva();
    humedad.estado.humedad = 400;
    assert.equal(validarSim(texto(humedad), planta), null);
    const umbral = nueva();
    umbral.config.umbral = 99;
    assert.equal(validarSim(texto(umbral), planta), null);
    const agua = nueva();
    agua.config.segundos = 60;
    assert.equal(validarSim(texto(agua), planta), null);
  });
});

describe('bitácora de actividad', () => {
  test('describe solo las acciones conocidas', () => {
    const sim = nueva();
    assert.match(textoEvento({ tipo: 'riego' }, sim), /Regaste a Lulú desde la app \(5 s\)/);
    assert.match(textoEvento({ tipo: 'escenario', nombre: 'secar' }, sim), /Secaste la tierra/);
    assert.equal(textoEvento({ tipo: 'escenario', nombre: 'borrarTodo' }, sim), null);
    assert.equal(textoEvento({ tipo: 'inventado' }, sim), null);
    assert.equal(textoEvento(null, sim), null);
  });

  test('detecta los ajustes que cambiaron', () => {
    const antes = nueva();
    const despues = configurar(configurar(antes, { umbral: 45 }), { auto: false });
    const textos = describirCambios(antes, despues);
    assert.ok(textos.includes('Desactivaste el riego automático'));
    assert.ok(textos.includes('Cambiaste el umbral de humedad de 40 % a 45 %'));
  });

  test('detecta las alertas marcadas como vistas', () => {
    const conAlerta = aplicarEscenario(nueva(), 'secar');
    assert.ok(conAlerta.alertas.some((a) => !a.vista));
    const textos = describirCambios(conAlerta, marcarVistas(conAlerta));
    assert.equal(textos.length, 1);
    assert.match(textos[0], /^Marcaste/);
  });

  test('anota los riegos automáticos, que no avisa el navegador', () => {
    let sim = configurar(nueva(), { auto: true });
    sim = aplicarEscenario(sim, 'secar');
    sim = avanzar(sim, 1, 0); // la humedad está bajo el umbral: enciende la bomba
    assert.ok(sim.estado.regando, 'la bomba se encendió sola');
    const antes = terminarRiego(sim, 10_000);
    const despues = avanzar(antes, 3, 10_000); // el agua se reparte en 15 min
    const textos = describirCambios(antes, despues);
    assert.ok(textos.some((t) => /La matera regó sola a Lulú/.test(t)), textos.join(' | '));
  });

  test('no repite el riego manual (ya lo anotó la acción)', () => {
    const antes = terminarRiego(iniciarRiego(nueva(), 'manual', 0), 5000);
    const despues = avanzar(antes, 3, 5000);
    assert.deepEqual(describirCambios(antes, despues), []);
  });

  test('la más reciente va primero y la lista tiene tope', () => {
    let act = agregarActividad([], ['primero', 'segundo'], '2026-11-29T10:00:00.000Z');
    assert.deepEqual(act.map((a) => a.texto), ['segundo', 'primero']);
    for (let i = 0; i < 100; i++) act = agregarActividad(act, [`n${i}`], 'f');
    assert.equal(act.length, MAX_ACTIVIDAD);
    assert.equal(act[0].texto, 'n99');
  });

  test('una planta sin estado guardado no inventa cambios', () => {
    assert.deepEqual(describirCambios(null, nueva()), []);
  });
});
