import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { empty } from '../../js/esquema.js';
import { migrar, LUGAR_EN_LA_CITA } from '../../js/migraciones.js';

const ANTES = LUGAR_EN_LA_CITA - 864e5, DESPUES = LUGAR_EN_LA_CITA + 864e5;
const datos = visitas => Object.assign(empty(), {
  medicos: [{ id: 'm1', nombre: 'Dra. Ruiz', centro: 'Hospital de Cruces', red: 'osa', act: ANTES }],
  visitas
});

describe('Citas de antes del 27 de noviembre (el lugar era el del médico)', () => {
  test('una cita antigua sin lugar toma el centro y la red de su médico', () => {
    const D = datos([{ id: 'v', med: 'm1', lugar: '', red: '', act: ANTES }]);
    assert.equal(migrar(D, 99, 'Tablet'), 1);
    assert.deepEqual(D.visitas[0], { id: 'v', med: 'm1', lugar: 'Hospital de Cruces', red: 'osa', act: 99, por: 'Tablet' });
  });

  test('una cita antigua que ya tiene lugar o red no se toca', () => {
    const D = datos([{ id: 'a', med: 'm1', lugar: 'Otro', red: '', act: ANTES }, { id: 'b', med: 'm1', lugar: '', red: 'imq', act: ANTES }]);
    assert.equal(migrar(D, 99, 'Tablet'), 0);
  });

  test('una cita guardada después del cambio no se toca, aunque no tenga lugar', () => {
    const D = datos([{ id: 'v', med: 'm1', lugar: '', red: '', act: DESPUES }]);
    assert.equal(migrar(D, 99, 'Tablet'), 0);
    assert.equal(D.visitas[0].lugar, '');
  });

  test('repetirla no cambia nada', () => {
    const D = datos([{ id: 'v', med: 'm1', lugar: '', red: '', act: ANTES }]);
    migrar(D, 99, 'Tablet');
    assert.equal(migrar(D, 100, 'Tablet'), 0);
  });

  test('sin médico, o con un médico sin centro ni red, no hay nada que copiar', () => {
    const D = datos([{ id: 'a', med: '', act: ANTES }, { id: 'b', med: 'm2', act: ANTES }]);
    D.medicos.push({ id: 'm2', nombre: 'Dr. Gil', centro: '', red: '', act: ANTES });
    assert.equal(migrar(D, 99, 'Tablet'), 0);
  });
});
