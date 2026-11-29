/* Utilidades pequeñas sin estado. */

export const $ = s => document.querySelector(s);

/** Escapa texto para meterlo en HTML. Todo lo que viene de la hoja pasa por aquí. */
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/** Identificador corto para registros nuevos. */
export const uid = () => Math.random().toString(36).slice(2, 10);

/** Líneas no vacías de un texto (para «una por línea»). */
export const lines = s => String(s || '').split('\n').map(x => x.trim()).filter(Boolean);

/** Texto recortado; null/undefined pasan a ''. */
export const T = x => String(x ?? '').trim();

/** Primera letra en mayúscula. */
export const capital = s => s.charAt(0).toUpperCase() + s.slice(1);
