import { test, describe, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { D } from '../../js/estado.js';
import { ingresados, vTitulo } from '../../js/datos.js';
import { validar } from '../../js/validacion.js';
import { saveForm, nombreDelInforme } from '../../js/guardar.js';
import { queInforme } from '../../js/informes.js';
import { estancia } from '../../js/ui/fichas.js';
import { HOY, YEAR } from '../../js/fechas.js';
import { cargar, familia, haceDias, dentroDe } from './ayuda.js';

const ingreso = (d = {}, s = {}) => Object.assign({ t: 'form-visita', ep: 'rodilla', d: Object.assign({ tipo: 'ingreso', estado: 'hecha', med: '', fecha: haceDias(4), hora: '', fin: '', lugar: 'Hospital de Cruces', lugar2: 'Planta 5, hab. 512' }, d) }, s);

describe('Validar un ingreso', () => {
  test('no necesita médico ni hora', () => assert.equal(validar(ingreso()), ''));
  test('un ingreso programado tampoco necesita hora', () => assert.equal(validar(ingreso({ estado: 'cita', fecha: dentroDe(3) })), ''));
  test('el alta no puede ser antes del ingreso', () => assert.equal(validar(ingreso({ fin: haceDias(6) })), 'El alta no puede ser antes del ingreso'));
  test('el alta no puede ser futura', () => assert.equal(validar(ingreso({ fin: dentroDe(1) })), 'La fecha de alta no puede ser futura'));
  test('si ya está ingresado, el ingreso no puede ser futuro', () => assert.equal(validar(ingreso({ fecha: dentroDe(1) })), 'Si ya está ingresado, la fecha de ingreso no puede ser futura'));
  test('el informe adjunto tiene que ser PDF o foto', () => {
    assert.equal(validar(ingreso({ fin: HOY, archivo: { name: 'a.zip', type: 'application/zip', size: 10 } })), 'El informe tiene que ser un PDF o una foto');
  });
});

describe('Ingresos en curso', () => {
  beforeEach(() => cargar(familia()));

  test('salen los que ya empezaron y no tienen alta', () => {
    D.visitas.push({ id: 'i1', ep: 'rodilla', tipo: 'ingreso', estado: 'hecha', fecha: haceDias(2), fin: '', act: 1 },
      { id: 'i2', ep: 'rodilla', tipo: 'ingreso', estado: 'hecha', fecha: haceDias(9), fin: haceDias(5), act: 1 },
      { id: 'i3', ep: 'rodilla', tipo: 'ingreso', estado: 'cita', fecha: dentroDe(7), fin: '', act: 1 });
    assert.deepEqual(ingresados().map(v => v.id), ['i1']);
  });

  test('el título lleva el hospital', () => {
    assert.equal(vTitulo({ tipo: 'ingreso', lugar: 'Hospital de Cruces' }), 'Ingreso · Hospital de Cruces');
  });

  test('la estancia dice cuántos días o que sigue ingresado', () => {
    assert.equal(estancia({ fecha: `${YEAR}-12-03`, fin: `${YEAR}-12-07` }), 'Del 3 dic al 7 dic (4 días)');
    assert.equal(estancia({ fecha: `${YEAR}-12-03`, fin: `${YEAR}-12-03` }), 'Del 3 dic al 3 dic (el mismo día)');
    assert.match(estancia({ fecha: haceDias(2), fin: '' }), /sigue ingresado \(hace 2 días\)$/);
  });
});

describe('Informe de alta', () => {
  beforeEach(() => cargar(familia()));

  test('se nombra con la fecha de alta, el episodio y «Informe de alta»', () => {
    assert.equal(nombreDelInforme(ingreso({ fin: haceDias(1) })), `${haceDias(1)} Dolor de rodilla - Informe de alta`);
  });

  test('el de urgencias se nombra «Alta de urgencias»', () => {
    assert.equal(nombreDelInforme({ t: 'form-visita', ep: 'rodilla', d: { tipo: 'urgencias', fecha: HOY } }), `${HOY} Dolor de rodilla - Alta de urgencias`);
  });

  test('cada tipo de visita tiene su nombre de informe', () => {
    assert.equal(queInforme({ tipo: '' }, 'Traumatología'), 'Consulta Traumatología');
    assert.equal(queInforme({ tipo: 'intervencion' }), 'Informe de la intervención');
  });

  test('al dar el alta con el informe subido, queda guardado en la visita', () => {
    D.visitas.push({ id: 'i1', ep: 'rodilla', tipo: 'ingreso', estado: 'hecha', fecha: haceDias(4), fin: '', act: 1 });
    const s = ingreso({ fin: HOY, archivo: { name: 'alta.pdf', type: 'application/pdf', size: 1000 } }, { id: 'i1', subido: 'https://drive.google.com/file/d/alta/view' });
    assert.equal(saveForm(s), true);
    assert.equal(D.visitas.find(v => v.id === 'i1').fin, HOY);
    const doc = D.docs.at(-1);
    assert.deepEqual([doc.vis, doc.ep, doc.fecha, doc.titulo, doc.url], ['i1', 'rodilla', HOY, `${HOY} Dolor de rodilla - Informe de alta`, 'https://drive.google.com/file/d/alta/view']);
  });

  test('sin archivo, el alta se guarda sin informe', () => {
    D.visitas.push({ id: 'i1', ep: 'rodilla', tipo: 'ingreso', estado: 'hecha', fecha: haceDias(4), fin: '', act: 1 });
    saveForm(ingreso({ fin: HOY }, { id: 'i1' }));
    assert.equal(D.docs.length, 0);
  });
});
