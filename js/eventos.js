/* Qué pasa al tocar algo. Cada botón lleva data-a="<acción>" y, según el caso, data-id, data-k…
   ACCIONES tiene una función por acción; recibe el elemento tocado y la ficha de arriba. */

import { $ } from './util.js';
import { HOY } from './fechas.js';
import { D, C, S, auth, saveC, stamp } from './estado.js';
import { get, raw, hayPin, locked, pinGuardado } from './datos.js';
import { write, LECTOR, relock, unlock } from './acciones.js';
import { saveForm, draftPrueba, guardarInforme } from './guardar.js';
import { pinOk, pinNuevo, pinValido } from './pin.js';
import { signIn, revocar } from './google/auth.js';
import { openPicker } from './google/picker.js';
import { connect, findSheets, sync, recheck } from './sync.js';
import { borrarCopia } from './almacen.js';
import { toast, renderToast } from './ui/toast.js';
import { render, renderSheets, abrir, cerrar } from './ui/render.js';
import { renderOv } from './ui/bienvenida.js';
import { shareLink } from './ui/compartir.js';
import { PST } from './ui/fichas.js';
import { medList } from './ui/vistas/listas.js';
import { toLogo } from './ui/logo.js';

/** Para Lector: avisa y devuelve true (no se puede cambiar nada). */
const soloLectura = () => { if (C.lector) { toast(LECTOR); return true; } return false; };
const quitarFicha = (t, id) => { S.sheets = S.sheets.filter(s => !(s.t === t && s.id === id)); };
const login = mode => signIn(mode, msg => toast(msg));

async function logout() {
  revocar();
  await borrarCopia();
  location.replace(location.pathname);
}

async function elegirHoja() {
  if (!auth.token || auth.exp <= Date.now() + 60000) { login('auto'); return; }
  try { await openPicker(id => connect(id, 'unir')); }
  catch (e) { S.err = e.message; render(); }
}

