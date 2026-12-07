/* Esquema de la hoja y conversión fila ↔ registro. Sin estado ni red: se prueba en Node.

   Cada tabla es una pestaña de la hoja. Cada fila: id, los campos, Actualizado, Por (móvil) y Borrado.
   Tipos de campo: d = fecha AAAA-MM-DD, b = sí/no, n = número; sin tipo = texto.
   Las columnas se buscan por su título, así que se pueden añadir campos nuevos al final
   sin romper hojas creadas con versiones anteriores. */

export const TABLAS = {
  personas: ['Familia', [['nombre', 'Nombre'], ['h', 'Color', 'n'], ['privado', 'Privado', 'b']]],
  redes: ['Redes', [['nombre', 'Nombre'], ['h', 'Color'], ['logo', 'Logo (no tocar)']]],
  medicos: ['Medicos', [['nombre', 'Nombre'], ['esp', 'Especialidad'], ['red', 'Red (id)'], ['centro', 'Centro'], ['tel', 'Teléfono'], ['notas', 'Notas']]],
  episodios: ['Episodios', [['persona', 'Persona (id)'], ['titulo', 'Título'], ['estado', 'Estado'], ['ini', 'Inicio', 'd'], ['fin', 'Fin', 'd'], ['prev', 'Revisión prevista', 'd'], ['notas', 'Notas'], ['privado', 'Privado', 'b']]],
  visitas: ['Visitas', [['ep', 'Episodio (id)'], ['tipo', 'Tipo'], ['med', 'Médico (id)'], ['fecha', 'Fecha', 'd'], ['hora', 'Hora'], ['estado', 'Estado'], ['red', 'Red (id)'], ['lugar', 'Lugar'], ['lugar2', 'Dónde (detalle)'], ['vacuna', 'Vacuna'], ['dosis', 'Dosis'], ['prep', 'Preparación'], ['dijo', 'Qué dijeron'], ['fin', 'Alta', 'd']]],
  pruebas: ['Pruebas', [['ep', 'Episodio (id)'], ['vis', 'Visita (id)'], ['tipo', 'Tipo'], ['nombre', 'Prueba'], ['estado', 'Estado'], ['esperando', 'Pedida el', 'd'], ['red', 'Red (id)'], ['fecha', 'Fecha', 'd'], ['hora', 'Hora'], ['lugar', 'Lugar'], ['lugar2', 'Dónde (detalle)'], ['prep', 'Preparación'], ['res', 'Resultado']]],
  med: ['Medicacion', [['ep', 'Episodio (id)'], ['vis', 'Visita (id)'], ['medico', 'Médico (id)'], ['farmaco', 'Fármaco'], ['pauta', 'Pauta'], ['ini', 'Inicio', 'd'], ['fin', 'Fin', 'd']]],
  tareas: ['Tareas', [['ep', 'Episodio (id)'], ['vis', 'Visita (id)'], ['texto', 'Tarea'], ['tipo', 'Tipo'], ['med', 'Médico (id)'], ['esperando', 'Pedida el', 'd'], ['hecha', 'Hecha', 'b'], ['cita', 'Cita (id)']]],
  docs: ['Informes', [['ep', 'Episodio (id)'], ['vis', 'Visita (id)'], ['titulo', 'Título'], ['url', 'Enlace'], ['fecha', 'Fecha', 'd'], ['prueba', 'Prueba (id)']]],
  ajustes: ['Ajustes', [['valor', 'Valor']]]
};
export const KEYS = Object.keys(TABLAS);

/** Base de datos vacía: una lista por tabla. */
export const empty = () => Object.fromEntries(KEYS.map(k => [k, []]));

/** Redes de salud que se crean con la hoja: [id, nombre, color]. */
export const REDES0 = [['osa', 'Osakidetza', 'r1'], ['qui', 'Quirónsalud', 'r2'], ['imq', 'IMQ', 'r3']];

/** Títulos de las columnas de una tabla, en orden. */
export const COLS = k => ['id'].concat(TABLAS[k][1].map(f => f[1]), ['Actualizado', 'Por', 'Borrado']);

