/* Campos de formulario. d es el borrador de la ficha (s.d): cada campo lee de ahí su valor
   y eventos.js escribe ahí lo que se teclea (por el atributo name). */

import { esc } from '../util.js';
import { ic } from '../iconos.js';
import { ACEPTA, tamano } from '../informes.js';
import { S } from '../estado.js';
import { live, per, epi, usados } from '../datos.js';

export const fv = (d, n) => esc(d[n] ?? '');

export const inp = (d, n, l, type = 'text', ph = '') => `<label class="f"><span>${l}</span><input name="${n}" type="${type}" value="${fv(d, n)}"${ph ? ` placeholder="${esc(ph)}"` : ''}></label>`;

/** Texto con sugerencias de lo ya usado en ese campo (lugares). */
export const inpL = (d, n, l, ph) => `<label class="f"><span>${l}</span><input name="${n}" type="text" value="${fv(d, n)}" placeholder="${esc(ph)}" list="dl-${n}" autocomplete="off"></label><datalist id="dl-${n}">${usados(n).map(v => `<option value="${esc(v)}"></option>`).join('')}</datalist>`;

export const ta = (d, n, l, ph = '') => `<label class="f"><span>${l}</span><textarea name="${n}" rows="3"${ph ? ` placeholder="${esc(ph)}"` : ''}>${fv(d, n)}</textarea></label>`;

/** Desplegable. Al cambiar repinta la ficha (data-rr), porque puede enseñar u ocultar campos. */
export const sel = (d, n, l, opts) => `<label class="f"><span>${l}</span><select name="${n}" data-rr="1">${opts.map(([v, t]) => `<option value="${esc(v)}"${d[n] === v ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select></label>`;

/** Botones de opción única. */
export const seg = (d, n, l, opts, cls = '') => `<div class="f"><span>${l}</span><div class="seg${cls ? ' ' + cls : ''}" role="radiogroup" aria-label="${esc(l)}">${opts.map(([v, t]) => `<button type="button" role="radio" aria-checked="${d[n] === v}" data-a="dset" data-n="${n}" data-v="${v}">${esc(t)}</button>`).join('')}</div></div>`;

export const errP = s => s.err ? `<p class="ferr">${esc(s.err)}</p>` : '';
export const saveBtn = (l = 'Guardar') => `<div class="foot"><button class="b1" data-a="save">${l}</button></div>`;

export const lugares = (d, ph1 = 'Hospital universitario', l1 = 'Dónde', ph2 = 'Pabellón 2, planta 3, consulta 14') =>
  inpL(d, 'lugar', l1, ph1) + inpL(d, 'lugar2', 'Dónde exactamente (opcional)', ph2);

/** Persona y episodio. Si la ficha viene de un episodio, es fijo. Las vacunas van por defecto
    a un episodio «Vacunas» de la persona (se crea si no hay). */
export function epField(s) {
  const d = s.d;
  if (s.ep) { const e = epi(s.ep); return `<div class="f"><span>Episodio</span><p class="fixed">${esc(e?.titulo)} · ${esc(per(e?.persona).nombre)}</p></div>`; }
  const ps = live('personas');
  if (!ps.length) return `<p class="hint">Primero añade a alguien de la familia.</p><button type="button" class="b2" data-a="form" data-f="persona">+ Añadir familiar</button>`;
  if (!d.persona) d.persona = S.pf || ps[0]?.id || '';
  const eps = live('episodios').filter(e => e.persona === d.persona && (e.estado === 'abierto' || e.id === d.ep));
  if (d.ep === undefined && d.tipo === 'vacuna') { const vv = eps.find(e => /vacun/i.test(e.titulo)); d.ep = vv ? vv.id : '__new'; if (!vv && !d.epNuevo) d.epNuevo = 'Vacunas'; }
  if (d.ep !== '__new' && !eps.some(e => e.id === d.ep)) d.ep = eps[0]?.id || '__new';
  return `<div class="f"><span>¿Para quién?</span><div class="pills">${ps.map(p => `<button type="button" class="pill" aria-pressed="${d.persona === p.id}" data-a="dset" data-n="persona" data-v="${p.id}">${esc(p.nombre)}</button>`).join('')}</div></div>
${sel(d, 'ep', '¿De qué episodio?', eps.map(e => [e.id, e.titulo]).concat([['__new', '+ Episodio nuevo…']]))}${d.ep === '__new' ? inp(d, 'epNuevo', 'Nombre del episodio nuevo', 'text', 'Dolor de rodilla') : ''}`;
}

/** Médico de una lista, o uno nuevo con nombre y especialidad. */
export function medField(d, n, l, opcional) {
  const ms = live('medicos').sort((a, b) => a.esp.localeCompare(b.esp));
  if (d[n] === undefined) d[n] = opcional ? '' : (ms[0]?.id || '__new');
  return sel(d, n, l, (opcional ? [['', 'Sin médico']] : []).concat(ms.map(m => [m.id, `${m.nombre} · ${m.esp}`]), [['__new', '+ Médico nuevo…']]))
    + (d[n] === '__new' ? `<div class="two">${inp(d, 'mNombre', 'Nombre', 'text', 'Dra. García')}${inp(d, 'mEsp', 'Especialidad', 'text', 'Cardiología')}</div>` : '');
}

/** Archivo de informe (foto o PDF) que se sube a Drive al guardar. nombre: cómo se llamará en Drive. */
export const campoArchivo = (d, l, nombre) => `<div class="f"><span>${l}</span>
<label class="b2 filebtn" style="cursor:pointer;position:relative">${ic('doc', 18)} ${d.archivo ? 'Cambiar archivo' : 'Hacer foto o elegir archivo'}<input type="file" name="archivo" accept="${ACEPTA}" style="position:absolute;opacity:0;width:1px;height:1px"></label>
${d.archivo ? `<p class="fixed">${esc(d.archivo.name)} · ${esc(tamano(d.archivo.size))}</p><button type="button" class="linkb" data-a="dset" data-n="archivo" data-v="">Quitar el archivo</button>` : ''}
${nombre ? `<p class="hint">Se guardará en tu Drive como «${esc(nombre)}», en la carpeta de informes que se comparte con quien tenga la hoja.</p>` : ''}</div>`;
