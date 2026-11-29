/* Estado compartido de la app. Los objetos se exportan una vez y se modifican en su sitio
   (nunca se reasignan), así todos los módulos ven siempre los mismos.

   D     datos: una lista de registros por tabla (copia local de la hoja)
   C     ajustes de este dispositivo que se guardan: nombre, hoja, si es lector, cambios por enviar…
   auth  sesión de Google: token, caducidad, correo y nombre
   S     estado de la pantalla, que no se guarda
   ui    funciones de pintar; las pone main.js para que la lógica no dependa de las vistas */

import { empty, KEYS } from './esquema.js';
import { jget, jset } from './configuracion.js';
import { guardarCopia } from './almacen.js';

export const D = empty();
export const C = Object.assign({ device: '', sheetId: '', lector: false, pend: 0, lock: true }, jget('config') || {});
export const auth = Object.assign({}, jget('google') || {});

export const S = {
  tab: 'inicio', pf: '', q: '', planW: 0, closed: false, confirm: '',
  sheets: [], anim: -1, toast: null, tt: null,
  syncing: false, last: 0, err: '', errSt: 0, sheetState: '', busy: '', found: null,
  unlockUntil: 0
};

export const ui = {
  render() {}, renderTop() {}, renderOv() {}, renderSheets() {},
  toast(msg, undo) {}
};

/** Sustituye todos los datos manteniendo el mismo objeto D. */
export function setDatos(nuevo) {
  for (const k of KEYS) D[k] = (nuevo && nuevo[k]) || [];
}

/** Sustituye la sesión de Google (null para vaciarla) y la guarda. */
export function setAuth(nueva) {
  for (const k of Object.keys(auth)) delete auth[k];
  if (nueva) Object.assign(auth, nueva);
  jset('google', nueva ? auth : null);
}
export const saveAuth = () => jset('google', auth);

export const saveC = () => jset('config', C);

let saveT = null;
/** Guarda ajustes ya y los datos un instante después (agrupa varios cambios seguidos). */
export function save() {
  saveC(); clearTimeout(saveT);
  saveT = setTimeout(async () => { if (!(await guardarCopia(D))) ui.toast('No se ha podido guardar en el móvil.'); }, 150);
}

/** Marca un registro como cambiado ahora desde este dispositivo. */
export const stamp = o => Object.assign(o, { act: Date.now(), por: C.device });
