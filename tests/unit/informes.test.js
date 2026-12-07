import { test, describe, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { D } from '../../js/estado.js';
import { nombreInforme, limpiar, extension, tipoOk, tamano } from '../../js/informes.js';
import { validar } from '../../js/validacion.js';
import { initDraft, saveForm } from '../../js/guardar.js';
import { HOY } from '../../js/fechas.js';
import { cargar, familia, haceDias } from './ayuda.js';

describe('Nombre propuesto para el informe', () => {
  test('lleva la fecha, el episodio y la prueba', () => {
    assert.equal(nombreInforme({ fecha: '2026-12-07', episodio: 'Dolor de rodilla', prueba: 'Resonancia' }), '2026-12-07 Dolor de rodilla - Resonancia');
  });

  test('sin prueba se llama «Informe»', () => {
    assert.equal(nombreInforme({ fecha: '2026-12-07', episodio: 'Dolor de rodilla' }), '2026-12-07 Dolor de rodilla - Informe');
  });

  test('empieza por la fecha para que en Drive salgan ordenados', () => {
    assert.match(nombreInforme({ fecha: '2026-01-31', episodio: 'X', prueba: 'Y' }), /^2026-01-31 /);
  });

  test('se quitan los caracteres que dan problemas en un nombre de archivo', () => {
    assert.equal(limpiar('Rodilla/tobillo: RX "AP"?'), 'Rodilla tobillo RX AP');
    assert.equal(nombreInforme({ fecha: '2026-12-07', episodio: 'Rodilla/tobillo', prueba: 'RX: AP' }), '2026-12-07 Rodilla tobillo - RX AP');
  });

  test('la extensión sale del archivo elegido o, si no la trae, de su tipo', () => {
    assert.equal(extension('IMG_0042.JPG', 'image/jpeg'), '.jpg');
    assert.equal(extension('escaneo.pdf', 'application/pdf'), '.pdf');
    assert.equal(extension('foto', 'image/jpeg'), '.jpg');
    assert.equal(extension('raro', 'application/x-cosa'), '');
  });

  test('se aceptan PDF y fotos, nada más', () => {
    assert.equal(tipoOk('application/pdf'), true);
    assert.equal(tipoOk('image/heic'), true);
    assert.equal(tipoOk('application/zip'), false);
    assert.equal(tipoOk(''), false);
  });

  test('el tamaño se enseña en KB o MB', () => {
    assert.equal(tamano(850000), '850 KB');
    assert.equal(tamano(2400000), '2,4 MB');
  });
});

describe('Formulario de informe', () => {
  beforeEach(() => cargar(Object.assign(familia(), {
    pruebas: [{ id: 'p1', ep: 'rodilla', nombre: 'Resonancia', estado: 'hecha', fecha: haceDias(3), act: 1 }]
  })));
  const archivo = (o = {}) => Object.assign({ name: 'escaneo.pdf', type: 'application/pdf', size: 300000 }, o);
  const informe = (d = {}, s = {}) => Object.assign({ t: 'form-doc', ep: 'rodilla', d: Object.assign({ modo: 'subir', titulo: 'Informe' }, d) }, s);

  test('abierto desde una prueba ya hecha, propone esa prueba y su fecha', () => {
    const d = initDraft({ t: 'form-doc', ep: 'rodilla', prueba: 'p1' });
    assert.deepEqual(d, { modo: 'subir', prueba: 'p1', fecha: haceDias(3) });
  });

  test('abierto sin prueba, la fecha es hoy', () => {
    assert.equal(initDraft({ t: 'form-doc', ep: 'rodilla' }).fecha, HOY);
  });

  test('para subir hace falta elegir un archivo', () => {
    assert.equal(validar(informe()), 'Haz una foto o elige el archivo del informe');
    assert.equal(validar(informe({ archivo: archivo() })), '');
  });

  test('no se suben archivos que no sean PDF o foto, ni muy grandes', () => {
    assert.equal(validar(informe({ archivo: archivo({ type: 'application/zip' }) })), 'El informe tiene que ser un PDF o una foto');
    assert.equal(validar(informe({ archivo: archivo({ size: 60e6 }) })), 'El archivo pesa más de 50 MB');
  });

  test('el informe subido queda enlazado a su episodio y a su prueba', () => {
    const s = informe({ archivo: archivo(), prueba: 'p1', fecha: haceDias(3), titulo: 'Resonancia rodilla' }, { subido: 'https://drive.google.com/file/d/abc/view' });
    assert.equal(saveForm(s), true);
    const doc = D.docs.at(-1);
    assert.deepEqual([doc.ep, doc.prueba, doc.fecha, doc.titulo, doc.url], ['rodilla', 'p1', haceDias(3), 'Resonancia rodilla', 'https://drive.google.com/file/d/abc/view']);
  });
});
