/* Reglas de los formularios. Cada función recibe la ficha s (con su borrador s.d)
   y devuelve el mensaje de error a enseñar, o '' si se puede guardar. Sin estado: se prueba en Node. */

import { T } from './util.js';
import { HOY } from './fechas.js';
import { esEnlaceDrive } from './enlaces.js';
import { tipoOk, MAX_MB } from './informes.js';

/** Hay episodio: fijo, uno elegido o el nombre del nuevo. */
const episodioOk = s => !!(s.ep || (s.d.persona && (s.d.ep !== '__new' || T(s.d.epNuevo))));
const SIN_EPISODIO = 'Escribe el nombre del episodio nuevo';
const medicoNuevoSinNombre = (d, n) => d[n] === '__new' && !T(d.mNombre);

export const VALIDAR = {
  'form-visita'(s) {
    const d = s.d;
    if (!episodioOk(s)) return SIN_EPISODIO;
    if (medicoNuevoSinNombre(d, 'med')) return 'Escribe el nombre del médico';
    if (d.tipo === 'vacuna' && !T(d.vacuna)) return 'Escribe qué vacuna es';
    if (d.tipo !== 'urgencias' && d.tipo !== 'vacuna' && !d.med) return 'Elige el médico';
    if (d.tipo === 'urgencias' && d.fecha > HOY) return 'Las urgencias se apuntan cuando ya han pasado';
    if (!d.fecha) return 'Pon la fecha';
    if (d.estado === 'cita' && !d.hora) return 'Pon la hora de la cita';
    if (d.estado === 'cita' && d.fecha < HOY) return 'Una cita futura no puede tener fecha pasada';
    return '';
  },
  'form-prueba'(s) {
    const d = s.d;
    if (!episodioOk(s)) return SIN_EPISODIO;
    if (!T(d.nombre) && d.tipo !== 'analitica') return 'Escribe qué prueba es';
    if (d.estado === 'citada' && !d.fecha) return 'Pon la fecha de la cita';
    return '';
  },
  /** La ficha de una prueba ya creada. estado = el de la prueba guardada. */
  pruebas(s, estado) { return estado === 'citada' && !s.d.fecha ? 'Pon la fecha de la cita' : ''; },
  'form-tarea'(s) {
    if (!episodioOk(s)) return SIN_EPISODIO;
    if (!T(s.d.texto)) return 'Escribe la tarea';
    if (medicoNuevoSinNombre(s.d, 'med')) return 'Escribe el nombre del médico';
    return '';
  },
  'form-med'(s) {
    if (!s.id && !episodioOk(s)) return SIN_EPISODIO;
    if (!T(s.d.farmaco)) return 'Escribe el medicamento';
    if (medicoNuevoSinNombre(s.d, 'medico')) return 'Escribe el nombre del médico';
    return '';
  },
  /** Informe: con un archivo para subir (foto o PDF) o con un enlace de Drive (modo 'enlace'). */
  'form-doc'(s) {
    const d = s.d, a = d.archivo;
    if (!episodioOk(s)) return SIN_EPISODIO;
    if (!T(d.titulo)) return 'Pon un nombre al informe';
    if (d.modo === 'enlace') return esEnlaceDrive(d.url) ? '' : 'Pega un enlace de Google Drive (empieza por https://drive.google.com/)';
    if (s.subido) return '';
    if (!a) return 'Haz una foto o elige el archivo del informe';
    if (!tipoOk(a.type)) return 'El informe tiene que ser un PDF o una foto';
    if (a.size > MAX_MB * 1e6) return `El archivo pesa más de ${MAX_MB} MB`;
    return '';
  },
  'form-episodio'(s) {
    if (!s.d.persona) return 'Primero añade a alguien de la familia';
    if (!T(s.d.titulo)) return 'Pon un nombre al episodio';
    return '';
  },
  'form-medico'(s) { return !T(s.d.nombre) || !T(s.d.esp) ? 'Pon nombre y especialidad' : ''; },
  'form-persona'(s) { return !T(s.d.nombre) ? 'Escribe el nombre' : ''; },
  'form-red'(s) { return !T(s.d.nombre) ? 'Escribe el nombre' : ''; }
};

/** Mensaje de error de la ficha s, o ''. */
export const validar = (s, ...extra) => (VALIDAR[s.t] ? VALIDAR[s.t](s, ...extra) : '');
