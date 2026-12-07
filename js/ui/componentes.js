/* Piezas de HTML que se repiten en varias pantallas. Devuelven texto HTML;
   todo dato que viene de la hoja pasa por esc(). */

import { esc } from '../util.js';
import { ic } from '../iconos.js';
import { HOY, YEAR, DIAS, MES, dt, fdate, fshort, fmonth, rel, hace, cuando } from '../fechas.js';
import { C } from '../estado.js';
import { live, redOf, epi, epPer, medi, citas, esPrivado, raw } from '../datos.js';
import { gcal, mapsUrl, esLogo } from '../enlaces.js';

/** Círculo con la inicial y el color de la persona. */
export const av = (p, s = 36) => `<span class="av h${p.h || 0}" aria-hidden="true" style="width:${s}px;height:${s}px;font-size:${Math.round(s * .42)}px">${esc((p.nombre || '?')[0])}</span>`;

/** Etiqueta de la red de salud, con su logo si lo tiene. */
export function badge(rid, big) {
  const r = redOf(rid); if (!r) return '';
  return `<span class="red ${esc(r.h)}${big ? ' big' : ''}">${esLogo(r.logo) ? `<img src="${r.logo}" alt="">` : `<b aria-hidden="true">${esc(r.nombre[0])}</b>`}${esc(r.nombre)}</span>`;
}

const TAGC = { 'Consulta': 'tv', 'Intervención': 'ti', 'Urgencias': 'tu', 'Ingreso': 'tin', 'Vacuna': 'tvac', 'Prueba': '', 'Analítica': 'ta' };
/** Etiqueta de color del tipo de cita. */
export const tagT = t => `<span class="tag ${TAGC[t] || ''}">${t}</span>`;

/** Candado junto al nombre de lo privado. */
export const candado = (k, x) => esPrivado(k, x) ? ` <span class="lockb" title="Privado">${ic('lock', 14)}</span>` : '';

export const telLink = m => m && m.tel ? `<a class="b2 tel" href="tel:${esc(m.tel.replace(/\s/g, ''))}">${ic('phone', 18)}<span>Llamar<small>${esc(m.tel)}</small></span></a>` : '';

export const metaLine = x => `<p class="meta">Apuntado desde ${esc(x.por)} · ${esc(hace(x.act))}</p>`;

const dateBlock = c => {
  const d = dt(c.fecha);
  return `<span class="when"><small>${DIAS[d.getDay()]}</small><b>${d.getDate()}</b><small>${MES[d.getMonth()]}${c.fecha.slice(0, 4) !== YEAR ? ' ’' + c.fecha.slice(2, 4) : ''}</small></span>`;
};

/** Fila de una cita en listas. timeOnly: solo la hora (para «Hoy» y «Mañana»). */
export const rowCita = (c, timeOnly) => `<button class="row cita" data-a="open" data-k="${c.k}" data-id="${c.id}">${timeOnly ? `<span class="when h"><b>${esc(c.hora || '—')}</b></span>` : dateBlock(c)}<span class="txt"><span class="t">${esc(c.titulo)}</span>
<span class="s who2">${av(c.p, 20)}<span>${esc(c.p.nombre)} · ${esc(c.epT)}</span></span>
<span class="s">${timeOnly ? '' : `<b>${esc(c.hora || '')}</b>${c.lugar ? ' · ' : ''}`}${esc(c.lugar)}</span>${c.lugar2 ? `<span class="s">${esc(c.lugar2)}</span>` : ''}
${c.red || c.prep ? `<span class="rl" style="gap:6px;flex-wrap:wrap">${c.red ? badge(c.red) : ''}${c.prep ? `<span class="prepc">${ic('warn', 14)} Preparación</span>` : ''}</span>` : ''}</span>${tagT(c.tipo)}</button>`;

