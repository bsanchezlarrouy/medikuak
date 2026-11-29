import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { iso, HOY, YEAR, rel, cuando, hace, fshort, fdate, minutos, aLunes, dt } from '../../js/fechas.js';

describe('Fechas', () => {
  test('iso(0) es hoy y tiene formato AAAA-MM-DD', () => {
    assert.equal(iso(0), HOY);
    assert.match(HOY, /^\d{4}-\d{2}-\d{2}$/);
  });

  test('rel dice hoy, mañana, ayer o cuántos días', () => {
    assert.equal(rel(iso(0)), 'hoy');
    assert.equal(rel(iso(1)), 'mañana');
    assert.equal(rel(iso(-1)), 'ayer');
    assert.equal(rel(iso(4)), 'en 4 días');
    assert.equal(rel(iso(-3)), 'hace 3 días');
  });

  test('cuando agrupa lo lejano en semanas y meses', () => {
    assert.equal(cuando(iso(0)), 'Hoy');
    assert.equal(cuando(iso(3)), 'En 3 días');
    assert.equal(cuando(iso(9)), 'La semana que viene');
    assert.equal(cuando(iso(21)), 'En 3 semanas');
    assert.equal(cuando(iso(90)), 'En 3 meses');
  });

  test('hace cuenta el tiempo desde un instante', () => {
    const ahora = Date.now();
    assert.equal(hace(ahora - 2000, ahora), 'ahora mismo');
    assert.equal(hace(ahora - 30000, ahora), 'hace 30 s');
    assert.equal(hace(ahora - 5 * 60000, ahora), 'hace 5 min');
    assert.equal(hace(ahora - 3 * 3600000, ahora), 'hace 3 h');
  });

  test('fshort solo pone el año si no es el actual', () => {
    assert.equal(fshort(`${YEAR}-03-05`), '5 mar');
    assert.equal(fshort('2031-03-05'), '5 mar 2031');
    assert.equal(fshort(''), '');
  });

  test('fdate pone el día de la semana', () => {
    assert.equal(fdate('2030-03-11'), 'lun 11 mar');
  });

  test('minutos convierte la hora y no se inventa una si falta', () => {
    assert.equal(minutos('10:30'), 630);
    assert.equal(minutos('8:05'), 485);
    assert.equal(minutos(''), null);
    assert.equal(minutos(undefined), null);
  });

  test('aLunes lleva al lunes de esta semana', () => {
    assert.equal(dt(iso(aLunes())).getDay(), 1);
    assert.ok(aLunes() <= 0 && aLunes() > -7);
  });
});
