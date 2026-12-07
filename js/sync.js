/* Sincronización con la hoja: leer, juntar (gana lo más reciente), guardar aquí y subir.
   Se lanza al abrir, al volver a la app, al recuperar la conexión, cada 20 s y tras cada cambio. */

import { KEYS, REDES0, sig } from './esquema.js';
import { merge, prune } from './fusion.js';
import { migrar } from './migraciones.js';
import { D, C, S, ui, save, saveC, setDatos, stamp } from './estado.js';
import { live } from './datos.js';
import { linked, tokenOk } from './google/auth.js';
import { ApiError, apiMsg } from './google/api.js';
import { pull, pushRemote, ensureTabs, checkSheet, createSheet, buscarHojas, olvidarFilas } from './google/hoja.js';

let syncT = null, syncAgain = false;

/** Sincroniza dentro de un rato (agrupa cambios seguidos). */
export function scheduleSync(ms = 1200) { if (!linked()) return; clearTimeout(syncT); syncT = setTimeout(sync, ms); }

export async function sync() {
  if (!linked() || !tokenOk() || S.sheetState === 'denied') { ui.renderTop(); return; }
  if (S.syncing) { syncAgain = true; return; }
  S.syncing = true; ui.renderTop();
  try {
    let remote;
    try { remote = await pull(C.sheetId); }
    catch (e) { if (e.status !== 400) throw e; await ensureTabs(C.sheetId); remote = await pull(C.sheetId); }   // falta alguna pestaña
    // copia: lo que se cambie ahora en los datos (migraciones) no debe cambiar «lo que hay en la hoja»
    const merged = C.lector ? prune(remote) : merge(structuredClone(remote), D);
    let changed = KEYS.some(k => sig(k, merged[k]) !== sig(k, D[k]));
    setDatos(merged);
    if (!C.lector && migrar(D, Date.now(), C.device)) changed = true;   // datos de versiones anteriores
    if (changed) { save(); ui.render(); }
    if (!C.lector) {
      try { if (await pushRemote(C.sheetId, D, remote)) setTimeout(() => scheduleSync(0), 4000); }   // relee por si otro móvil escribió a la vez
      catch (e) {
        if (!(e.status === 403 && e.write)) throw e;
        C.lector = true; setDatos(remote); save(); ui.render();
        ui.toast('Tu cuenta solo puede ver la hoja (Lector). Los cambios de este móvil no se han guardado.');
      }
    }
    C.pend = 0; saveC(); S.last = Date.now(); S.err = ''; S.errSt = 0; S.sheetState = 'ok';
  } catch (e) {
    S.err = e instanceof ApiError ? e.message : apiMsg(0); S.errSt = e.status || 0;
    if (e.status === 404 || (e.status === 403 && !e.write)) { S.sheetState = 'denied'; ui.renderOv(); }
  } finally {
    S.syncing = false; ui.renderTop();
    if (syncAgain) { syncAgain = false; scheduleSync(300); }
  }
}

/** Usa otra hoja en este dispositivo. */
export function linkSheet(id) {
  if (C.sheetId === id) return;
  C.sheetId = id; C.lector = false; olvidarFilas(); saveC();
}

/** Vuelve a comprobar si esta cuenta es Editor o Lector. */
export async function recheck() { C.lector = await checkSheet(C.sheetId); saveC(); }

/** Crea la hoja (how = 'crear') o se une a una existente (how = 'unir'). */
export async function connect(id, how) {
  S.busy = how === 'crear' ? 'Creando la hoja «Medikuak» en tu Drive…' : 'Conectando con la hoja…'; S.err = ''; ui.renderOv();
  try {
    if (how === 'crear') {
      linkSheet(await createSheet());
      if (!live('redes').length) REDES0.forEach(([rid, nombre, h]) => D.redes.push(stamp({ id: rid, nombre, h, logo: '' })));
      save();
    } else {
      const lector = await checkSheet(id);
      linkSheet(id); C.lector = lector; saveC();
    }
    S.sheetState = 'ok'; S.busy = ''; ui.render(); await sync();
    if (how !== 'crear') ui.toast(C.lector ? 'Conectado en modo lectura' : 'Hoja conectada');
  } catch (e) {
    S.busy = ''; S.err = e.message || apiMsg(0);
    if (e.status === 403 || e.status === 404) S.sheetState = 'denied';
    ui.render();
  }
}

/** Busca hojas «Medikuak» de esta cuenta, para no crear otra si ya hay una (S.found). */
export async function findSheets() {
  if (!tokenOk() || S.found) return;
  S.found = 'buscando'; ui.renderOv();
  S.buscarErr = '';
  try { S.found = await buscarHojas(); }
  catch (e) {
    S.found = [];
    S.buscarErr = e.status === 403 ? 'No se ha podido buscar la hoja en tu Drive (¿está activada la Google Drive API en el proyecto?).' : 'No se ha podido buscar la hoja en tu Drive.';
  }
  ui.renderOv();
}