/** Rango A1 de la pestaña: «Visitas!A1:P» o, con n, «Visitas!A1:P12». */
export const range = (k, n) => `${TABLAS[k][0]}!A1:${String.fromCharCode(64 + COLS(k).length)}${n || ''}`;

export const toISO = ms => ms ? new Date(ms).toISOString() : '';
export const fromISO = v => { if (typeof v === 'number') return v; const t = Date.parse(v || ''); return isNaN(t) ? 0 : t; };

/** «sí», «x», «1», TRUE… cuentan como sí (por si alguien lo escribe a mano en la hoja). */
export const yes = v => v === true || /^(true|verdadero|s[ií]|x|1)$/i.test(String(v ?? '').trim());

/** Si alguien edita una fecha a mano en la hoja, Google la devuelve como número de serie. */
export const fromDate = v => typeof v === 'number' && v > 20000 && v < 80000
  ? new Date(Date.UTC(1899, 11, 30) + v * 864e5).toISOString().slice(0, 10)
  : String(v ?? '').trim();

/** Registro → fila de la hoja. Un borrado deja solo id, fecha, móvil y «sí». */
export function toRow(k, x) {
  const f = TABLAS[k][1];
  if (x.borrado) return [x.id, ...f.map(() => ''), toISO(x.act), x.por || '', 'sí'];
  return [x.id, ...f.map(([n, , t]) => t === 'b' ? (x[n] ? 'sí' : '') : t === 'n' ? (Number(x[n]) || 0) : String(x[n] ?? '')), toISO(x.act), x.por || '', ''];
}

/** idx[i] = posición en la hoja de la columna i de COLS(k), buscada por su título (-1 si falta).
    Sin cabecera reconocible, se supone el orden actual. */
export function headerIndex(k, head) {
  const cols = COLS(k), h = (head || []).map(x => String(x).trim());
  return h[0] === 'id' ? cols.map(c => h.indexOf(c)) : cols.map((c, i) => i);
}

/** Fila de la hoja → registro (null si la fila no tiene id o es la cabecera). */
export function fromRow(k, r, idx) {
  const f = TABLAS[k][1], n = f.length, g = i => { const j = idx ? idx[i] : i; return j >= 0 ? (r[j] ?? '') : ''; };
  const id = String(g(0)).trim(); if (!id || id === 'id') return null;
  const act = fromISO(g(n + 1)), por = String(g(n + 2));
  if (yes(g(n + 3))) return { id, act, por, borrado: act || Date.now() };
  const o = { id, act, por };
  f.forEach(([key, , t], i) => { const v = g(i + 1); o[key] = t === 'b' ? yes(v) : t === 'n' ? (Number(v) || 0) : t === 'd' ? fromDate(v) : String(v); });
  return o;
}

/** Todas las filas de una pestaña (con cabecera) → registros.
    Si un id sale repetido, se queda el más reciente. */
export function leerTabla(k, rows) {
  const idx = headerIndex(k, rows[0]), m = new Map();
  rows.slice(1).forEach(r => { const x = fromRow(k, r, idx); if (x && (!m.has(x.id) || x.act >= m.get(x.id).act)) m.set(x.id, x); });
  return [...m.values()];
}

/** Firma de una tabla tal y como quedaría en la hoja: sirve para saber si hay algo que subir. */
export const sig = (k, a) => JSON.stringify(a.slice().sort((x, y) => x.id < y.id ? -1 : x.id > y.id ? 1 : 0).map(x => toRow(k, x)));

/** Filas a escribir en una pestaña: cabecera, vivos, borrados, y en blanco hasta tapar lo que había. */
export function filasTabla(k, registros, filasAntes = 0) {
  const rows = [COLS(k)].concat(registros.filter(x => !x.borrado).concat(registros.filter(x => x.borrado)).map(x => toRow(k, x)));
  const n = rows.length;
  while (rows.length < filasAntes) rows.push(COLS(k).map(() => ''));
  return { rows, n };
}
