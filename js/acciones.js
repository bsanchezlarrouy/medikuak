/* Cambiar datos: todo cambio pasa por write(), que guarda, pinta, avisa con «Deshacer» y sincroniza. */

import { D, C, S, ui, save, setDatos } from './estado.js';
import { deshacer } from './fusion.js';
import { raw, esPrivado } from './datos.js';
import { scheduleSync } from './sync.js';

export const LECTOR = 'Solo lectura: tu cuenta es Lector en esta hoja.';

/** Aplica fn (que cambia D). Devuelve false si esta cuenta es Lector. */
export function write(fn, msg) {
  if (C.lector) { ui.toast(LECTOR); return false; }
  const antes = structuredClone(D);
  fn(); C.pend++; save(); ui.render();
  ui.toast(msg, () => { undoTo(antes); ui.toast('Cambio deshecho'); });
  scheduleSync(); return true;
}

/** Vuelve a como estaba antes, con hora nueva para que gane al sincronizar. */
export function undoTo(antes) {
  setDatos(deshacer(D, antes, Date.now(), C.device));
  C.pend++; save(); ui.render(); scheduleSync();
}

/** Desbloquea lo privado durante unos minutos. */
export const DESBLOQUEO_MS = 5 * 60000;
export function unlock() { S.unlockUntil = Date.now() + DESBLOQUEO_MS; }

/** Vuelve a ocultar lo privado y cierra las fichas privadas que estuvieran abiertas. */
export function relock() {
  if (!S.unlockUntil) return;
  S.unlockUntil = 0;
  S.sheets = S.sheets.filter(x => { const k = x.t, r = k && D[k] && raw(k, x.id); return !(r && esPrivado(k, r)); });
  ui.render();
}
