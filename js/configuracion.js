/* Configuración pública (config.js) y almacenamiento pequeño en localStorage.
   config.js solo lleva el ID de cliente OAuth y la clave del selector de Drive:
   ninguno de los dos da acceso a datos sin que la persona entre con su cuenta. */

const CFG = globalThis.MEDIKUAK_CONFIG || {};
export const CLIENT_ID = String(CFG.googleClientId || '');
export const API_KEY = String(CFG.googleApiKey || '');
/** Número del proyecto de Google Cloud (prefijo del ID de cliente): lo pide el selector de Drive. */
export const APP_ID = CLIENT_ID.split('-')[0];
/** Permiso mínimo: solo los archivos que la app crea o que la persona elige en su Drive. */
export const SCOPES = 'openid email profile https://www.googleapis.com/auth/drive.file';
export const configured = () => /^\d+-[\w]+\.apps\.googleusercontent\.com$/.test(CLIENT_ID);

/** Clave con prefijo, para no mezclar con otras apps del mismo dominio. */
export const LS = k => 'medikuak-' + k;
export const lsGet = k => { try { return localStorage.getItem(LS(k)); } catch (e) { return null; } };
export const lsSet = (k, v) => { try { if (v == null) localStorage.removeItem(LS(k)); else localStorage.setItem(LS(k), v); } catch (e) { /* modo privado o sin espacio */ } };
export const jget = k => { try { return JSON.parse(lsGet(k) || 'null'); } catch (e) { return null; } };
export const jset = (k, v) => lsSet(k, v == null ? null : JSON.stringify(v));
