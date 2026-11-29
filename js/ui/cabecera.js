/* Cabecera (título, estado de la sincronización, candado), filtro por persona y pestañas. */

import { $, esc } from '../util.js';
import { ic } from '../iconos.js';
import { hace } from '../fechas.js';
import { C, S, auth } from '../estado.js';
import { live, hayPin, locked } from '../datos.js';
import { tokenOk } from '../google/auth.js';

export const TABS = [['inicio', 'Inicio', 'home'], ['agenda', 'Agenda', 'cal'], ['familia', 'Familia', 'fam'], ['medicos', 'Médicos', 'med'], ['mas', 'Más', 'more']];

/** [clase, texto] del indicador de sincronización. */
export function syncInfo() {
  if (!C.sheetId) return ['', 'Sin hoja'];
  if (!tokenOk()) return ['err', 'Sesión de Google caducada · toca para entrar'];
  if (S.sheetState === 'denied') return ['err', 'Sin acceso a la hoja'];
  if (navigator.onLine === false) return ['warn', C.pend ? `Sin conexión · ${C.pend} cambio${C.pend > 1 ? 's' : ''} por enviar` : 'Sin conexión · todo guardado en el móvil'];
  if (S.syncing) return ['acc', 'Sincronizando…'];
  if (S.err) return ['err', S.err];
  return ['ok', S.last ? `Sincronizado ${hace(S.last)}` : 'Conectado'];
}

export function renderTop() {
  const [c, t] = syncInfo(), title = TABS.find(x => x[0] === S.tab)[1];
  const chip = `<button class="sync ${c}" ${!tokenOk() && auth.email ? 'data-a="relogin"' : 'data-a="tab" data-v="mas"'}><i></i>${esc(t)}</button>`;
  const cand = hayPin() && C.lock !== false
    ? (locked() ? `<button class="sync" data-a="unlock">${ic('lock', 16)} Ver lo privado</button>` : `<button class="sync acc" data-a="relock">${ic('lock', 16)} Ocultar lo privado</button>`)
    : '';
  const lector = C.lector ? `<div class="banner">${ic('lock', 18)}<span>Solo lectura. Para cambiar cosas, pide que te hagan Editor de la hoja.</span></div>` : '';
  $('#top').innerHTML = `<h1>${S.tab === 'inicio' ? 'Medikuak' : esc(title)}</h1>${chip}${cand}${lector}`;
}

export function renderPf() {
  const show = S.tab === 'inicio' || S.tab === 'agenda';
  $('#pf').innerHTML = show ? `<div class="pf">${[{ id: '', nombre: 'Todos' }].concat(live('personas')).map(p => `<button class="pill" aria-pressed="${S.pf === p.id}" data-a="pf" data-v="${p.id}">${esc(p.nombre)}</button>`).join('')}</div>` : '';
}

export function renderTabs() {
  $('#tabs').innerHTML = TABS.map(([k, l, i]) => `<button data-a="tab" data-v="${k}"${S.tab === k ? ' aria-current="page"' : ''}>${ic(i, 24)}${l}</button>`).join('');
}
