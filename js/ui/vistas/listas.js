/* Agenda, Familia y Médicos. */

import { esc, capital } from '../../util.js';
import { ic } from '../../iconos.js';
import { HOY, iso, aLunes, fdate, fmonth } from '../../fechas.js';
import { S } from '../../estado.js';
import { live, per, fp, citas } from '../../datos.js';
import { av, candado, rowCita } from '../componentes.js';

/** Grupo de la agenda para una fecha: Hoy, Mañana, Esta semana, La semana que viene, Este mes o el mes. */
export function grupoAgenda(f) {
  const finSem = iso(aLunes() + 6), finSig = iso(aLunes() + 13);
  return f === HOY ? 'Hoy' : f === iso(1) ? 'Mañana' : f <= finSem ? 'Esta semana' : f <= finSig ? 'La semana que viene'
    : f.slice(0, 7) === HOY.slice(0, 7) ? 'Este mes' : capital(fmonth(f.slice(0, 7) + '-01'));
}

export function vAgenda() {
  const cs = citas().filter(c => fp(c.p.id) && c.fecha >= HOY);
  if (!cs.length) return '<p class="empty">No hay citas próximas.</p>';
  const g = [];
  cs.forEach(c => { const k = grupoAgenda(c.fecha); let b = g.find(x => x.k === k); if (!b) g.push(b = { k, cs: [] }); b.cs.push(c); });
  return `<p class="hint" style="margin-top:-6px">${cs.length} cita${cs.length !== 1 ? 's' : ''} próxima${cs.length !== 1 ? 's' : ''}${S.pf ? ' de ' + esc(per(S.pf).nombre) : ''}</p>`
    + g.map(b => `<section class="sec"><h3>${esc(b.k)}</h3><div class="list">${b.cs.map(c => rowCita(c, b.k === 'Hoy' || b.k === 'Mañana')).join('')}</div></section>`).join('')
    + '<p class="hint">Cada cita tiene su botón «Añadir a Google Calendar». La app no pide permiso sobre tu calendario.</p>';
}

export function vFamilia() {
  const fila = p => {
    const eps = live('episodios').filter(e => e.persona === p.id && e.estado === 'abierto'), n = citas().filter(c => c.p.id === p.id && c.fecha >= HOY);
    return `<button class="row" data-a="open" data-k="personas" data-id="${p.id}">${av(p, 44)}<span class="txt"><span class="t">${esc(p.nombre)}${candado('personas', p)}</span><span class="s">${eps.length} episodio${eps.length !== 1 ? 's' : ''} abierto${eps.length !== 1 ? 's' : ''}${n.length ? ` · próxima cita ${esc(fdate(n[0].fecha))}` : ''}</span></span>${ic('chev', 20)}</button>`;
  };
  return `<section class="sec"><div class="list">${live('personas').map(fila).join('')}</div>
<button class="add" data-a="form" data-f="persona">+ Añadir familiar</button></section>`;
}

/** Lista de médicos filtrada por la búsqueda (se repinta sola al escribir). */
export function medList() {
  const q = S.q.trim().toLowerCase();
  const ms = live('medicos').filter(m => !q || [m.nombre, m.esp, m.tel].join(' ').toLowerCase().includes(q)).sort((a, b) => a.esp.localeCompare(b.esp));
  return ms.map(m => `<button class="row" data-a="open" data-k="medicos" data-id="${m.id}"><span class="txt"><span class="s" style="font-weight:700;color:var(--acc)">${esc(m.esp)}</span><span class="t">${esc(m.nombre)}</span>${m.tel ? `<span class="s">${esc(m.tel)}</span>` : ''}</span>${ic('chev', 20)}</button>`).join('') || '<p class="empty">Ningún médico coincide.</p>';
}

export function vMedicos() {
  return `<section class="sec"><input class="inp" id="q" type="search" placeholder="Buscar médico o especialidad" aria-label="Buscar médicos" value="${esc(S.q)}"><div class="list" id="mlist">${medList()}</div><button class="add" data-a="form" data-f="medico">+ Nuevo médico</button></section>`;
}
