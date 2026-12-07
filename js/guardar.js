/* Del formulario a los datos: borrador inicial de cada formulario y cómo se guarda.
   La validación está en validacion.js; aquí solo se crea o cambia lo que toca. */

import { uid, lines, T } from './util.js';
import { HOY, fshort } from './fechas.js';
import { D, C, S, ui, stamp } from './estado.js';
import { get, live, epi, medi, esCita } from './datos.js';
import { write, LECTOR } from './acciones.js';
import { extension, nombreInforme, queInforme } from './informes.js';
import { subirInforme } from './google/drive.js';
import { validar } from './validacion.js';

/** Borrador con el que se abre un formulario: lo del registro al editar, o valores por defecto. */
export function initDraft(s) {
  const d = {}, f = s.t.slice(5);
  if (f === 'visita') {
    if (s.id) {
      const v = get('visitas', s.id);
      Object.assign(d, { fin: v.fin || '', tipo: v.tipo || '', red: v.red || '', lugar: v.lugar || '', lugar2: v.lugar2 || '', vacuna: v.vacuna || '', dosis: v.dosis || '', estado: v.estado, ep: v.ep, persona: epi(v.ep)?.persona, med: v.med, fecha: v.fecha, hora: v.hora, prep: v.prep || '', dijo: v.dijo });
    } else {
      d.tipo = s.tipo || ''; d.estado = s.estado || 'hecha'; d.fecha = d.estado === 'hecha' ? HOY : ''; d.hora = '';
      // en un episodio, se propone el médico de la última visita
      const last = s.ep && live('visitas').filter(v => v.ep === s.ep).sort((a, b) => b.fecha.localeCompare(a.fecha))[0];
      if (last) d.med = last.med;
    }
  }
  if (f === 'prueba') { d.estado = 'pedida'; d.tipo = s.tipo || ''; d.red = ''; }
  if (f === 'red') { if (s.id) { const r = get('redes', s.id); Object.assign(d, { nombre: r.nombre, h: r.h, logo: r.logo }); } else d.h = 'r4'; }
  if (f === 'med') { if (s.id) { const r = get('med', s.id); Object.assign(d, { farmaco: r.farmaco, pauta: r.pauta, medico: r.medico, ini: r.ini, fin: r.fin }); } else d.ini = HOY; }
  if (f === 'episodio') {
    if (s.id) { const e = get('episodios', s.id); Object.assign(d, { persona: e.persona, titulo: e.titulo, prev: e.prev, notas: e.notas }); }
    else d.persona = s.persona || S.pf || live('personas')[0]?.id;
  }
  if (f === 'medico' && s.id) { const m = get('medicos', s.id); Object.assign(d, { nombre: m.nombre, esp: m.esp, tel: m.tel, notas: m.notas }); }
  if (f === 'persona' && s.id) d.nombre = get('personas', s.id).nombre;
  if (f === 'doc') {
    // desde una prueba: esa prueba y, si ya se hizo, su fecha
    const x = s.prueba && get('pruebas', s.prueba), v = s.vis && get('visitas', s.vis);
    const fecha = v ? v.fin || v.fecha : x && x.fecha;   // la del alta, la de la visita o la de la prueba
    Object.assign(d, { modo: 'subir', prueba: x ? x.id : '', fecha: fecha && fecha <= HOY ? fecha : HOY });
  }
  return d;
}

/** Borrador de la ficha de una prueba (la ficha es también su formulario). */
export const draftPrueba = x => ({ fecha: x.fecha, hora: x.hora, red: x.red || '', lugar: x.lugar, lugar2: x.lugar2 || '', prep: x.prep, res: x.res });

/** Id del episodio: el fijo, el elegido o uno nuevo que se crea ahora. */
function mkEp(s) {
  const d = s.d;
  if (s.ep) return s.ep;
  if (d.ep !== '__new') return d.ep;
  const e = stamp({ id: uid(), persona: d.persona, titulo: T(d.epNuevo), estado: 'abierto', ini: HOY, fin: '', prev: '', notas: '' });
  D.episodios.push(e); return e.id;
}
/** Id del médico del campo n: el elegido, ninguno o uno nuevo que se crea ahora. */
function mkMed(d, n) {
  if (d[n] !== '__new') return d[n] || '';
  const m = stamp({ id: uid(), nombre: T(d.mNombre), esp: T(d.mEsp) || 'Sin especialidad', red: '', centro: '', tel: '', notas: '' });
  D.medicos.push(m); return m.id;
}
const nuevo = (k, o) => { const x = stamp(Object.assign({ id: uid() }, o)); D[k].push(x); return x; };
const cambiar = (x, o) => stamp(Object.assign(x, o));
/** Crea o cambia según haya id. */
const guardarEn = (k, s, o) => s.id ? cambiar(get(k, s.id), o) : nuevo(k, o);