const ACCIONES = {
  /* ---------- navegar ---------- */
  tab(el) { S.tab = el.dataset.v; S.sheets = []; window.scrollTo(0, 0); render(); },
  pf(el) { S.pf = el.dataset.v; render(); },
  planw(el) { S.planW = +el.dataset.v; const y = window.scrollY; render(); window.scrollTo(0, y); },
  close() { cerrar(); },
  open(el) {
    const k = el.dataset.k, id = el.dataset.id;
    if (!id && k !== 'dispositivos') return;
    abrir({ t: k, id, d: k === 'pruebas' ? draftPrueba(get('pruebas', id)) : {} });
  },
  closed() { S.closed = !S.closed; renderSheets(); },

  /* ---------- formularios ---------- */
  nuevo() { if (!soloLectura()) abrir({ t: 'nuevo' }); },
  form(el, top) {
    if (soloLectura()) return;
    if (top && top.t === 'nuevo') S.sheets.pop();
    const ds = el.dataset;
    abrir({ t: 'form-' + ds.f, id: ds.id, ep: ds.ep || '', estado: ds.estado || '', tipo: ds.tipo || '', persona: ds.persona || '', prueba: ds.prueba || '', vis: ds.vis || '' });
  },
  /** Botón de opción en un formulario: guarda el valor en el borrador y repinta. */
  dset(el, top) {
    const n = el.dataset.n, v = el.dataset.v, d = top.d;
    d[n] = v;
    if (n === 'estado' && v === 'hecha' && !d.fecha) d.fecha = HOY;
    // al cambiar de persona, o de tipo en una visita nueva, se vuelve a elegir episodio
    if (n === 'persona' || (n === 'tipo' && top.t === 'form-visita' && !top.ep && !top.id)) delete d.ep;
    top.err = ''; renderSheets();
  },
  /** Si hay un archivo que subir (informe, o informe de alta en una visita), primero se sube. */
  save(el, top) { if ((top.t === 'form-doc' && top.d.modo !== 'enlace') || (top.t === 'form-visita' && top.d.archivo)) guardarInforme(top); else saveForm(top); },
  undo() { const u = S.toast && S.toast.undo; S.toast = null; if (u) u(); else renderToast(); },

  /* ---------- tareas, visitas y pruebas ---------- */
  tarea(el, top, ev) {
    ev.preventDefault();
    const t = get('tareas', el.dataset.id);
    if (t.tipo === 'cita') { if (!soloLectura()) abrir({ t: 'pedircita', id: t.id }); return; }
    write(() => stamp(Object.assign(t, { hecha: true })), `Hecho: ${t.texto}`);
  },
  pedir(el) { abrir({ t: 'pedircita', id: el.dataset.id }); },
  /** «Ya tengo cita»: abre la cita nueva; al guardarla se cierra la tarea. */
  tcita(el, top) {
    if (soloLectura()) return;
    const t = get('tareas', el.dataset.id);
    if (top && top.t === 'pedircita') S.sheets.pop();
    abrir({ t: 'form-visita', ep: t.ep, estado: 'cita', fromTask: t.id });
    if (t.med) { S.sheets[S.sheets.length - 1].d.med = t.med; renderSheets(); }
  },
  tespera(el) { const t = get('tareas', el.dataset.id); S.sheets.pop(); write(() => stamp(Object.assign(t, { esperando: HOY })), 'Apuntado: esperando que te llamen'); },
  thecha(el) { const t = get('tareas', el.dataset.id); S.sheets.pop(); write(() => stamp(Object.assign(t, { hecha: true })), `Hecho: ${t.texto}`); },
  vhecha(el) {
    const id = el.dataset.id, v = get('visitas', id);
    if (write(() => stamp(Object.assign(v, { estado: 'hecha' })), v.tipo === 'ingreso' ? 'Ingreso en curso' : 'Visita marcada como hecha')) { quitarFicha('visitas', id); abrir({ t: 'form-visita', id }); }
  },
  pestado(el, top) {
    const x = get('pruebas', el.dataset.id), v = el.dataset.v;
    if (x.estado === v) return;
    write(() => { x.estado = v; if (v === 'hecha' && !x.fecha) x.fecha = HOY; stamp(x); }, `${x.nombre}: ${PST.find(p => p[0] === v)[1].toLowerCase()}`);
    top.d.fecha = x.fecha; top.d.hora = x.hora; renderSheets();
  },
  /** Dar el alta de un ingreso: se abre la visita con la fecha de alta de hoy, para adjuntar el informe. */
  alta(el) {
    if (soloLectura()) return;
    abrir({ t: 'form-visita', id: el.dataset.id });
    S.sheets[S.sheets.length - 1].d.fin = HOY; renderSheets();
  },
  pespera(el) { const x = get('pruebas', el.dataset.id); write(() => stamp(Object.assign(x, { esperando: HOY })), 'Apuntado: esperando que te llamen'); },
  borrar(el) {
    const k = el.dataset.k, x = get(k, el.dataset.id);
    S.sheets.pop();
    write(() => stamp(Object.assign(x, { borrado: Date.now() })), { visitas: 'Visita borrada', pruebas: 'Prueba borrada', medicos: 'Médico borrado', med: 'Medicamento borrado' }[k]);
  },
  cerrarEp(el) { const e = get('episodios', el.dataset.id); write(() => stamp(Object.assign(e, { estado: 'cerrado', fin: HOY })), `Episodio cerrado: ${e.titulo}`); },
  abrirEp(el) { const e = get('episodios', el.dataset.id); write(() => stamp(Object.assign(e, { estado: 'abierto', fin: '' })), 'Episodio reabierto'); },

  /* ---------- privado y PIN ---------- */
  unlock() { abrir({ t: 'pin', mode: 'unlock' }); },
  relock() { S.unlockUntil = Date.now() - 1; relock(); toast('Lo privado vuelve a estar oculto'); },
  pin(el) { if (!soloLectura()) abrir({ t: 'pin', mode: el.dataset.mode }); },
  locksw() {
    if (C.lock !== false) abrir({ t: 'pin', mode: 'lockoff' });
    else { C.lock = true; saveC(); render(); toast('Lo privado se oculta en este dispositivo'); }
  },
  pinok(el, top) { pinSubmit(top); },
  priv(el) {
    const k = el.dataset.k, x = get(k, el.dataset.id), on = el.dataset.v === '1';
    if (on && !hayPin()) { toast('Primero crea un PIN'); abrir({ t: 'pin', mode: 'set' }); return; }
    // si queda oculto en este dispositivo, se cierran las fichas
    if (write(() => stamp(Object.assign(x, { privado: on })), on ? 'Marcado como privado' : 'Ya no es privado') && on && locked()) { S.sheets = []; render(); }
  },

  /* ---------- cuenta, hoja y dispositivo ---------- */
  login() { login(auth.email ? 'auto' : 'select'); },
  relogin() { login('auto'); },
  otra() { login('select'); },
  /** Crear hoja nueva pide confirmación: el primer toque solo avisa. */
  crear() { if (S.confirm !== 'crear') { S.confirm = 'crear'; renderOv(); return; } connect('', 'crear'); },
  picker() { elegirHoja(); },
  usar(el) { connect(el.dataset.id, 'unir'); },
  nuevaigual() { S.found = []; renderOv(); },
  otrahoja() { C.sheetId = ''; S.sheetState = ''; S.err = ''; S.found = null; saveC(); render(); findSheets(); },
  syncnow() { sync().then(() => { toast(S.err || 'Sincronizado'); render(); }); },
  recheck() { recheck().then(() => { render(); toast(C.lector ? 'Sigues siendo Lector en esta hoja' : 'Ya puedes cambiar cosas'); sync(); }, e => toast(e.message)); },
  copy() {
    const fallo = () => toast('No se pudo copiar: cópialo a mano');
    try { navigator.clipboard.writeText(shareLink()).then(() => toast('Enlace copiado'), fallo); } catch (e) { fallo(); }
  },
  devname() { const v = $('#devname').value.trim(); if (!v) return toast('Escribe un nombre'); C.device = v.slice(0, 30); saveC(); toast('Nombre guardado'); render(); },
  empezar() {
    const v = ($('#devIn').value || '').trim();
    if (!v) { $('#devIn').focus(); return; }
    C.device = v.slice(0, 30); saveC(); S.tab = 'inicio'; render(); sync();
  },
  /** Pide confirmación: el primer toque cambia el texto del botón. */
  logout() { if (S.confirm !== 'logout') { S.confirm = 'logout'; render(); return; } logout(); }
};

