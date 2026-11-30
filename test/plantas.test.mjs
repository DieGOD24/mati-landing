// Pruebas de "Mis plantas": qué se puede guardar y qué no.
// Se corren con: npm test
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { ESPECIES, esProtegida, limpiarPlanta, normalizarCodigo, validarPlanta } from '../lib/plantas.js';
import { PERFILES } from '../lib/matera.js';

const buena = { nombre: 'Lulú', especie: 'potus', ubicacion: 'Sala', codigo: 'MT-0042' };

describe('mis plantas', () => {
  test('ofrece todas las especies que la matera sabe cuidar', () => {
    assert.deepEqual(ESPECIES.map((e) => e.id).sort(), Object.keys(PERFILES).sort());
  });

  test('acepta una planta completa', () => {
    assert.deepEqual(validarPlanta(buena), {});
  });

  test('pide nombre, especie conocida, ubicación y código', () => {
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

  test('solo las plantas de la demo están protegidas', () => {
    assert.equal(esProtegida({ ...buena, protegida: true }), true);
    assert.equal(esProtegida(buena), false);
    assert.equal(esProtegida(undefined), false);
  });
});