/* ---------- qué se guarda en cada formulario: [mensaje, cambio] ---------- */
const GUARDAR = {
  pruebas(s) {
    const d = s.d;
    return ['Prueba guardada', () => cambiar(get('pruebas', s.id), { fecha: d.fecha || '', hora: d.hora || '', red: d.red || '', lugar: T(d.lugar), lugar2: T(d.lugar2), prep: T(d.prep), res: T(d.res) })];
  },
  'form-red'(s) {
    const d = s.d;
    return ['Red de salud guardada', () => guardarEn('redes', s, { nombre: T(d.nombre), h: d.h || 'r4', logo: d.logo || '' })];
  },
  'form-visita'(s) {
    const d = s.d, vac = d.tipo === 'vacuna', hecha = d.estado === 'hecha';
    const msg = (s.id ? 'Guardado' : s.fromTask ? 'Cita apuntada y tarea cerrada'
      : vac ? (d.estado === 'cita' ? 'Cita de vacuna apuntada' : 'Vacuna apuntada')
        : d.tipo === 'urgencias' ? 'Urgencias guardadas' : d.tipo === 'ingreso' ? (d.estado === 'cita' ? 'Ingreso programado apuntado' : d.fin ? 'Ingreso y alta guardados' : 'Ingreso apuntado')
          : d.tipo === 'intervencion' ? 'Intervención apuntada' : d.estado === 'cita' ? 'Cita apuntada' : 'Consulta guardada') + (s.subido ? ', con su informe' : '');
    return [msg, () => {
      const ep = mkEp(s), m = mkMed(d, 'med');
      const conPrep = d.tipo === 'intervencion' || d.tipo === 'ingreso';
      const campos = { ep, tipo: d.tipo || '', med: m, red: d.red || '', lugar: T(d.lugar), lugar2: T(d.lugar2), vacuna: vac ? T(d.vacuna) : '', dosis: vac ? T(d.dosis) : '', fecha: d.fecha, hora: d.hora || '', estado: d.estado, fin: d.tipo === 'ingreso' && hecha ? d.fin || '' : '' };
      // el informe recién subido (de alta, de urgencias…) queda colgado de la visita
      const informe = vis => s.subido && nuevo('docs', { ep, vis, titulo: nombreDelInforme(s), url: s.subido, fecha: d.fin || d.fecha, prueba: '' });
      if (s.id) { cambiar(get('visitas', s.id), Object.assign(campos, { prep: conPrep ? T(d.prep) : '', dijo: T(d.dijo) })); informe(s.id); return; }
      const v = nuevo('visitas', Object.assign(campos, { prep: conPrep && d.estado === 'cita' ? T(d.prep) : '', dijo: hecha ? T(d.dijo) : '' }));
      informe(v.id);
      // lo que sale de la visita: siguiente dosis, pruebas pedidas, medicamento y tareas
      if (vac && hecha && d.proxDosis) nuevo('tareas', { ep, vis: v.id, texto: `Pedir cita: vacuna ${T(d.vacuna).toLowerCase()}, siguiente dosis (hacia ${fshort(d.proxDosis)})`, tipo: 'cita', med: '', esperando: '', hecha: false });
      if (hecha && !vac) {
        lines(d.pruebas).forEach(t => nuevo('pruebas', { ep, vis: v.id, nombre: t, estado: 'pedida', fecha: '', hora: '', lugar: '', prep: '', res: '' }));
        if (T(d.farmaco)) nuevo('med', { ep, vis: v.id, medico: m, farmaco: T(d.farmaco), pauta: T(d.pauta), ini: d.fecha, fin: '' });
      }
      lines(d.tareas).forEach(t => nuevo('tareas', { ep, vis: v.id, texto: t, tipo: esCita(t) ? 'cita' : '', med: esCita(t) ? m : '', esperando: '', hecha: false }));
      // si viene de «Pedir cita…», la tarea se cierra y apunta a la cita
      if (s.fromTask) { const t = get('tareas', s.fromTask); if (t) cambiar(t, { hecha: true, cita: v.id }); }
    }];
  },
  'form-prueba'(s) {
    const d = s.d, citada = d.estado === 'citada';
    return [d.tipo === 'analitica' ? 'Analítica apuntada' : 'Prueba apuntada', () => nuevo('pruebas', {
      ep: mkEp(s), vis: '', tipo: d.tipo || '', nombre: T(d.nombre) || 'Analítica', estado: d.estado,
      fecha: citada ? d.fecha : '', hora: citada ? d.hora || '' : '', red: d.red || '', lugar: T(d.lugar), lugar2: T(d.lugar2), prep: T(d.prep), res: ''
    })];
  },
  'form-tarea'(s) {
    const d = s.d;
    return ['Tarea apuntada', () => nuevo('tareas', { ep: mkEp(s), vis: '', texto: T(d.texto), tipo: d.tipo || '', med: d.tipo === 'cita' ? mkMed(d, 'med') : '', esperando: '', hecha: false })];
  },
  'form-med'(s) {
    const d = s.d;
    return ['Medicamento guardado', () => {
      const m = mkMed(d, 'medico'), o = { farmaco: T(d.farmaco), pauta: T(d.pauta), medico: m, ini: d.ini || '', fin: d.fin || '' };
      if (s.id) cambiar(get('med', s.id), o);
      else nuevo('med', Object.assign({ ep: mkEp(s), vis: '' }, o, { ini: d.ini || HOY }));
    }];
  },
  'form-doc'(s) {
    const d = s.d, enlace = d.modo === 'enlace';
    return [enlace ? 'Informe añadido' : 'Informe subido', () => nuevo('docs', { ep: mkEp(s), vis: s.vis || '', titulo: T(d.titulo), url: enlace ? T(d.url) : s.subido, fecha: d.fecha || HOY, prueba: d.prueba || '' })];
  },
  'form-episodio'(s) {
    const d = s.d, o = { persona: d.persona, titulo: T(d.titulo), prev: d.prev || '', notas: T(d.notas) };
    return [s.id ? 'Episodio guardado' : 'Episodio creado', () => {
      if (s.id) { cambiar(get('episodios', s.id), o); return; }
      const e = nuevo('episodios', Object.assign({ estado: 'abierto', ini: HOY, fin: '' }, o));
      S.sheets.push({ t: 'episodios', id: e.id, d: {} }); S.anim = S.sheets.length - 1;   // se abre el episodio nuevo
    }];
  },
  'form-medico'(s) {
    const d = s.d;
    return ['Médico guardado', () => guardarEn('medicos', s, { nombre: T(d.nombre), esp: T(d.esp), tel: T(d.tel), notas: T(d.notas) })];
  },
  'form-persona'(s) {
    const d = s.d;
    return ['Familiar guardado', () => s.id ? cambiar(get('personas', s.id), { nombre: T(d.nombre) }) : nuevo('personas', { nombre: T(d.nombre), h: live('personas').length % 5 + 1 })];
  }
};

