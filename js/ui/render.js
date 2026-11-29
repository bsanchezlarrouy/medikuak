/* Pintar la app: pestaña actual, fichas abiertas (una pila), pantalla de bienvenida y aviso. */

import { $, esc } from '../util.js';
import { ic } from '../iconos.js';
import { S } from '../estado.js';
import { renderTop, renderPf, renderTabs } from './cabecera.js';
import { renderOv } from './bienvenida.js';
import { renderToast } from './toast.js';
import { makeQr } from './compartir.js';
import { vInicio } from './vistas/inicio.js';
import { vAgenda, vFamilia, vMedicos } from './vistas/listas.js';
import { vMas } from './vistas/mas.js';
import { FICHAS } from './fichas.js';
import { FORMS } from './formularios.js';
import { initDraft } from '../guardar.js';

const VIEWS = { inicio: vInicio, agenda: vAgenda, familia: vFamilia, medicos: vMedicos, mas: vMas };
const HOJAS = Object.assign({}, FICHAS, FORMS);

export function renderSheets() {
  const out = [];
  S.sheets = S.sheets.filter(s => HOJAS[s.t]);
  S.sheets.forEach((s, i) => {
    const r = HOJAS[s.t](s); if (!r) return;   // el registro ya no existe (o se ha ocultado)
    out.push(`<div class="scrim" data-a="close" style="z-index:${40 + i * 2}"></div><section class="sheet${S.anim === i ? ' in' : ''}" role="dialog" aria-modal="true" aria-label="${esc(r.title)}" style="z-index:${41 + i * 2}"><div class="grab" aria-hidden="true"></div><div class="sh"><h2>${r.kick ? `<span class="k">${esc(r.kick)}</span>` : ''}${esc(r.title)}</h2><button class="x" data-a="close" aria-label="Cerrar">${ic('x', 22)}</button></div>${r.body}</section>`);
  });
  $('#sheets').innerHTML = out.join(''); S.anim = -1;
  if ($('#qrbox')) makeQr();
  document.body.style.overflow = S.sheets.length ? 'hidden' : '';
}

export function render() {
  renderTop(); renderPf(); renderTabs();
  const mn = $('#main'); mn.className = 'v-' + S.tab; mn.innerHTML = VIEWS[S.tab]();
  $('#fab').innerHTML = ic('plus', 28);
  renderSheets(); renderOv(); renderToast();
}

/** Abre una ficha encima de las demás. Los formularios empiezan con su borrador. */
export function abrir(s) {
  s.d = s.d || {};
  S.sheets.push(s); S.anim = S.sheets.length - 1;
  if (s.t.startsWith('form-')) s.d = initDraft(s);
  renderSheets();
  const f = $('#sheets section:last-of-type input:not([type=date]):not([type=time]), #sheets section:last-of-type textarea');
  if (f && s.t.startsWith('form-') && !s.id) setTimeout(() => f.focus({ preventScroll: true }), 280);
}

/** Cierra la ficha de arriba. */
export function cerrar() { S.sheets.pop(); renderSheets(); }
