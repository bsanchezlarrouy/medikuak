/* Subir informes a Google Drive con el mismo permiso mínimo (drive.file): la app solo ve
   los archivos que ella crea. Cada cuenta sube a su carpeta «Medikuak · Informes», y esa
   carpeta se comparte (solo ver) con las personas que tienen la hoja de la familia. */

import { api, peticion } from './api.js';

const DRIVE = 'https://www.googleapis.com/drive/v3/files';
const UPLOAD = 'https://www.googleapis.com/upload/drive/v3/files';
export const CARPETA = 'Medikuak · Informes';
const TIPO_CARPETA = 'application/vnd.google-apps.folder';

const msg = (status) => status === 0
  ? 'Sin conexión: para subir el informe hace falta internet.'
  : status === 403 ? 'Google no deja subir el archivo (¿está activada la Google Drive API y queda espacio en tu Drive?).'
    : 'No se ha podido subir el informe a Google Drive (' + status + ').';

/** Carpeta de informes de esta cuenta: la busca y, si no hay, la crea. */
async function carpeta() {
  const q = `mimeType='${TIPO_CARPETA}' and name='${CARPETA}' and trashed=false`;
  const j = await api(DRIVE + '?q=' + encodeURIComponent(q) + '&pageSize=1&fields=files(id)', {}, false, msg);
  if (j && j.files && j.files[0]) return j.files[0].id;
  const c = await api(DRIVE + '?fields=id', { method: 'POST', body: { name: CARPETA, mimeType: TIPO_CARPETA } }, true, msg);
  return c.id;
}

/** Sube el archivo en dos pasos (subida reanudable: vale para cualquier tamaño). Devuelve {id, webViewLink}. */
async function subir(archivo, nombre, padre) {
  const tipo = archivo.type || 'application/octet-stream';
  const ini = await peticion(UPLOAD + '?uploadType=resumable', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json; charset=UTF-8', 'X-Upload-Content-Type': tipo },
    body: JSON.stringify({ name: nombre, parents: [padre], mimeType: tipo })
  }, true, msg);
  const destino = ini.headers.get('Location');
  if (!destino) throw new Error(msg(500));
  const r = await peticion(destino + '&fields=' + encodeURIComponent('id,webViewLink'), { method: 'PUT', headers: { 'Content-Type': tipo }, body: archivo }, true, msg);
  return r.json();
}

/** Comparte la carpeta (solo ver, sin enviar correos) con quien tenga la hoja y todavía no la tenga.
    Así ven también los informes antiguos las personas que se unan después. Devuelve cuántas añade. */
async function compartirComoLaHoja(carpetaId, hojaId) {
  const campos = '?fields=' + encodeURIComponent('permissions(type,emailAddress,role)');
  const [hoja, ya] = await Promise.all([api(DRIVE + '/' + hojaId + '/permissions' + campos, {}, false, msg), api(DRIVE + '/' + carpetaId + '/permissions' + campos, {}, false, msg)]);
  const tienen = new Set(((ya && ya.permissions) || []).map(p => (p.emailAddress || '').toLowerCase()));
  const faltan = ((hoja && hoja.permissions) || []).filter(p => (p.type === 'user' || p.type === 'group') && p.emailAddress && !tienen.has(p.emailAddress.toLowerCase()));
  for (const p of faltan) {
    await api(DRIVE + '/' + carpetaId + '/permissions?sendNotificationEmail=false', { method: 'POST', body: { type: p.type, role: 'reader', emailAddress: p.emailAddress } }, true, msg);
  }
  return faltan.length;
}

/** Sube un informe y lo comparte. Devuelve {url, compartido}: compartido = false si se subió
    pero no se ha podido compartir (los demás aún no podrían abrirlo). */
export async function subirInforme(archivo, nombre, hojaId) {
  const c = await carpeta();
  const f = await subir(archivo, nombre, c);
  let compartido = true;
  try { await compartirComoLaHoja(c, hojaId); } catch (e) { compartido = false; }
  return { url: f.webViewLink || `https://drive.google.com/file/d/${f.id}/view`, compartido };
}
