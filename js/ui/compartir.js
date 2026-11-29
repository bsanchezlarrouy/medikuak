/* Enlace y QR para conectar otro móvil. El enlace solo dice qué hoja usar (#hoja=<id>):
   no lleva datos ni da acceso; la hoja tiene que estar compartida con esa cuenta. */

import { $ } from '../util.js';
import { C } from '../estado.js';

export const shareLink = () => location.origin + location.pathname + '#hoja=' + C.sheetId;

/** Lee el id de hoja de un enlace #hoja=… (o null). */
export const hojaDelEnlace = hash => (String(hash || '').match(/^#hoja=([A-Za-z0-9_-]{20,})/) || [])[1] || null;

/** Pinta el QR con vendor/qrcode.js, en el propio dispositivo: no se descarga código de fuera. */
export function makeQr() {
  const box = $('#qrbox'); if (!box || box.dataset.done) return;
  box.dataset.done = '1';
  try {
    const q = qrcode(0, 'M'); q.addData(shareLink()); q.make();
    box.innerHTML = q.createSvgTag({ cellSize: 6, margin: 2, scalable: true, alt: 'Código QR con el enlace de Medikuak' });
  } catch (e) { box.innerHTML = '<p class="small">No se ha podido crear el QR. Usa «Copiar enlace».</p>'; }
}
