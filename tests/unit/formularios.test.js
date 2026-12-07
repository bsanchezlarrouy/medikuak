import { test, describe, beforeEach, after } from 'node:test';
import assert from 'node:assert/strict';
import { D, C, ui } from '../../js/estado.js';
import { validar } from '../../js/validacion.js';
import { saveForm } from '../../js/guardar.js';
import { write } from '../../js/acciones.js';
import { HOY } from '../../js/fechas.js';
import { cargar, familia, dentroDe, haceDias } from './ayuda.js';

const cita = (d = {}) => ({ t: 'form-visita', d: Object.assign({ persona: 'lucia', ep: 'rodilla', med: 'ruiz', tipo: '', estado: 'cita', fecha: dentroDe(3), hora: '10:00' }, d) });

describe('Validar una cita o consulta', () => {
  test('una cita completa se puede guardar', () => assert.equal(validar(cita()), ''));
  test('una cita futura necesita hora', () => assert.equal(validar(cita({ hora: '' })), 'Pon la hora de la cita'));
  test('una cita futura no puede tener fecha pasada', () => assert.equal(validar(cita({ fecha: haceDias(1) })), 'Una cita futura no puede tener fecha pasada'));
  test('una consulta necesita médico', () => assert.equal(validar(cita({ med: '' })), 'Elige el médico'));
  test('unas urgencias no necesitan médico, pero no pueden ser futuras', () => {
    assert.equal(validar(cita({ tipo: 'urgencias', med: '', estado: 'hecha', fecha: HOY, hora: '' })), '');
    assert.equal(validar(cita({ tipo: 'urgencias', med: '', estado: 'hecha', fecha: dentroDe(1) })), 'Las urgencias se apuntan cuando ya han pasado');
  });
  test('una vacuna necesita saber qué vacuna es', () => assert.equal(validar(cita({ tipo: 'vacuna', med: '', vacuna: '' })), 'Escribe qué vacuna es'));
  test('un episodio nuevo necesita nombre', () => assert.equal(validar(cita({ ep: '__new', epNuevo: '  ' })), 'Escribe el nombre del episodio nuevo'));
  test('un médico nuevo necesita nombre', () => assert.equal(validar(cita({ med: '__new', mNombre: '' })), 'Escribe el nombre del médico'));
});

describe('Validar otros formularios', () => {
  test('una analítica puede no tener nombre; una prueba, no', () => {
    const p = d => ({ t: 'form-prueba', d: Object.assign({ persona: 'lucia', ep: 'rodilla', estado: 'pedida' }, d) });
    assert.equal(validar(p({ tipo: 'analitica', nombre: '' })), '');
    assert.equal(validar(p({ tipo: '', nombre: '' })), 'Escribe qué prueba es');
  });
  test('un informe que ya está en Drive tiene que ser un enlace de Drive', () => {
    const s = { t: 'form-doc', ep: 'rodilla', d: { modo: 'enlace', titulo: 'Informe', url: 'https://example.com' } };
    assert.match(validar(s), /enlace de Google Drive/);
  });
  test('un médico necesita nombre y especialidad', () => {
    assert.equal(validar({ t: 'form-medico', d: { nombre: 'Dr. Gil' } }), 'Pon nombre y especialidad');
  });
});

describe('Guardar', () => {
  const avisos = [];
  beforeEach(() => { cargar(familia()); avisos.length = 0; ui.toast = msg => avisos.push(msg); });
  after(() => { ui.toast = () => {}; });

  test('al guardar una consulta se crean las pruebas, el medicamento y las tareas que salen de ella', () => {
    const s = cita({ estado: 'hecha', fecha: HOY, hora: '', dijo: 'Menisco', pruebas: 'Resonancia\nRadiografía', farmaco: 'Ibuprofeno', pauta: '1 cada 8 h', tareas: 'Pedir cita en 3 meses\nLlevar el volante' });
    assert.equal(saveForm(s), true);
    const v = D.visitas.at(-1);
    assert.equal(v.dijo, 'Menisco');
    assert.deepEqual(D.pruebas.filter(x => x.vis === v.id).map(x => x.nombre), ['Resonancia', 'Radiografía']);
    assert.equal(D.med.find(x => x.vis === v.id).farmaco, 'Ibuprofeno');
    const tareas = D.tareas.filter(x => x.vis === v.id);
    assert.deepEqual(tareas.map(t => t.tipo), ['cita', ''], '«Pedir cita…» se reconoce como tarea de cita');
    assert.deepEqual(avisos, ['Consulta guardada']);
  });

  test('con un error no se guarda nada y el error se enseña en la ficha', () => {
    const s = cita({ hora: '' }), n = D.visitas.length;
    assert.equal(saveForm(s), false);
    assert.equal(s.err, 'Pon la hora de la cita');
    assert.equal(D.visitas.length, n);
  });

  test('apuntar la cita de una tarea «Pedir cita» cierra la tarea', () => {
    D.tareas.push({ id: 't1', ep: 'rodilla', texto: 'Pedir cita', tipo: 'cita', hecha: false, act: 1 });
    saveForm(Object.assign(cita(), { fromTask: 't1' }));
    const t = D.tareas.find(x => x.id === 't1');
    assert.equal(t.hecha, true);
    assert.equal(t.cita, D.visitas.at(-1).id);
  });

  test('cada cambio queda firmado con este dispositivo', () => {
    saveForm({ t: 'form-persona', d: { nombre: 'Ane' } });
    assert.equal(D.personas.at(-1).por, 'Móvil de prueba');
    assert.ok(D.personas.at(-1).act > 1);
  });
});

describe('Cambiar y deshacer', () => {
  beforeEach(() => cargar(familia()));

  test('deshacer devuelve el registro como estaba', () => {
    let deshacer;
    ui.toast = (msg, undo) => { if (undo) deshacer = undo; };
    const p = D.personas[0];
    write(() => { p.nombre = 'Otro nombre'; }, 'Cambiado');
    assert.equal(D.personas[0].nombre, 'Otro nombre');
    deshacer();
    assert.equal(D.personas[0].nombre, 'Lucía');
    ui.toast = () => {};
  });

  test('con una cuenta Lector no se cambia nada', () => {
    C.lector = true;
    let llamado = false;
    assert.equal(write(() => { llamado = true; }, 'x'), false);
    assert.equal(llamado, false);
  });
});
