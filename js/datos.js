/* Consultas sobre los datos de este dispositivo (D). No pintan nada: se prueban en Node.
   «live» = lo que se puede enseñar ahora: sin borrados y, con lo privado oculto, sin lo privado. */

import { D, C, S } from './estado.js';
import { HOY } from './fechas.js';

/* ---------- registros ---------- */
/** Registro vivo por id, sea privado o no. */
export const get = (k, id) => D[k].find(x => x.id === id && !x.borrado);
export const raw = get;
export const per = id => get('personas', id) || { id: '', nombre: '—', h: 0 };
export const epi = id => get('episodios', id);
export const medi = id => get('medicos', id);
export const redOf = id => get('redes', id);
/** Persona de un episodio. */
export const epPer = ep => per(epi(ep)?.persona);

/* ---------- privado ---------- */
const pinRec = () => raw('ajustes', 'pin');
export const pinGuardado = () => pinRec()?.valor || '';
export const hayPin = () => !!pinGuardado();
/** Lo privado está oculto si hay PIN, este dispositivo lo oculta y no se ha desbloqueado hace poco. */
export const locked = () => hayPin() && C.lock !== false && !(S.unlockUntil > Date.now());

/** Una persona es privada si está marcada; un episodio, si lo está él o su persona;
    lo que cuelga de un episodio (visitas, pruebas…), si lo es su episodio. */
export function esPrivado(k, x) {
  if (k === 'personas') return !!x.privado;
  if (k === 'episodios') { const p = raw('personas', x.persona); return !!x.privado || !!(p && p.privado); }
  if (['visitas', 'pruebas', 'med', 'tareas', 'docs'].includes(k)) { const e = raw('episodios', x.ep); return !!e && esPrivado('episodios', e); }
  return false;
}

/** Registros que se pueden ver ahora. */
export const live = k => { const lk = locked(); return D[k].filter(x => !x.borrado && !(lk && esPrivado(k, x))); };

/** ¿Pasa el filtro de persona de Inicio y Agenda? */
export const fp = pid => !S.pf || pid === S.pf;

/* ---------- tipos ---------- */
export const TIPO_V = { '': 'Consulta', intervencion: 'Intervención', urgencias: 'Urgencias', ingreso: 'Ingreso', vacuna: 'Vacuna' };
/** Tipos de visita que acaban con un informe de alta. */
export const conAlta = v => v.tipo === 'urgencias' || v.tipo === 'ingreso';
export const TIPO_P = { '': 'Prueba', analitica: 'Analítica' };
export const tipoV = v => TIPO_V[v.tipo || ''] || 'Consulta';
export const tipoP = x => TIPO_P[x.tipo || ''] || 'Prueba';

/** Una tarea «Pedir cita…» / «Pedir revisión…» es de tipo cita: al hacerla se apunta la cita. */
export const esCita = t => /^pedir (una )?(cita|revisi)/i.test(t);

/** Título de una visita. Las urgencias pueden no tener médico: entonces cuenta el hospital. */
export function vTitulo(v) {
  const m = medi(v.med);
  if (v.tipo === 'vacuna') return 'Vacuna' + (v.vacuna ? ' · ' + v.vacuna : '') + (v.dosis ? ' (' + v.dosis + ')' : '');
  if (v.tipo === 'urgencias' || v.tipo === 'ingreso') return TIPO_V[v.tipo] + (v.lugar ? ' · ' + v.lugar : m ? ' · ' + m.nombre : '');
  return m ? `${m.esp} · ${m.nombre}` : 'Visita';
}

/* ---------- citas ---------- */
/** Todas las citas (visitas con cita y pruebas citadas), ordenadas por fecha y hora,
    con lo necesario para pintarlas. */
export function citas() {
  const a = live('visitas').filter(v => v.estado === 'cita').map(v => ({
    k: 'visitas', id: v.id, fecha: v.fecha, hora: v.hora, tipo: tipoV(v), titulo: vTitulo(v), p: epPer(v.ep),
    lugar: v.lugar || '', lugar2: v.lugar2 || '', red: v.red || '', ep: v.ep, epT: epi(v.ep)?.titulo || '', prep: v.prep || '', med: medi(v.med)
  }));
  const b = live('pruebas').filter(x => x.estado === 'citada' && x.fecha).map(x => ({
    k: 'pruebas', id: x.id, fecha: x.fecha, hora: x.hora, tipo: tipoP(x), titulo: x.nombre, p: epPer(x.ep),
    lugar: x.lugar || '', lugar2: x.lugar2 || '', red: x.red || '', ep: x.ep, epT: epi(x.ep)?.titulo || '', prep: x.prep || '', med: null
  }));
  return a.concat(b).sort((x, y) => (x.fecha + (x.hora || '')).localeCompare(y.fecha + (y.hora || '')));
}

/** Ingresos en curso: ya empezaron y todavía no tienen fecha de alta. */
export const ingresados = () => live('visitas').filter(v => v.tipo === 'ingreso' && v.estado === 'hecha' && !v.fin && v.fecha <= HOY)
  .sort((a, b) => a.fecha.localeCompare(b.fecha));

/** Tareas de pedir cita que ya se pidieron: se espera a que llamen y nunca están atrasadas. */
export const esperandoLlamada = t => t.tipo === 'cita' && !!t.esperando;

/* ---------- sugerencias ---------- */
/** Lugares ya usados en otras citas y pruebas, para sugerirlos. No dependen del médico. */
export const usados = campo => [...new Set(['visitas', 'pruebas'].flatMap(k => live(k).map(x => String(x[campo] || '').trim())).filter(Boolean))]
  .sort((a, b) => a.localeCompare(b, 'es'));

/** Dispositivos que han cambiado algo, con su último cambio, el más reciente primero. */
export function devices() {
  const m = {};
  for (const k in D) live(k).forEach(x => { if (x.por && (!m[x.por] || m[x.por] < x.act)) m[x.por] = x.act; });
  if (!m[C.device]) m[C.device] = Date.now();
  return Object.entries(m).sort((a, b) => b[1] - a[1]);
}

/** Opciones del desplegable de red de salud. */
export const redOpts = () => [['', 'Sin indicar']].concat(live('redes').map(r => [r.id, r.nombre]));
