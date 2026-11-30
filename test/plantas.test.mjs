// Pruebas de "Mis plantas": qué se puede guardar y qué no.
// Se corren con: npm test
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { ESPECIES, esProtegida, limpiarPlanta, nombreEspecie, normalizarCodigo, validarPlanta } from '../lib/plantas.js';
import { PERFILES } from '../lib/matera.js';

const buena = { nombre: 'Lulú', especie: 'potus', ubicacion: 'Sala', codigo: 'MT-0042' };

describe('mis plantas', () => {
  test('ofrece todas las especies que la matera sabe cuidar', () => {
    assert.deepEqual(ESPECIES.map((e) => e.id).sort(), Object.keys(PERFILES).sort());
  });

  test('acepta una planta completa', () => {
    assert.deepEqual(validarPlanta(buena), {});
  });

  test('el código de la matera es opcional', () => {
    assert.deepEqual(validarPlanta({ ...buena, codigo: '' }), {});
    assert.deepEqual(validarPlanta({ ...buena, codigo: '' }, [{ nombre: 'Otra', codigo: '' }]), {});
  });

  test('pide nombre, especie conocida, ubicación y un código bien escrito', () => {
    const e = validarPlanta({ nombre: 'L', especie: 'rosa', ubicacion: '', codigo: '1234' });
    assert.deepEqual(Object.keys(e).sort(), ['codigo', 'especie', 'nombre', 'ubicacion']);
  });

  test('entiende el código escrito de varias formas', () => {
    assert.equal(normalizarCodigo('mt0042'), 'MT-0042');
    assert.equal(normalizarCodigo(' mt - 0042 '), 'MT-0042');
    assert.equal(normalizarCodigo('MT-0042'), 'MT-0042');
    assert.deepEqual(validarPlanta({ ...buena, codigo: 'mt 0042' }), {});
    assert.ok(validarPlanta({ ...buena, codigo: 'MT-42' }).codigo);
  });

  test('no repite nombre ni matera dentro de la misma cuenta', () => {
    const otras = [{ nombre: 'lulú', codigo: 'MT-0042' }];
    const e = validarPlanta(buena, otras);
    assert.ok(e.nombre);
    assert.ok(e.codigo);
    assert.deepEqual(validarPlanta({ ...buena, nombre: 'Aura', codigo: 'MT-0089' }, otras), {});
  });

  test('limpia espacios de más antes de guardar', () => {
    const p = limpiarPlanta({ nombre: '  Don   Ficus ', especie: 'ficus', ubicacion: ' Sala  de estar ', codigo: 'mt0012' });
    assert.deepEqual(p, { nombre: 'Don Ficus', especie: 'ficus', ubicacion: 'Sala de estar', codigo: 'MT-0012' });
  });

  test('ofrece especies comunes de interior y "Otra especie" al final', () => {
    const ids = ESPECIES.map((e) => e.id);
    assert.ok(ids.length >= 12);
    for (const id of ['lengua', 'helecho', 'orquidea', 'cactus', 'anturio']) assert.ok(ids.includes(id), id);
    assert.equal(ids.at(-1), 'otra');
  });

  test('"Otra especie" pide qué planta es y cada cuántos días se riega', () => {
    const otra = { ...buena, especie: 'otra', especiePersonal: 'Begonia', riegoCada: '5' };
    assert.deepEqual(validarPlanta(otra), {});
    assert.equal(limpiarPlanta(otra).riegoCada, 5);
    assert.equal(nombreEspecie(limpiarPlanta(otra)), 'Begonia');
    const e = validarPlanta({ ...buena, especie: 'otra', especiePersonal: '', riegoCada: '0' });
    assert.ok(e.especiePersonal);
    assert.ok(e.riegoCada);
    assert.ok(validarPlanta({ ...otra, riegoCada: '2.5' }).riegoCada);
  });

  test('las demás especies no guardan datos de "Otra especie"', () => {
    const p = limpiarPlanta({ ...buena, especiePersonal: 'Begonia', riegoCada: '5' });
    assert.equal('especiePersonal' in p, false);
    assert.equal('riegoCada' in p, false);
    assert.equal(nombreEspecie(p), 'Potus');
  });

  test('solo las plantas de la demo están protegidas', () => {
    assert.equal(esProtegida({ ...buena, protegida: true }), true);
    assert.equal(esProtegida(buena), false);
    assert.equal(esProtegida(undefined), false);
  });
});
