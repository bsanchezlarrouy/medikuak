import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { empty } from '../../js/esquema.js';
import { merge, prune, deshacer } from '../../js/fusion.js';

const datos = o => Object.assign(empty(), o);
const DIA = 864e5;

describe('Juntar los cambios de la hoja y de este móvil', () => {
  test('de cada registro gana el cambio más reciente, venga de donde venga', () => {
    const hoja = datos({ personas: [{ id: 'a', nombre: 'Ana (hoja)', act: 200 }, { id: 'b', nombre: 'Jon (hoja)', act: 100 }] });
    const movil = datos({ personas: [{ id: 'a', nombre: 'Ana (móvil)', act: 100 }, { id: 'b', nombre: 'Jon (móvil)', act: 300 }] });
    const r = merge(hoja, movil);
    assert.equal(r.personas.find(x => x.id === 'a').nombre, 'Ana (hoja)');
    assert.equal(r.personas.find(x => x.id === 'b').nombre, 'Jon (móvil)');
  });

  test('en empate gana la hoja', () => {
    const r = merge(datos({ personas: [{ id: 'a', nombre: 'hoja', act: 5 }] }), datos({ personas: [{ id: 'a', nombre: 'móvil', act: 5 }] }));
    assert.equal(r.personas[0].nombre, 'hoja');
  });

  test('lo apuntado sin conexión en el móvil no se pierde', () => {
    const r = merge(datos({}), datos({ medicos: [{ id: 'gil', nombre: 'Dr. Gil', act: 1 }] }));
    assert.deepEqual(r.medicos.map(x => x.id), ['gil']);
  });

  test('un borrado más reciente gana a una edición más antigua', () => {
    const ahora = Date.now();
    const r = merge(datos({ visitas: [{ id: 'v', borrado: ahora, act: ahora }] }), datos({ visitas: [{ id: 'v', fecha: '2030-01-01', act: ahora - 1000 }] }), ahora);
    assert.ok(r.visitas[0].borrado);
  });
});

describe('Limpieza de borrados', () => {
  test('los borrados se guardan 30 días y luego se olvidan', () => {
    const ahora = Date.now();
    const o = datos({ visitas: [{ id: 'reciente', borrado: ahora - 29 * DIA }, { id: 'viejo', borrado: ahora - 31 * DIA }, { id: 'vivo' }] });
    prune(o, ahora);
    assert.deepEqual(o.visitas.map(x => x.id), ['reciente', 'vivo']);
  });

  test('las filas sin id se descartan', () => {
    const o = prune(datos({ personas: [{ nombre: 'sin id' }, null, { id: 'ok' }] }));
    assert.deepEqual(o.personas.map(x => x.id), ['ok']);
  });
});

describe('Deshacer', () => {
  const antes = datos({ personas: [{ id: 'a', nombre: 'Ana', act: 1, por: 'Móvil Ana' }] });

  test('vuelve a lo anterior con hora nueva, para que gane al sincronizar', () => {
    const actual = datos({ personas: [{ id: 'a', nombre: 'Anaa', act: 2, por: 'Móvil Ana' }] });
    const r = deshacer(actual, antes, 99, 'Tablet');
    assert.deepEqual(r.personas, [{ id: 'a', nombre: 'Ana', act: 99, por: 'Tablet' }]);
  });

  test('lo creado después se marca como borrado (no desaparece sin más)', () => {
    const actual = datos({ personas: [antes.personas[0], { id: 'b', nombre: 'Nuevo', act: 2 }] });
    const r = deshacer(actual, antes, 99, 'Tablet');
    assert.deepEqual(r.personas[1], { id: 'b', act: 99, por: 'Tablet', borrado: 99 });
  });

  test('lo que no cambió se deja tal cual', () => {
    const r = deshacer(structuredClone(antes), antes, 99, 'Tablet');
    assert.equal(r.personas[0].act, 1);
  });
});