/** La próxima cita, en grande, con lo necesario para ir. */
export function heroCita(c) {
  const tel = c.med && c.med.tel;
  return `<article class="hero"><div class="hh"><span class="hwhen">${esc(cuando(c.fecha))}</span>${tagT(c.tipo)}</div>
<button class="hmain" data-a="open" data-k="${c.k}" data-id="${c.id}"><span class="hdate"><b>${esc(c.hora || '—')}</b><span>${esc(fdate(c.fecha))}</span></span><span class="txt"><span class="t" style="font-size:19px">${esc(c.titulo)}</span><span class="s who2">${av(c.p, 22)}<span>${esc(c.p.nombre)} · ${esc(c.epT)}</span></span></span></button>
${c.lugar || c.red || c.lugar2 ? `<div class="hplace">${c.red ? badge(c.red, true) : ''}<span>${esc(c.lugar)}${c.lugar2 ? `<br><b>${esc(c.lugar2)}</b>` : ''}</span></div>` : ''}
${c.prep ? `<div class="hprep">${ic('warn', 18)}<span><b>Preparación:</b> ${esc(c.prep)}</span></div>` : ''}
<div class="hact"><a class="b2" href="${esc(gcal(c))}" target="_blank" rel="noopener">${ic('cal', 18)} Calendario</a>${c.lugar ? `<a class="b2" href="${esc(mapsUrl(c.lugar))}" target="_blank" rel="noopener">${ic('ext', 18)} Cómo llegar</a>` : ''}${tel ? `<a class="b2" href="tel:${esc(tel.replace(/\s/g, ''))}">${ic('phone', 18)} Llamar</a>` : ''}</div></article>`;
}

/** Tarea con casilla. corto: sin persona ni episodio (dentro de la ficha del episodio). */
export function tareaRow(t, corto) {
  const e = epi(t.ep);
  const sub = corto ? '' : `${esc(epPer(t.ep).nombre)} · ${esc(e?.titulo || '')}`;
  const esp = t.tipo === 'cita' && t.esperando ? `La pediste ${esc(rel(t.esperando))}: esperando que llamen` : '';
  return `<label class="chk"><input type="checkbox" data-a="tarea" data-id="${t.id}" aria-label="${esc(t.texto)}"><span style="flex:1"><span class="t">${esc(t.texto)}</span>${sub ? `<span class="s">${sub}</span>` : ''}${esp ? `<span class="s">${esp}</span>` : ''}${!corto && t.por !== C.device ? `<span class="s">Apuntada desde ${esc(t.por)}</span>` : ''}</span>${t.tipo === 'cita' ? `<span class="tag tv">${t.esperando ? 'Esperando' : 'Cita'}</span>` : ''}</label>`;
}

/** Fila de un medicamento. */
export function medRow(r) {
  const m = medi(r.medico);
  return `<button class="li" data-a="form" data-f="med" data-id="${r.id}">${ic('pill', 20)}<div><p class="t">${esc(r.farmaco)}</p><p class="s">${esc(r.pauta)}${m ? ' · ' + esc(m.nombre) : ''}</p><p class="s">${esc(epi(r.ep)?.titulo || '')}${r.fin ? ` · hasta ${esc(fshort(r.fin))}` : ' · sin fecha de fin'}</p></div></button>`;
}

/** Tarjeta de un episodio, con su próxima cita o la revisión prevista. */
export function epCard(e) {
  const n = citas().find(c => c.ep === e.id && c.fecha >= HOY);
  const esps = [...new Set(live('visitas').filter(v => v.ep === e.id).map(v => medi(v.med)?.esp).filter(Boolean))];
  const nx = n ? `<span class="next">${ic('cal', 18)} ${esc(fdate(n.fecha))}${n.hora ? ', ' + esc(n.hora) : ''} · ${esc(n.titulo)}</span>`
    : e.estado === 'abierto' && e.prev ? `<span class="next ${e.prev < HOY ? 'late' : 'soft'}">${ic('cal', 18)} Revisión prevista en ${esc(fmonth(e.prev))}${e.prev < HOY ? ' · atrasada' : ''}</span>` : '';
  return `<button class="card" data-a="open" data-k="episodios" data-id="${e.id}"><span class="t">${esc(e.titulo)}${candado('episodios', e)}</span><span class="s">${e.estado === 'abierto' ? 'Desde' : 'Del'} ${esc(fshort(e.ini))}${e.fin ? ' al ' + esc(fshort(e.fin)) : ''}${esps.length ? ' · ' + esc(esps.join(', ')) : ''}</span>${nx}</button>`;
}

/** Botón para marcar o quitar «privado». */
export function privBtn(k, x) {
  if (k === 'episodios') { const p = raw('personas', x.persona); if (p && p.privado) return `<p class="meta">${ic('lock', 14)} Privado porque ${esc(p.nombre)} está marcada como privada.</p>`; }
  return x.privado
    ? `<button class="b2" data-a="priv" data-k="${k}" data-id="${x.id}" data-v="0">${ic('lock', 18)} Quitar «privado»</button><p class="meta">Se oculta en los dispositivos con PIN hasta que alguien lo meta.</p>`
    : `<button class="b2" data-a="priv" data-k="${k}" data-id="${x.id}" data-v="1">${ic('lock', 18)} Marcar como privado</button>`;
}
