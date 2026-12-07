/* Cambios de datos al pasar de una versión a otra. Sin estado: se prueba en Node.
   Cada migración solo toca lo que hace falta, así que repetirla no cambia nada. */

/** Hasta el 27/11/2026 el lugar y la red de una cita salían de su médico. Desde entonces cada cita
    tiene los suyos. Las visitas apuntadas antes, que no tienen lugar ni red, los toman de su médico
    para que no se queden sin «Dónde». Las cambiadas después no se tocan. */
export const LUGAR_EN_LA_CITA = Date.parse('2026-11-27T15:19:00+01:00');

/** Aplica las migraciones a los datos (los cambia en su sitio). Devuelve cuántos registros ha cambiado. */
export function migrar(D, ahora, device) {
  let n = 0;
  const medicos = new Map(D.medicos.filter(m => !m.borrado).map(m => [m.id, m]));
  for (const v of D.visitas) {
    if (v.borrado || (v.act || 0) >= LUGAR_EN_LA_CITA || v.lugar || v.red) continue;
    const m = medicos.get(v.med);
    if (!m || (!m.centro && !m.red)) continue;
    Object.assign(v, { lugar: m.centro || '', red: m.red || '', act: ahora, por: device });
    n++;
  }
  return n;
}