/** Valida y guarda la ficha s (la de arriba). Si hay error, lo enseña en la ficha. */
export function saveForm(s) {
  if (!GUARDAR[s.t]) return false;
  const err = validar(s, s.t === 'pruebas' ? get('pruebas', s.id)?.estado : undefined);
  if (err) { s.err = err; ui.renderSheets(); return false; }
  const [msg, cambio] = GUARDAR[s.t](s);
  S.sheets = S.sheets.filter(x => x !== s);
  return write(cambio, msg);
}

/** Nombre (sin extensión) del informe que se sube: el escrito en el formulario de informe o,
    en una visita, el propuesto con la fecha (de alta si la hay), el episodio y de qué es. */
export function nombreDelInforme(s) {
  const d = s.d;
  if (s.t === 'form-doc') return T(d.titulo);
  const ep = s.ep || d.ep, episodio = ep === '__new' ? T(d.epNuevo) : epi(ep)?.titulo;
  return nombreInforme({ fecha: d.fin || d.fecha, episodio, prueba: queInforme(d, d.med === '__new' ? T(d.mEsp) : medi(d.med)?.esp) });
}

/** Informe con archivo: primero se sube a Drive y, si sale bien, se guarda como los demás. */
export async function guardarInforme(s) {
  if (s.subiendo) return false;
  if (C.lector) { ui.toast(LECTOR); return false; }
  const fallo = m => { s.subiendo = false; s.err = m; ui.renderSheets(); return false; };
  const err = validar(s);
  if (err) return fallo(err);
  if (!s.subido) {
    if (navigator.onLine === false) return fallo(s.t === 'form-doc'
      ? 'Sin conexión: para subir el informe hace falta internet. Si ya está en Drive, elige «Ya está en Drive» y pega el enlace.'
      : 'Sin conexión: para subir el informe hace falta internet. Quita el archivo para guardar sin él y adjúntalo luego desde la visita.');
    s.subiendo = true; s.err = ''; ui.renderSheets();
    const a = s.d.archivo;
    try {
      const r = await subirInforme(a, nombreDelInforme(s) + extension(a.name, a.type), C.sheetId);
      s.subido = r.url; s.compartido = r.compartido;
    } catch (e) { return fallo(e.message || 'No se ha podido subir el informe.'); }
    s.subiendo = false;
  }
  const ok = saveForm(s);   // aunque se haya cerrado la ficha mientras subía
  if (ok && s.compartido === false) ui.toast('Informe subido, pero no se ha podido compartir: de momento solo lo ves tú.');
  return ok;
}