async function pinSubmit(s) {
  const d = s.d, fail = m => { s.err = m; renderSheets(); };
  if (s.mode !== 'set' && !(await pinOk(d.pin || '', pinGuardado()))) return fail('PIN incorrecto');
  if (s.mode === 'unlock') { S.sheets.pop(); unlock(); render(); return toast('Se ve lo privado durante 5 minutos'); }
  if (s.mode === 'lockoff') { S.sheets.pop(); C.lock = false; saveC(); render(); return toast('Lo privado se ve siempre en este dispositivo'); }
  if (!pinValido(d.n1)) return fail('El PIN nuevo tiene que tener entre 4 y 8 números');
  if (d.n1 !== d.n2) return fail('Los dos PIN nuevos no coinciden');
  const v = await pinNuevo(d.n1);
  S.sheets.pop();
  write(() => { const r = raw('ajustes', 'pin'); if (r) stamp(Object.assign(r, { valor: v })); else D.ajustes.push(stamp({ id: 'pin', valor: v })); }, s.mode === 'set' ? 'PIN creado' : 'PIN cambiado');
}

function onClick(ev) {
  const el = ev.target.closest('[data-a]'); if (!el) return;
  const a = el.dataset.a, top = S.sheets[S.sheets.length - 1];
  if (a !== S.confirm) S.confirm = '';   // las confirmaciones caducan al tocar otra cosa
  const f = ACCIONES[a]; if (f) f(el, top, ev);
}

/** Lo que se teclea en una ficha va a su borrador. */
function onField(ev) {
  const t = ev.target;
  if (t.id === 'q') { S.q = t.value; $('#mlist').innerHTML = medList(); return; }
  const top = S.sheets[S.sheets.length - 1];
  if (!top || !t.name || !t.closest('.sheet')) return;
  if (t.type === 'file') {
    if (ev.type !== 'change' || !t.files[0]) return;
    if (t.name === 'archivo') { top.d.archivo = t.files[0]; top.err = ''; renderSheets(); return; }   // informe: se sube al guardar
    toLogo(t.files[0]).then(u => { top.d.logo = u; renderSheets(); }, () => { top.err = 'No se pudo leer esa imagen. Prueba con un PNG o JPG.'; renderSheets(); });
    return;
  }
  top.d[t.name] = t.value;
  if (top.t === 'form-doc' && t.name === 'titulo') top.d.tituloTocado = '1';   // deja de proponer el nombre
  if (top.err) { top.err = ''; const e = t.closest('.sheet').querySelector('.ferr'); if (e) e.remove(); }
  if (ev.type === 'change' && t.dataset.rr) renderSheets();
}

export function escuchar() {
  document.addEventListener('click', onClick);
  document.addEventListener('input', onField);
  document.addEventListener('change', onField);
  document.addEventListener('keydown', ev => { if (ev.key === 'Escape' && S.sheets.length) cerrar(); });
}
