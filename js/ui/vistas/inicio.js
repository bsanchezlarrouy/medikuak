/* Inicio: lo atrasado, el horario de dos semanas, la próxima cita, lo pendiente y lo que se espera. */

import { esc } from '../../util.js';
import { ic } from '../../iconos.js';
import { HOY, iso, dt, aLunes, minutos, fshort, fdate, rel, diasEntre } from '../../fechas.js';
import { S } from '../../estado.js';
import { live, per, epi, epPer, medi, fp, citas, tipoP, esperandoLlamada, ingresados } from '../../datos.js';
import { av, tagT, telLink, rowCita, heroCita, tareaRow } from '../componentes.js';

/* ---------- horario de dos semanas: esta y la que viene, de lunes a domingo, cada cita en su hora ---------- */
const ALTO = 300;   // px del cuerpo de cada día

function semanas() {
  const cs = citas().filter(c => fp(c.p.id)), l0 = aLunes();
  return [0, 1].map(w => {
    const ini = iso(l0 + 7 * w), fin = iso(l0 + 7 * w + 6);
    return { w, ini, fin, l: cs.filter(c => c.fecha >= ini && c.fecha <= fin) };
  });
}

/** Horas que se enseñan: de 8 a 20, ampliando si alguna cita cae fuera. */
function franja(todas) {
  const hs = todas.map(c => minutos(c.hora)).filter(x => x != null);
  const h0 = Math.min(8, ...hs.map(x => Math.floor(x / 60))), h1 = Math.max(20, ...hs.map(x => Math.ceil(x / 60 + 1.5)));
  return { h0, h1, px: ALTO / ((h1 - h0) * 60) };
}

/** Bloque de una cita. Si otra cita del mismo día está a menos de 90 min, cada una ocupa media columna. */
function bloque(c, k, l, { h0, px }) {
  const m0 = x => minutos(x.hora) ?? h0 * 60;
  const m = m0(c), antes = k ? m0(l[k - 1]) : null, despues = k < l.length - 1 ? m0(l[k + 1]) : null;
  const der = antes != null && m - antes < 90, izq = despues != null && despues - m < 90;
  return `<button class="pb h${c.p.h || 0}${der || izq ? ' half' : ''}${der ? ' der' : ''}" style="top:${Math.round((m - h0 * 60) * px)}px" data-a="open" data-k="${c.k}" data-id="${c.id}" aria-label="${esc(c.p.nombre)}, ${esc(c.titulo)}, ${esc(fdate(c.fecha))} ${esc(c.hora || '')}"><b>${esc(c.hora || '—')}</b><span>${esc(c.p.nombre)}</span><span class="pt">${esc(c.tipo === 'Consulta' ? c.titulo.split(' · ')[0] : c.tipo)}</span></button>`;
}

function semana(sm, f) {
  const cols = [];
  for (let j = 0; j < 7; j++) {
    const dia = iso(aLunes() + 7 * sm.w + j), d = dt(dia);
    const l = sm.l.filter(c => c.fecha === dia).sort((a, b) => (a.hora || '').localeCompare(b.hora || ''));
    cols.push(`<div class="pcol${dia < HOY ? ' past' : ''}"><div class="phd${dia === HOY ? ' today' : ''}"><span>${'LMXJVSD'[j]}</span><b>${d.getDate()}</b></div><div class="pbody" style="height:${ALTO}px">${l.map((c, k) => bloque(c, k, l, f)).join('')}</div></div>`);
  }
  const marcas = []; for (let h = f.h0; h <= f.h1; h += 4) marcas.push(h);
  const n = sm.l.length;
  return `<div class="pw${sm.w === S.planW ? ' on' : ''}"><div class="pwh"><h4>${sm.w ? 'La semana que viene' : 'Esta semana'}</h4><span class="s">${esc(fshort(sm.ini))} – ${esc(fshort(sm.fin))} · ${n ? n + ' cita' + (n > 1 ? 's' : '') : 'libre'}</span></div>
<div class="pgrid"><div class="paxis" style="height:${ALTO + 34}px">${marcas.map(h => `<span style="top:${Math.round(34 + (h - f.h0) * 60 * f.px)}px">${h}:00</span>`).join('')}</div><div class="pdays">${cols.join('')}</div></div></div>`;
}

