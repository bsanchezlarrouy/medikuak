/* La hoja de Google Sheets: crearla, comprobarla, leerla y escribirla. */

import { TABLAS, KEYS, COLS, range, empty, leerTabla, sig, filasTabla } from '../esquema.js';
import { api, ApiError } from './api.js';

const SHEETS = 'https://sheets.googleapis.com/v4/spreadsheets/';
const rng = s => encodeURIComponent(s);
const nuevaPestana = k => ({ addSheet: { properties: { title: TABLAS[k][0], gridProperties: { frozenRowCount: 1 } } } });

/* Filas que tenía cada pestaña la última vez: al escribir menos, se tapan las sobrantes con blancos. */
let remoteRows = {};
export const olvidarFilas = () => { remoteRows = {}; };

/** Lee todas las pestañas y devuelve los registros por tabla. */
export async function pull(id) {
  const j = await api(SHEETS + id + '/values:batchGet?' + KEYS.map(k => 'ranges=' + rng(range(k))).join('&') + '&valueRenderOption=UNFORMATTED_VALUE');
  const out = empty();
  ((j && j.valueRanges) || []).forEach((vr, i) => { const k = KEYS[i], rows = vr.values || []; remoteRows[k] = rows.length; out[k] = leerTabla(k, rows); });
  return out;
}

/** Escribe las pestañas que han cambiado respecto a lo leído. Devuelve si ha escrito algo. */
export async function pushRemote(id, datos, remote) {
  const data = [];
  for (const k of KEYS) {
    if (sig(k, datos[k]) === sig(k, remote[k])) continue;
    const { rows, n } = filasTabla(k, datos[k], remoteRows[k] || 0);
    data.push({ range: range(k, rows.length), values: rows }); remoteRows[k] = n;
  }
  if (!data.length) return false;
  await api(SHEETS + id + '/values:batchUpdate', { method: 'POST', body: { valueInputOption: 'RAW', data } }, true);
  return true;
}

async function pestanas(id, fields = 'sheets.properties.title') {
  const j = await api(SHEETS + id + '?fields=' + fields);
  return { titulo: j?.properties?.title, tabs: ((j && j.sheets) || []).map(s => s.properties.title) };
}
const anadirPestanas = (id, faltan) => api(SHEETS + id + ':batchUpdate', { method: 'POST', body: { requests: faltan.map(nuevaPestana) } }, true);

/** Crea las pestañas que falten (hojas de versiones anteriores). */
export async function ensureTabs(id) {
  const { tabs } = await pestanas(id);
  const faltan = KEYS.filter(k => !tabs.includes(TABLAS[k][0]));
  if (faltan.length) await anadirPestanas(id, faltan);
}

/** Comprueba que es una hoja de Medikuak y si esta cuenta puede escribir.
    Devuelve true si es Lector. Para saberlo intenta reescribir la cabecera de Familia. */
export async function checkSheet(id) {
  const { tabs } = await pestanas(id, 'properties.title,sheets.properties.title');
  if (!tabs.includes('Episodios') || !tabs.includes('Visitas')) throw new ApiError(400, 'Esa hoja no es de Medikuak. Elige la hoja «Medikuak».');
  const faltan = KEYS.filter(k => !tabs.includes(TABLAS[k][0]));
  try {
    if (faltan.length) await anadirPestanas(id, faltan);
    await api(SHEETS + id + '/values/' + rng(range('personas', 1)) + '?valueInputOption=RAW', { method: 'PUT', body: { values: [COLS('personas')] } }, true);
    return false;
  } catch (e) { if (e.status === 403) return true; throw e; }
}

/** Crea la hoja «Medikuak» con todas sus pestañas y cabeceras. Devuelve su id. */
export async function createSheet() {
  const j = await api('https://sheets.googleapis.com/v4/spreadsheets', { method: 'POST', body: { properties: { title: 'Medikuak', locale: 'es_ES', timeZone: 'Europe/Madrid' }, sheets: KEYS.map(k => nuevaPestana(k).addSheet) } }, true);
  const id = j.spreadsheetId;
  await api(SHEETS + id + '/values:batchUpdate', { method: 'POST', body: { valueInputOption: 'RAW', data: KEYS.map(k => ({ range: range(k, 1), values: [COLS(k)] })) } }, true);
  return id;
}

/** Hojas «Medikuak» que esta cuenta ya puede abrir: las que creó con la app o eligió antes.
    Con el permiso drive.file, Drive solo devuelve esas. Necesita la Google Drive API activada. */
export async function buscarHojas() {
  const q = "mimeType='application/vnd.google-apps.spreadsheet' and trashed=false and name contains 'Medikuak'";
  const j = await api('https://www.googleapis.com/drive/v3/files?q=' + encodeURIComponent(q) + '&orderBy=modifiedTime%20desc&pageSize=10&fields=' + encodeURIComponent('files(id,name,modifiedTime,ownedByMe,owners(displayName))'));
  return (j && j.files) || [];
}

export const sheetUrl = id => 'https://docs.google.com/spreadsheets/d/' + encodeURIComponent(id) + '/edit';
