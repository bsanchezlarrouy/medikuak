/* Datos de ejemplo para los tests: una familia pequeña con lo justo para cada caso. */

import { empty } from '../../js/esquema.js';
import { D, C, S, setDatos } from '../../js/estado.js';
import { iso } from '../../js/fechas.js';

export const haceDias = dias => iso(-dias);
export const dentroDe = dias => iso(dias);

/** Deja el estado como recién abierta la app y carga los datos dados. */
export function cargar(datos = {}) {
  setDatos(Object.assign(empty(), structuredClone(datos)));
  Object.assign(C, { device: 'Móvil de prueba', sheetId: '', lector: false, pend: 0, lock: true });
  Object.assign(S, { pf: '', unlockUntil: 0, sheets: [] });
  return D;
}

/** Lucía (con un episodio de rodilla) y Jon (privado, con un episodio de dermatología). */
export function familia() {
  return {
    personas: [
      { id: 'lucia', nombre: 'Lucía', h: 1, act: 1 },
      { id: 'jon', nombre: 'Jon', h: 2, privado: true, act: 1 }
    ],
    medicos: [{ id: 'ruiz', nombre: 'Dra. Ruiz', esp: 'Traumatología', tel: '944 000 000', act: 1 }],
    episodios: [
      { id: 'rodilla', persona: 'lucia', titulo: 'Dolor de rodilla', estado: 'abierto', ini: haceDias(30), act: 1 },
      { id: 'piel', persona: 'jon', titulo: 'Dermatitis', estado: 'abierto', ini: haceDias(10), act: 1 }
    ],
    visitas: [
      { id: 'v1', ep: 'rodilla', tipo: '', med: 'ruiz', fecha: dentroDe(5), hora: '10:30', estado: 'cita', lugar: 'Hospital Quirónsalud', lugar2: 'Planta 3, consulta 14', act: 1 },
      { id: 'v2', ep: 'piel', tipo: '', med: '', fecha: dentroDe(2), hora: '09:00', estado: 'cita', act: 1 }
    ],
    pruebas: [
      { id: 'p1', ep: 'rodilla', tipo: '', nombre: 'Resonancia', estado: 'citada', fecha: dentroDe(5), hora: '08:00', act: 1 }
    ]
  };
}
