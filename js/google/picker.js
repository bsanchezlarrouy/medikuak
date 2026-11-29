/* Selector de Google Drive: así otra cuenta da permiso a la app sobre la hoja compartida,
   solo sobre ese archivo (permiso drive.file). */

import { API_KEY, APP_ID } from '../configuracion.js';
import { auth } from '../estado.js';

let cargando = null;
function loadPicker() {
  if (window.google && google.picker) return Promise.resolve();
  if (!cargando) cargando = new Promise((res, rej) => {
    const fallo = () => { cargando = null; rej(new Error('picker')); };
    const s = document.createElement('script'); s.src = 'https://apis.google.com/js/api.js';
    s.onload = () => gapi.load('picker', { callback: res, onerror: fallo }); s.onerror = fallo;
    document.head.appendChild(s);
  });
  return cargando;
}

/** Abre el selector. Llama a onPicked(id) al elegir; lanza Error con el mensaje a enseñar si no puede. */
export async function openPicker(onPicked) {
  if (!API_KEY) throw new Error('Falta la clave del selector de Google Drive (googleApiKey) en config.js.');
  try { await loadPicker(); } catch (e) { throw new Error('No se ha podido abrir el selector de Google Drive. Revisa la conexión.'); }
  const vista = () => new google.picker.DocsView(google.picker.ViewId.SPREADSHEETS).setMode(google.picker.DocsViewMode.LIST);
  new google.picker.PickerBuilder().addView(vista().setOwnedByMe(false)).addView(vista())
    .setOAuthToken(auth.token).setDeveloperKey(API_KEY).setAppId(APP_ID)
    .setLocale('es').setTitle('Elige la hoja «Medikuak»')
    .setCallback(d => { if (d.action === google.picker.Action.PICKED && d.docs && d.docs[0]) onPicked(d.docs[0].id); })
    .build().setVisible(true);
}