export function vPlan() {
  const sms = semanas(), todas = sms[0].l.concat(sms[1].l), f = franja(todas);
  const personas = [...new Map(todas.map(c => [c.p.id, c.p])).values()];
  return `<section class="sec s-plan"><div class="calh"><h3>Próximas dos semanas</h3></div>
<div class="seg pseg" role="tablist">${sms.map(sm => `<button role="tab" aria-selected="${sm.w === S.planW}" aria-checked="${sm.w === S.planW}" data-a="planw" data-v="${sm.w}">${sm.w ? 'La que viene' : 'Esta semana'} · ${sm.l.length}</button>`).join('')}</div>
<div class="plan">${sms.map(sm => semana(sm, f)).join('')}</div>
${personas.length ? `<div class="clegend">${personas.map(p => `<span><i class="h${p.h || 0}"></i>${esc(p.nombre)}</span>`).join('')}</div>` : ''}</section>`;
}

/* ---------- ingresados ahora: lo primero de Inicio ---------- */
function ingresos() {
  const l = ingresados().filter(v => fp(epPer(v.ep).id));
  if (!l.length) return '';
  return `<section class="sec s-ing"><h3>${ic('bed', 20)} Ingresado${l.length > 1 ? 's' : ''}</h3>${l.map(v => {
    const p = epPer(v.ep), n = diasEntre(v.fecha, HOY);
    return `<div class="ingr"><button class="ah" data-a="open" data-k="visitas" data-id="${v.id}" style="all:unset;display:flex;gap:10px;align-items:center;cursor:pointer">${av(p, 34)}<div><p class="t">${esc(p.nombre)} · ${esc(epi(v.ep)?.titulo || '')}</p><p class="s">${esc(v.lugar || 'Hospital')}${v.lugar2 ? ' · ' + esc(v.lugar2) : ''} · ${n ? `${n} día${n > 1 ? 's' : ''}` : 'desde hoy'}</p></div></button>
<button class="b1" data-a="alta" data-id="${v.id}">Dar el alta y adjuntar el informe</button></div>`;
  }).join('')}</section>`;
}

/* ---------- atrasado: revisiones sin cita y citas pasadas sin cerrar ---------- */
function atrasado() {
  const revisiones = live('episodios').filter(e => e.estado === 'abierto' && e.prev && e.prev < HOY && fp(e.persona) && !citas().some(c => c.ep === e.id && c.fecha >= HOY));
  const sinCerrar = live('visitas').filter(v => v.estado === 'cita' && v.fecha < HOY && fp(epPer(v.ep).id));
  if (!revisiones.length && !sinCerrar.length) return '';
  const rev = e => {
    const p = per(e.persona), v = live('visitas').filter(x => x.ep === e.id).sort((a, b) => b.fecha.localeCompare(a.fecha))[0], m = v && medi(v.med);
    return `<div class="alert"><div class="ah">${av(p, 34)}<div><p class="t">Revisión: ${esc(e.titulo)}</p><p class="s">${esc(p.nombre)} · tocaba ${esc(rel(e.prev))} y aún no hay cita</p></div></div><div class="btns">${telLink(m)}<button class="b1 warnb" data-a="form" data-f="visita" data-ep="${e.id}" data-estado="cita">Apuntar cita</button></div></div>`;
  };
  const fue = v => {
    const m = medi(v.med), p = epPer(v.ep);
    const que = v.tipo === 'ingreso' ? 'el ingreso' : `${v.tipo === 'intervencion' ? 'la intervención' : 'la cita'}${m ? ' de ' + esc(m.esp.toLowerCase()) : ''}`;
    return `<div class="alert"><div class="ah">${av(p, 34)}<div><p class="t">¿Fue ${que}?</p><p class="s">${esc(p.nombre)} · estaba citada ${esc(rel(v.fecha))}, a las ${esc(v.hora)}</p></div></div><div class="btns"><button class="b2" data-a="form" data-f="visita" data-id="${v.id}">Cambiar fecha</button><button class="b1 warnb" data-a="vhecha" data-id="${v.id}">Sí, fue</button></div></div>`;
  };
  return `<section class="sec s-atr"><h3 style="color:var(--warn)">${ic('warn', 20)} Atrasado</h3>
${revisiones.map(rev).join('')}
${sinCerrar.map(fue).join('')}</section>`;
}

