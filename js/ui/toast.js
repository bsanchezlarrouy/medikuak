/* Aviso breve abajo, con «Deshacer» opcional. */

import { $, esc } from '../util.js';
import { S } from '../estado.js';

export function toast(msg, undo) {
  clearTimeout(S.tt); S.toast = { msg, undo }; renderToast();
  S.tt = setTimeout(() => { S.toast = null; renderToast(); }, undo ? 6000 : 3500);
}

export function renderToast() {
  const t = $('#toast');
  if (!S.toast) { t.hidden = true; t.innerHTML = ''; return; }
  t.hidden = false;
  t.innerHTML = `<span>${esc(S.toast.msg)}</span>${S.toast.undo ? '<button data-a="undo">Deshacer</button>' : ''}`;
}
