import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { TABLAS, KEYS, COLS, range, toRow, fromRow, headerIndex, leerTabla, filasTabla, fromDate, yes, sig } from '../../js/esquema.js';

const visita = { id: 'v1', ep: 'e1', tipo: 'intervencion', med: 'm1', fecha: '2030-03-10', hora: '10:30', estado: 'cita', red: 'qui', lugar: 'Hospital', lugar2: 'Planta 3', vacuna: '', dosis: '', prep: 'Ayunas', dijo: '', fin: '', act: Date.UTC(2026, 10, 1), por: 'Móvil Ana' };

describe('Esquema de la hoja', () => {
  test('cada tabla tiene una pestaña con nombre distinto', () => {
    const nombres = KEYS.map(k => TABLAS[k][0]);
    assert.equal(new Set(nombres).size, nombres.length);
  });

  test('las columnas son id, los campos, Actualizado, Por y Borrado', () => {
    const c = COLS('personas');
    assert.deepEqual(c, ['id', 'Nombre', 'Color', 'Privado', 'Actualizado', 'Por', 'Borrado']);
  });

  test('el rango cubre todas las columnas de la pestaña', () => {
    assert.equal(range('personas'), 'Familia!A1:G');
    assert.equal(range('personas', 5), 'Familia!A1:G5');
  });
});

describe('Fila ↔ registro', () => {
  test('una visita sale igual después de ir y volver de la hoja', () => {
    const fila = toRow('visitas', visita);
    assert.deepEqual(fromRow('visitas', fila), visita);
  });

  test('sí/no y números se escriben de forma legible', () => {
    const fila = toRow('personas', { id: 'p', nombre: 'Lucía', h: 3, privado: true, act: 0, por: '' });
    assert.deepEqual(fila.slice(0, 4), ['p', 'Lucía', 3, 'sí']);
    assert.equal(fromRow('personas', fila).privado, true);
  });

  test('un borrado solo guarda id, fecha, móvil y «sí»', () => {
    const fila = toRow('visitas', { id: 'v1', act: 1000, por: 'Tablet', borrado: 1000 });
    assert.equal(fila[0], 'v1');
    assert.equal(fila.at(-1), 'sí');
    assert.ok(fila.slice(1, -3).every(c => c === ''), 'los datos de salud no se quedan en la hoja');
    assert.deepEqual(fromRow('visitas', fila), { id: 'v1', act: 1000, por: 'Tablet', borrado: 1000 });
  });

  test('las filas vacías y la cabecera no son registros', () => {
    assert.equal(fromRow('visitas', []), null);
    assert.equal(fromRow('visitas', COLS('visitas')), null);
  });

  test('una fecha editada a mano en Sheets (número de serie) se entiende', () => {
    assert.equal(fromDate(47187), '2029-03-10');
    assert.equal(fromDate('2030-03-10'), '2030-03-10');
  });

  test('«sí» se reconoce aunque se escriba a mano de varias formas', () => {
    for (const v of ['sí', 'si', 'SÍ', 'x', '1', 'TRUE', true, ' verdadero ']) assert.equal(yes(v), true, String(v));
    for (const v of ['', 'no', '0', null, undefined, false]) assert.equal(yes(v), false, String(v));
  });
});

describe('Hojas de versiones anteriores', () => {
  test('las columnas se buscan por título: una hoja sin «Tipo» ni «Preparación» se sigue leyendo', () => {
    const cab = COLS('visitas').filter(c => c !== 'Tipo' && c !== 'Preparación');
    const fila = cab.map(c => ({ id: 'v1', 'Episodio (id)': 'e1', Fecha: '2030-03-10', Hora: '10:30', Estado: 'cita', Lugar: 'Hospital' }[c] ?? ''));
    const [v] = leerTabla('visitas', [cab, fila]);
    assert.equal(v.fecha, '2030-03-10');
    assert.equal(v.hora, '10:30');
    assert.equal(v.lugar, 'Hospital');
    assert.equal(v.tipo, '');
    assert.equal(v.prep, '');
  });

  test('una columna que falta da -1 en el índice', () => {
    const idx = headerIndex('visitas', ['id', 'Fecha']);
    assert.equal(idx[0], 0);
    assert.equal(idx[COLS('visitas').indexOf('Fecha')], 1);
    assert.equal(idx[COLS('visitas').indexOf('Hora')], -1);
  });
});

describe('Leer y escribir pestañas', () => {
  test('si un id está repetido, se queda la versión más reciente', () => {
    const vieja = toRow('personas', { id: 'p', nombre: 'Lucia', h: 1, act: 1000, por: '' });
    const nueva = toRow('personas', { id: 'p', nombre: 'Lucía', h: 1, act: 2000, por: '' });
    assert.equal(leerTabla('personas', [COLS('personas'), nueva, vieja])[0].nombre, 'Lucía');
  });

  test('al escribir menos filas que antes, se tapan las sobrantes con blancos', () => {
    const { rows, n } = filasTabla('personas', [{ id: 'p', nombre: 'Lucía', act: 1 }], 5);
    assert.equal(n, 2);
    assert.equal(rows.length, 5);
    assert.ok(rows.slice(2).every(r => r.every(c => c === '')));
  });

  test('los borrados van al final', () => {
    const { rows } = filasTabla('personas', [{ id: 'b', borrado: 1, act: 1 }, { id: 'a', nombre: 'Ana', act: 1 }]);
    assert.deepEqual(rows.slice(1).map(r => r[0]), ['a', 'b']);
  });

  test('la firma no depende del orden: sirve para saber si hay que subir algo', () => {
    const a = [{ id: '1', nombre: 'A', act: 1 }, { id: '2', nombre: 'B', act: 1 }];
    assert.equal(sig('personas', a), sig('personas', a.slice().reverse()));
    assert.notEqual(sig('personas', a), sig('personas', [a[0]]));
  });
});
