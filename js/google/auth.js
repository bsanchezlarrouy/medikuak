/* Entrar con Google: OAuth 2.0 en el navegador, sin servidor (flujo implícito con redirección).
   El token vuelve en el fragmento (#) de la dirección, que no llega a ningún servidor,
   y se quita de la barra de direcciones nada más leerlo. */

import { CLIENT_ID, SCOPES, configured, lsGet, lsSet } from '../configuracion.js';
import { auth, C, setAuth } from '../estado.js';

/** ¿Hay token y le queda más de un minuto? */
export const tokenOk = () => !!(auth.token && auth.exp > Date.now() + 60000);
/** ¿Esta app tiene cuenta y hoja? */
export const linked = () => !!(auth.email && C.sheetId);

/** Va a Google para entrar. mode: 'none' (renovar sin preguntar), 'select' (elegir cuenta) o 'auto'. */
export function signIn(mode, onError) {
  if (!configured()) { onError && onError('Falta el ID de cliente de Google en config.js.'); return; }
  const st = Math.random().toString(36).slice(2) + Date.now().toString(36);
  lsSet('oauth-state', st);
  const p = new URLSearchParams({ client_id: CLIENT_ID, redirect_uri: location.origin + location.pathname, response_type: 'token', scope: SCOPES, include_granted_scopes: 'true', state: st });
  if (mode === 'none') p.set('prompt', 'none'); else if (mode === 'select') p.set('prompt', 'select_account');
  if (mode !== 'select' && auth.email) p.set('login_hint', auth.email);
  location.href = 'https://accounts.google.com/o/oauth2/v2/auth?' + p.toString();
}

/** Si la página viene de vuelta de Google, guarda la sesión.
    Devuelve null (no viene de Google), {error} o {ok, changed} (changed = otra cuenta). */
export async function handleOAuthReturn() {
  if (!/(^#|&)(access_token|error)=/.test(location.hash)) return null;
  const q = new URLSearchParams(location.hash.slice(1));
  try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { location.hash = ''; }
  const st = lsGet('oauth-state'); lsSet('oauth-state', null);
  if (!st || q.get('state') !== st) return { error: 'state' };
  if (q.get('error')) return { error: q.get('error') };
  const token = q.get('access_token'), exp = Date.now() + (parseInt(q.get('expires_in'), 10) || 3600) * 1000;
  let info = {};
  try { const r = await fetch('https://openidconnect.googleapis.com/v1/userinfo', { headers: { Authorization: 'Bearer ' + token } }); if (r.ok) info = await r.json(); } catch (e) { /* sin nombre */ }
  const changed = !!(auth.email && info.email && auth.email !== info.email);
  setAuth({ token, exp, email: info.email || auth.email || '', name: info.given_name || info.name || auth.name || '' });
  return { ok: true, changed };
}

/** Retira el permiso del token en Google (sin esperar respuesta). */
export function revocar() {
  if (!auth.token) return;
  try { fetch('https://oauth2.googleapis.com/revoke?token=' + encodeURIComponent(auth.token), { method: 'POST', mode: 'no-cors' }); } catch (e) { /* da igual */ }
}

/** Renovar sin preguntar como mucho cada 2 minutos, para no entrar en bucle si Google no deja. */
export function puedeRenovar() {
  const last = +(lsGet('silent') || 0);
  if (Date.now() - last <= 120000) return false;
  lsSet('silent', String(Date.now()));
  return true;
}
