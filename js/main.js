/* Arranque: carga la copia local, vuelve de Google si toca, conecta la hoja y sincroniza.
   Aquí se conectan las piezas (ui) y se programan los temporizadores. */

import { configured } from './configuracion.js';
import { C, S, auth, ui, saveC, setDatos } from './estado.js';
import { empty } from './esquema.js';
import { prune } from './fusion.js';
import { cargarCopia } from './almacen.js';
import { relock } from './acciones.js';
import { tokenOk, linked, signIn, handleOAuthReturn, puedeRenovar } from './google/auth.js';
import { checkSheet, olvidarFilas } from './google/hoja.js';
import { sync, findSheets, linkSheet } from './sync.js';
import { render, renderSheets } from './ui/render.js';
import { renderTop } from './ui/cabecera.js';
import { renderOv } from './ui/bienvenida.js';
import { toast } from './ui/toast.js';
import { hojaDelEnlace } from './ui/compartir.js';
import { escuchar } from './eventos.js';

Object.assign(ui, { render, renderTop, renderOv, renderSheets, toast });

/* errores de Google que solo significan «hay que entrar a mano» */
const SIN_SESION = /interaction_required|login_required|consent_required|account_selection_required/;

async function startup() {
  setDatos(prune(Object.assign(empty(), (await cargarCopia()) || {})));
  const ret = await handleOAuthReturn();
  if (ret && ret.changed) { olvidarFilas(); C.lector = false; S.sheetState = ''; saveC(); }   // otra cuenta

  const hoja = hojaDelEnlace(location.hash);
  if (hoja) { linkSheet(hoja); try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { /* sigue */ } }
  render();

  if (ret && ret.error) {
    if (ret.error !== 'state' && !SIN_SESION.test(ret.error)) {
      S.err = ret.error === 'access_denied' ? 'No se ha dado permiso a la app en Google.' : 'Google no ha dejado entrar (' + ret.error + ').';
      render();
    }
    return;
  }
  // sesión caducada: renovar sin preguntar
  if (!ret && auth.email && !tokenOk() && configured() && navigator.onLine !== false && puedeRenovar()) { signIn('none'); return; }
  if (auth.email && tokenOk() && !C.sheetId) findSheets();
  if (linked() && tokenOk()) {
    if ((ret && ret.ok) || hoja) {   // recién entrado o enlace nuevo: comprobar acceso y permiso
      try { C.lector = await checkSheet(C.sheetId); saveC(); S.sheetState = 'ok'; }
      catch (e) { S.err = e.message; if (e.status === 403 || e.status === 404) S.sheetState = 'denied'; render(); return; }
    }
    await sync(); render();
  }
}

function programar() {
  setInterval(() => { if (!document.hidden) sync(); }, 20000);
  setInterval(() => { if (!document.hidden) renderTop(); }, 10000);   // «Sincronizado hace…»
  setInterval(() => { if (S.unlockUntil && Date.now() > S.unlockUntil) relock(); }, 15000);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { relock(); return; }   // al salir de la app se vuelve a ocultar lo privado
    if (auth.email && !tokenOk()) renderTop(); else sync();
  });
  window.addEventListener('online', () => sync());
  window.addEventListener('offline', () => renderTop());
}

escuchar();
programar();
startup();
