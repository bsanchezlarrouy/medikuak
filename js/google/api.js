/* Llamadas a las APIs de Google con el token de la sesión, y mensajes de error para la persona. */

import { auth, saveAuth } from '../estado.js';
import { tokenOk } from './auth.js';

export class ApiError extends Error {
  /** status 0 = sin conexión. write = era una escritura (un 403 ahí significa «Lector»). */
  constructor(status, msg, write) { super(msg); this.status = status; this.write = !!write; }
}

export function apiMsg(status, write) {
  if (status === 401) return 'La sesión de Google ha caducado. Toca para entrar de nuevo.';
  if (status === 403) return write ? 'Tu cuenta solo puede ver la hoja (Lector).' : 'Tu cuenta (' + (auth.email || '') + ') no puede abrir esta hoja.';
  if (status === 404) return 'Tu cuenta no puede abrir esta hoja, o todavía no la ha elegido en su Drive.';
  if (status === 0) return navigator.onLine === false ? 'Sin conexión: se guardará en Google cuando vuelva internet.' : 'No se ha podido conectar con Google.';
  return 'Google ha respondido con un error (' + status + ').';
}

/** Petición autenticada sin interpretar la respuesta (para subir archivos).
    Lanza ApiError si no hay sesión, no hay red o Google responde con error. */
export async function peticion(url, { method = 'GET', headers = {}, body } = {}, write = false, mensaje = apiMsg) {
  if (!tokenOk()) throw new ApiError(401, apiMsg(401));
  let r;
  try {
    r = await fetch(url, { method, cache: 'no-store', headers: Object.assign({ Authorization: 'Bearer ' + auth.token }, headers), body });
  } catch (e) { throw new ApiError(0, mensaje(0)); }
  if (r.status === 401) { auth.exp = 0; saveAuth(); }
  if (!r.ok) throw new ApiError(r.status, r.status === 401 ? apiMsg(401) : mensaje(r.status, write), write);
  return r;
}

/** Petición JSON autenticada. */
export async function api(url, { method = 'GET', body } = {}, write = false, mensaje = apiMsg) {
  const r = await peticion(url, { method, headers: body ? { 'Content-Type': 'application/json' } : {}, body: body ? JSON.stringify(body) : undefined }, write, mensaje);
  return r.status === 204 ? null : r.json();
}
