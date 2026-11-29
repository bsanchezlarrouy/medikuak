import { test, describe, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { C, S } from '../../js/estado.js';
import { esPrivado, live, locked, hayPin, citas } from '../../js/datos.js';
import { pinNuevo, pinOk, pinValido } from '../../js/pin.js';
import { cargar, familia } from './ayuda.js';

const conPin = () => Object.assign(familia(), { ajustes: [{ id: 'pin', valor: 'pbkdf2$1000$c2FsdA==$hash' }] });

describe('Qué es privado', () => {
  beforeEach(() => cargar(familia()));

  test('una persona marcada es privada', () => {
    assert.equal(esPrivado('personas', { privado: true }), true);
    assert.equal(esPrivado('personas', { privado: false }), false);
  });

  test('los episodios de una persona privada son privados', () => {
    assert.equal(esPrivado('episodios', { persona: 'jon' }), true);
    assert.equal(esPrivado('episodios', { persona: 'lucia' }), false);
    assert.equal(esPrivado('episodios', { persona: 'lucia', privado: true }), true);
  });

  test('las citas, pruebas y tareas de un episodio privado son privadas', () => {
    for (const k of ['visitas', 'pruebas', 'med', 'tareas', 'docs']) {
      assert.equal(esPrivado(k, { ep: 'piel' }), true, k);
      assert.equal(esPrivado(k, { ep: 'rodilla' }), false, k);
    }
  });

  test('médicos y redes nunca son privados', () => {
    assert.equal(esPrivado('medicos', { privado: true }), false);
  });
});

describe('Ocultar lo privado en un dispositivo', () => {
  test('sin PIN no se oculta nada', () => {
    cargar(familia());
    assert.equal(hayPin(), false);
    assert.equal(locked(), false);
    assert.equal(live('personas').length, 2);
  });

  test('con PIN, en un dispositivo que oculta, no se ven ni la persona ni sus citas', () => {
    cargar(conPin());
    assert.equal(locked(), true);
    assert.deepEqual(live('personas').map(p => p.nombre), ['Lucía']);
    assert.ok(!citas().some(c => c.p.nombre === 'Jon'));
  });

  test('tras meter el PIN se ve todo durante un rato', () => {
    cargar(conPin());
    S.unlockUntil = Date.now() + 60000;
    assert.equal(locked(), false);
    assert.ok(citas().some(c => c.p.nombre === 'Jon'));
  });

  test('cuando pasa el rato se vuelve a ocultar', () => {
    cargar(conPin());
    S.unlockUntil = Date.now() - 1;
    assert.equal(locked(), true);
  });

  test('en vuestros móviles se puede desactivar el ocultado', () => {
    cargar(conPin());
    C.lock = false;
    assert.equal(locked(), false);
    assert.equal(live('personas').length, 2);
  });
});

describe('PIN', () => {
  test('el PIN correcto se acepta y uno incorrecto no', async () => {
    const guardado = await pinNuevo('1234', 1000);   // pocas iteraciones: solo para que el test vaya rápido
    assert.equal(await pinOk('1234', guardado), true);
    assert.equal(await pinOk('0000', guardado), false);
  });

  test('en la hoja no queda el PIN, solo su hash con sal', async () => {
    const guardado = await pinNuevo('1234', 1000);
    assert.match(guardado, /^pbkdf2\$1000\$[A-Za-z0-9+/=]+\$[A-Za-z0-9+/=]+$/);
    assert.ok(!guardado.includes('1234'));
  });

  test('el mismo PIN da un valor distinto cada vez (sal aleatoria)', async () => {
    assert.notEqual(await pinNuevo('1234', 1000), await pinNuevo('1234', 1000));
  });

  test('un valor guardado vacío o mal formado nunca deja pasar', async () => {
    assert.equal(await pinOk('', ''), false);
    assert.equal(await pinOk('1234', 'basura'), false);
  });

  test('el PIN tiene que tener entre 4 y 8 números', () => {
    assert.equal(pinValido('1234'), true);
    assert.equal(pinValido('12345678'), true);
    assert.equal(pinValido('123'), false);
    assert.equal(pinValido('123456789'), false);
    assert.equal(pinValido('12a4'), false);
  });
});
