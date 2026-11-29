/* Copia de los datos en este dispositivo: IndexedDB, con localStorage de respaldo. */

import { LS, lsGet } from './configuracion.js';

const DB = 'medikuak';
let idb = null;

function openIDB() {
  return new Promise(res => {
    try {
      const r = indexedDB.open(DB, 1);
      r.onupgradeneeded = () => r.result.createObjectStore('kv');
      r.onsuccess = () => res(r.result); r.onerror = () => res(null);
    } catch (e) { res(null); }
  });
}
function idbGet(k) {
  return new Promise(res => {
    if (!idb) return res(null);
    try { const t = idb.transaction('kv', 'readonly').objectStore('kv').get(k); t.onsuccess = () => res(t.result || null); t.onerror = () => res(null); }
    catch (e) { res(null); }
  });
}
function idbPut(k, v) {
  return new Promise(res => {
    if (!idb) return res(false);
    try { const tx = idb.transaction('kv', 'readwrite'); tx.objectStore('kv').put(v, k); tx.oncomplete = () => res(true); tx.onerror = () => res(false); }
    catch (e) { res(false); }
  });
}

/** Lee la copia guardada (o null) y pide al navegador que no la borre. */
export async function cargarCopia() {
  idb = await openIDB();
  let v = await idbGet('data');
  if (!v) { try { v = JSON.parse(lsGet('data') || 'null'); } catch (e) { v = null; } }
  try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch (e) { /* opcional */ }
  return v;
}

/** Guarda la copia. Devuelve false si no ha cabido en ningún sitio. */
export async function guardarCopia(datos) {
  if (await idbPut('data', datos)) return true;
  try { localStorage.setItem(LS('data'), JSON.stringify(datos)); return true; } catch (e) { return false; }
}

/** Borra todo lo de Medikuak en este dispositivo (al cerrar sesión). */
export async function borrarCopia() {
  try {
    if (idb) idb.close();
    await new Promise(res => { const r = indexedDB.deleteDatabase(DB); r.onsuccess = r.onerror = r.onblocked = () => res(); setTimeout(res, 2000); });
  } catch (e) { /* sigue */ }
  try { Object.keys(localStorage).filter(k => k.startsWith(LS(''))).forEach(k => localStorage.removeItem(k)); } catch (e) { /* sigue */ }
}