function proximas() {
  const prox = citas().filter(c => c.fecha >= HOY && fp(c.p.id));
  return `<section class="sec s-prox"><h3>Próximas citas</h3>${prox.length ? heroCita(prox[0]) : '<div class="list"><p class="empty">No hay citas apuntadas.</p></div>'}
${prox.length > 1 ? `<div class="list">${prox.slice(1, 4).map(c => rowCita(c)).join('')}</div>` : ''}${prox.length > 4 ? `<button class="b2" data-a="tab" data-v="agenda">Ver las ${prox.length} citas en la agenda</button>` : ''}</section>`;
}

function porHacer() {
  const tareas = live('tareas').filter(t => !t.hecha && fp(epPer(t.ep).id) && !esperandoLlamada(t));
  const pedir = live('pruebas').filter(x => x.estado === 'pedida' && fp(epPer(x.ep).id) && !x.esperando);
  return `<section class="sec s-hacer"><h3>Por hacer</h3><div class="list">
${tareas.map(t => tareaRow(t)).join('')}
${pedir.map(x => `<button class="row" data-a="open" data-k="pruebas" data-id="${x.id}"><span class="txt"><span class="t">Pedir cita: ${esc(x.nombre)}</span><span class="s">${esc(epPer(x.ep).nombre)} · ${esc(epi(x.ep)?.titulo || '')}</span></span>${tagT(tipoP(x))}</button>`).join('')}
${tareas.length + pedir.length ? '' : '<p class="empty">Nada pendiente.</p>'}</div></section>`;
}

/** Lo que ya se pidió y depende de que llamen: nunca pasa a Atrasado. */
function esperando() {
  const espT = live('tareas').filter(t => !t.hecha && esperandoLlamada(t) && fp(epPer(t.ep).id));
  const espP = live('pruebas').filter(x => x.estado === 'pedida' && x.esperando && fp(epPer(x.ep).id));
  const l = espT.map(t => ({ k: 't', id: t.id, f: t.esperando, txt: t.texto.replace(/^pedir (una )?/i, '').replace(/^./, c => c.toUpperCase()), ep: t.ep, m: medi(t.med) }))
    .concat(espP.map(x => ({ k: 'p', id: x.id, f: x.esperando, txt: x.nombre, ep: x.ep, m: null, tl: tipoP(x) })))
    .sort((a, b) => a.f.localeCompare(b.f));
  if (!l.length) return '';
  return `<section class="sec s-esp"><h3>${ic('phone', 20)} Esperando que te llamen</h3><div class="list">${l.map(e => `<button class="row" data-a="${e.k === 't' ? 'pedir' : 'open'}" data-k="pruebas" data-id="${e.id}"><span class="txt"><span class="t">${esc(e.txt)}</span><span class="s">${esc(epPer(e.ep).nombre)} · ${esc(epi(e.ep)?.titulo || '')}</span><span class="s">La pediste ${esc(rel(e.f))}${e.m ? ' · ' + esc(e.m.nombre) : ''}</span></span>${e.k === 't' ? '<span class="tag">Cita</span>' : tagT(e.tl)}</button>`).join('')}</div><p class="hint">No depende de vosotros, así que nunca pasa a Atrasado. Cuando llamen, toca la fila y apunta la cita.</p></section>`;
}

export function vInicio() {
  if (!live('personas').length) return `<div class="home"><section class="sec"><div class="card"><p class="t">Empieza por la familia</p><p class="s">Añade a las personas cuyas citas vais a llevar. Después, desde cada una, sus episodios, visitas y pruebas. Y en Médicos, los especialistas con su teléfono.</p><button class="b1" data-a="form" data-f="persona">+ Añadir familiar</button></div></section></div>`;
  return `<div class="home">${ingresos()}
${atrasado()}
${vPlan()}
${proximas()}
${porHacer()}
${esperando()}</div>`;
}
