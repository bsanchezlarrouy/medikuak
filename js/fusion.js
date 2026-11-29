/* Cómo se juntan los cambios de varios móviles. Sin estado ni red: se prueba en Node.
   Regla única: de cada registro gana la versión con «Actualizado» (act) más reciente. */

import { KEYS, empty } from './esquema.js';

/** Los borrados se guardan 30 días (para que lleguen a todos los móviles) y luego se olvidan. */
export const DIAS_BORRADOS = 30;

/** Quita filas sin id y borrados de hace más de 30 días. Cambia el objeto que recibe. */
export function prune(o, ahora = Date.now()) {
  const lim = ahora - DIAS_BORRADOS * 864e5;
  for (const k of KEYS) o[k] = (o[k] || []).filter(x => x && x.id && (!x.borrado || x.borrado > lim));
  return o;
}

/** Junta lo de la hoja (remote) con lo de este móvil (local). En empate gana la hoja. */
export function merge(remote, local, ahora = Date.now()) {
  const out = empty();
  for (const k of KEYS) {
    const m = new Map((remote[k] || []).map(x => [x.id, x]));
    for (const x of local[k] || []) { const r = m.get(x.id); if (!r || (x.act || 0) > (r.act || 0)) m.set(x.id, x); }
    out[k] = [...m.values()];
  }
  return prune(out, ahora);
}

/** Deshacer: vuelve a lo que había en `antes`, pero con hora nueva, para que gane al sincronizar
    aunque otro móvil ya haya recibido el cambio. Lo que no existía antes se marca como borrado. */
export function deshacer(actual, antes, ahora, device) {
  const out = {};
  for (const k of KEYS) {
    const old = new Map((antes[k] || []).map(x => [x.id, x]));
    out[k] = (actual[k] || []).map(x => {
      const o = old.get(x.id);
      if (JSON.stringify(o) === JSON.stringify(x)) return x;
      return o ? Object.assign({}, o, { act: ahora, por: device }) : { id: x.id, act: ahora, por: device, borrado: ahora };
    });
  }
  return out;
}
