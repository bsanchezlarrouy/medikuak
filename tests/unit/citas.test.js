import { test, describe, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { D } from '../../js/estado.js';
import { citas, vTitulo, esCita, usados } from '../../js/datos.js';
import { gcal, direccion, esEnlaceDrive } from '../../js/enlaces.js';
import { cargar, familia, dentroDe } from './ayuda.js';

describe('Lista de citas', () => {
  beforeEach(() => cargar(familia()));

  test('junta visitas con cita y pruebas citadas, por fecha y hora', () => {
    assert.deepEqual(citas().map(c => c.id), ['v2', 'p1', 'v1']);
  });

  test('cada cita lleva su lugar, su detalle y quién va', () => {
    const c = citas().find(x => x.id === 'v1');
    assert.equal(c.p.nombre, 'Lucía');
    assert.equal(c.lugar, 'Hospital Quirónsalud');
    assert.equal(c.lugar2, 'Planta 3, consulta 14');
    assert.equal(c.titulo, 'Traumatología · Dra. Ruiz');
  });

  test('las visitas ya hechas y lo borrado no son citas', () => {
    D.visitas.find(v => v.id === 'v1').estado = 'hecha';
    D.pruebas[0].borrado = Date.now();
    assert.deepEqual(citas().map(c => c.id), ['v2']);
  });

  test('una prueba citada sin fecha no sale en el calendario', () => {
    D.pruebas[0].fecha = '';
    assert.ok(!citas().some(c => c.id === 'p1'));
  });

  test('los lugares usados se sugieren sin repetir, sea cual sea el médico', () => {
    D.pruebas[0].lugar = 'Hospital Quirónsalud';
    D.visitas[1].lugar = 'Hospital de Cruces';
    assert.deepEqual(usados('lugar'), ['Hospital de Cruces', 'Hospital Quirónsalud']);
  });
});

describe('Título de una visita', () => {
  beforeEach(() => cargar(familia()));

  test('una consulta se llama por la especialidad y el médico', () => {
    assert.equal(vTitulo({ med: 'ruiz' }), 'Traumatología · Dra. Ruiz');
  });
  test('unas urgencias se llaman por el hospital', () => {
    assert.equal(vTitulo({ tipo: 'urgencias', lugar: 'Hospital de Cruces' }), 'Urgencias · Hospital de Cruces');
  });
  test('una vacuna lleva el nombre y la dosis', () => {
    assert.equal(vTitulo({ tipo: 'vacuna', vacuna: 'Gripe', dosis: 'anual' }), 'Vacuna · Gripe (anual)');
  });
});

describe('Tareas de pedir cita', () => {
  test('«Pedir cita…» y «Pedir revisión…» son tareas de cita', () => {
    assert.equal(esCita('Pedir cita para la resonancia'), true);
    assert.equal(esCita('pedir una cita con dermatología'), true);
    assert.equal(esCita('Pedir revisión en 3 meses'), true);
    assert.equal(esCita('Recoger el informe'), false);
  });
});

describe('Añadir a Google Calendar', () => {
  const cita = { p: { nombre: 'Lucía' }, tipo: 'Consulta', titulo: 'Traumatología · Dra. Ruiz', fecha: '2030-03-10', hora: '10:30', lugar: 'Hospital Quirónsalud', lugar2: 'Planta 3, consulta 14' };
  const q = c => new URL(gcal(c)).searchParams;

  test('el evento dura una hora y va en hora de Madrid', () => {
    assert.equal(q(cita).get('dates'), '20300310T103000/20300310T113000');
    assert.equal(q(cita).get('ctz'), 'Europe/Madrid');
  });

  test('la dirección incluye el detalle (pabellón, planta…)', () => {
    assert.equal(q(cita).get('location'), 'Hospital Quirónsalud, Planta 3, consulta 14');
    assert.equal(direccion({ lugar: 'Hospital' }), 'Hospital');
    assert.equal(q({ ...cita, lugar: '', lugar2: '' }).get('location'), null);
  });

  test('el título lleva la persona y, si no es una consulta, el tipo', () => {
    assert.equal(q(cita).get('text'), 'Lucía · Traumatología · Dra. Ruiz');
    assert.equal(q({ ...cita, tipo: 'Intervención' }).get('text'), 'Lucía · Intervención · Traumatología · Dra. Ruiz');
  });

  test('una cita a última hora no pasa al día siguiente', () => {
    assert.equal(q({ ...cita, hora: '23:30' }).get('dates'), '20300310T233000/20300310T235900');
  });

  test('sin hora se pone a las 9', () => {
    assert.equal(q({ ...cita, hora: '' }).get('dates'), '20300310T090000/20300310T100000');
  });
});

describe('Informes', () => {
  test('solo se aceptan enlaces de Google Drive', () => {
    assert.equal(esEnlaceDrive('https://drive.google.com/file/d/abc'), true);
    assert.equal(esEnlaceDrive('https://docs.google.com/document/d/abc'), true);
    assert.equal(esEnlaceDrive('http://drive.google.com/file/d/abc'), false);
    assert.equal(esEnlaceDrive('https://example.com/informe.pdf'), false);
  });
});

// para que el test de citas no dependa del día en que se ejecute
test('los datos de ejemplo tienen las citas en el futuro', () => {
  cargar(familia());
  assert.ok(citas().every(c => c.fecha >= dentroDe(0)));
});
