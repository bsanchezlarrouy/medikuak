/* Fichas de detalle (hojas que suben desde abajo). Cada una recibe la ficha abierta s
   ({t, id, d…}) y devuelve {title, kick, body}, o null si el registro ya no existe. */

import { esc } from '../util.js';
import { ic } from '../iconos.js';
import { HOY, fshort, fdate, fmonth, rel, diasEntre } from '../fechas.js';
import { S } from '../estado.js';
import { get, live, per, epi, medi, epPer, citas, tipoV, tipoP, vTitulo, redOpts, conAlta } from '../datos.js';
import { gcal } from '../enlaces.js';
import { av, badge, tagT, telLink, metaLine, rowCita, tareaRow, medRow, epCard, privBtn } from './componentes.js';
import { fv, inp, sel, ta, errP, lugares } from './campos.js';
import { shareLink } from './compartir.js';

/** Botones «Añadir a este episodio»: [formulario, texto, icono, estado, tipo]. */
const ADD = [['visita', 'Consulta', 'med', 'hecha', ''], ['visita', 'Cita', 'cal', 'cita', ''], ['visita', 'Intervención', 'cut', 'cita', 'intervencion'], ['visita', 'Urgencias', 'warn', 'hecha', 'urgencias'], ['visita', 'Ingreso', 'bed', 'hecha', 'ingreso'], ['visita', 'Vacuna', 'syringe', 'cita', 'vacuna'], ['prueba', 'Prueba', 'flask', '', ''], ['prueba', 'Analítica', 'drop', '', 'analitica'], ['med', 'Fármaco', 'pill', '', ''], ['tarea', 'Tarea', 'task', '', ''], ['doc', 'Informe', 'doc', '', '']];
/** Botones de «Añadir» (el +): lo mismo, más episodio, sin informe. */
const NUEVO = [['visita', 'Consulta que ya fue', 'med', 'hecha', ''], ['visita', 'Cita', 'cal', 'cita', ''], ['visita', 'Intervención', 'cut', 'cita', 'intervencion'], ['visita', 'Urgencias', 'warn', 'hecha', 'urgencias'], ['visita', 'Ingreso', 'bed', 'hecha', 'ingreso'], ['visita', 'Vacuna', 'syringe', 'cita', 'vacuna'], ['prueba', 'Prueba', 'flask', '', ''], ['prueba', 'Analítica', 'drop', '', 'analitica'], ['tarea', 'Tarea', 'task', '', ''], ['med', 'Medica­mento', 'pill', '', ''], ['doc', 'Informe', 'doc', '', ''], ['episodio', 'Episodio', 'doc', '', '']];
const gbtns = (l, ep) => `<div class="grid4">${l.map(([f, txt, i, est, tp]) => `<button class="gbtn" data-a="form" data-f="${f}"${ep ? ` data-ep="${ep}"` : ''} data-estado="${est}" data-tipo="${tp}">${ic(i, 22)}${txt}</button>`).join('')}</div>`;

/** Estados de una prueba, en orden. */
export const PST = [['pedida', 'Pedida'], ['citada', 'Citada'], ['hecha', 'Hecha'], ['resultado', 'Resultado']];

/** Fila de un informe: se abre en Google Drive. */
const informeRow = d => { const x = d.prueba && get('pruebas', d.prueba); return `<a class="li" href="${esc(d.url)}" target="_blank" rel="noopener">${ic('doc', 20)}<div><p class="t">${esc(d.titulo)}</p><p class="s">${esc(fshort(d.fecha))}${x ? ' · ' + esc(x.nombre) : ''} · se abre en Google Drive</p></div>${ic('ext', 18)}</a>`; };

const calBtn = c => c ? `<a class="b2" href="${esc(gcal(c))}" target="_blank" rel="noopener">${ic('cal', 18)} Añadir a Google Calendar</a>` : '';

export const FICHAS = {};

FICHAS.pin = s => {
  const d = s.d, m = s.mode;
  const t = { unlock: 'Ver lo privado', set: 'Crear un PIN', change: 'Cambiar el PIN', lockoff: 'No ocultar en este dispositivo' }[m];
  const pinInp = (n, l) => `<label class="f"><span>${l}</span><input name="${n}" type="password" inputmode="numeric" autocomplete="off" maxlength="8" value="${fv(d, n)}"></label>`;
  return { title: t, body: `${m === 'unlock' ? '<p class="hint">Durante 5 minutos, o hasta que cierres la app, se verán las personas y episodios privados.</p>' : ''}
${m === 'set' ? '<p class="hint">Entre 4 y 8 números. Es el mismo PIN en todos los dispositivos. Sin él no se puede ver lo privado en los que lo ocultan.</p>' : ''}
${m === 'lockoff' ? '<p class="hint">Para vuestros móviles: lo privado se verá siempre en este dispositivo. En la tablet familiar, déjalo activado.</p>' : ''}
${m !== 'set' ? pinInp('pin', m === 'change' ? 'PIN actual' : 'PIN') : ''}${m === 'set' || m === 'change' ? pinInp('n1', 'PIN nuevo') + pinInp('n2', 'Repite el PIN nuevo') : ''}${errP(s)}
<div class="foot"><button class="b1" data-a="pinok">${m === 'unlock' ? 'Ver' : 'Guardar'}</button></div>` };
};

FICHAS.personas = s => {
  const p = get('personas', s.id); if (!p) return null;
  const eps = live('episodios').filter(e => e.persona === p.id), ab = eps.filter(e => e.estado === 'abierto'), ce = eps.filter(e => e.estado !== 'abierto');
  const meds = live('med').filter(r => epi(r.ep)?.persona === p.id && (!r.fin || r.fin >= HOY));
  return { title: p.nombre, kick: 'Familia', body: `<div class="who">${av(p, 56)}<p class="s">${ab.length} episodio${ab.length !== 1 ? 's' : ''} abierto${ab.length !== 1 ? 's' : ''} · ${meds.length} tratamiento${meds.length !== 1 ? 's' : ''} en curso</p></div>
<section class="sec"><h3>Episodios abiertos</h3>${ab.map(epCard).join('') || '<p class="empty">Ninguno abierto.</p>'}<button class="add" data-a="form" data-f="episodio" data-persona="${p.id}">+ Nuevo episodio</button></section>
<section class="sec"><h3>Tratamientos en curso</h3><div class="list">${meds.map(medRow).join('') || '<p class="empty">Ninguno.</p>'}</div></section>
${ce.length ? `<section class="sec"><button class="b2" data-a="closed">${S.closed ? 'Ocultar' : 'Ver'} episodios cerrados (${ce.length})</button>${S.closed ? ce.map(epCard).join('') : ''}</section>` : ''}
<div class="foot"><button class="b2" data-a="form" data-f="persona" data-id="${p.id}">Cambiar nombre</button>${privBtn('personas', p)}</div>` };
};

/* ---------- línea temporal de un episodio ---------- */
const hito = (attrs, clase, cab, titulo, extra = '') => `<${attrs.startsWith('href') ? 'a' : 'button'} class="hi" ${attrs}><span class="rail"><i${clase ? ` class="${clase}"` : ''}></i><b></b></span><span class="hb"><span class="s">${cab}</span><span class="t">${titulo}</span>${extra}</span></${attrs.startsWith('href') ? 'a' : 'button'}>`;

/** Hitos [fecha, html] del episodio, del más reciente al más antiguo, terminando en «Empieza». */
export function historia(e) {
  const vs = live('visitas').filter(v => v.ep === e.id), ps = live('pruebas').filter(x => x.ep === e.id), rs = live('med').filter(r => r.ep === e.id), ds = live('docs').filter(d => d.ep === e.id);
  const h = [];
  vs.filter(v => v.estado === 'hecha').forEach(v => {
    const ch = ps.filter(x => x.vis === v.id).map(x => `<span>Pidió: ${esc(x.nombre.toLowerCase())}</span>`)
      .concat(rs.filter(r => r.vis === v.id).map(r => `<span>Pautó: ${esc(r.farmaco)}</span>`), ds.filter(d => d.vis === v.id).map(() => '<span>Informe</span>')).join('');
    h.push([v.fecha, hito(`data-a="open" data-k="visitas" data-id="${v.id}"`, '', `${esc(fshort(v.fecha))} · ${tipoV(v)}`, esc(vTitulo(v)),
      `${v.tipo === 'ingreso' ? `<span class="s">${esc(estancia(v))}</span>` : ''}${v.red ? `<span class="rl">${badge(v.red)}</span>` : ''}${v.dijo ? `<span class="q">${esc(v.dijo)}</span>` : ''}${ch ? `<span class="chips">${ch}</span>` : ''}`)]);
  });
  ps.filter(x => (x.estado === 'hecha' || x.estado === 'resultado') && x.fecha).forEach(x => h.push([x.fecha,
    hito(`data-a="open" data-k="pruebas" data-id="${x.id}"`, '', `${esc(fshort(x.fecha))} · ${tipoP(x)}`, esc(x.nombre), x.res ? `<span class="q">${esc(x.res)}</span>` : '<span class="s">Sin resultado todavía</span>')]));
  /* medicación e informes que no salen de una visita también van a la línea temporal */
  const hiMed = (f, txt, r) => [f, hito(`data-a="form" data-f="med" data-id="${r.id}"`, 'm', `${esc(fshort(f))} · Medicación`, txt, r.pauta ? `<span class="q">${esc(r.pauta)}</span>` : '')];
  rs.forEach(r => { if (r.ini && r.ini <= HOY && !r.vis) h.push(hiMed(r.ini, 'Empieza ' + esc(r.farmaco), r)); if (r.fin && r.fin <= HOY) h.push(hiMed(r.fin, 'Deja ' + esc(r.farmaco), r)); });
  ds.filter(d => !d.vis && d.fecha).forEach(d => h.push([d.fecha, hito(`href="${esc(d.url)}" target="_blank" rel="noopener"`, 'm', `${esc(fshort(d.fecha))} · Informe`, `${esc(d.titulo)} ${ic('ext', 16)}`)]));
  h.sort((a, b) => b[0].localeCompare(a[0]));
  h.push(['', `<div class="hi"><span class="rail"><i class="o"></i></span><span class="hb plain"><span class="s">${esc(fshort(e.ini))} · Empieza</span>${e.notas ? `<span class="q">${esc(e.notas)}</span>` : ''}</span></div>`]);
  return h;
}

FICHAS.episodios = s => {
  const e = get('episodios', s.id); if (!e) return null;
  const p = per(e.persona), abierto = e.estado === 'abierto';
  const ps = live('pruebas').filter(x => x.ep === e.id), ts = live('tareas').filter(t => t.ep === e.id && !t.hecha), rs = live('med').filter(r => r.ep === e.id), ds = live('docs').filter(d => d.ep === e.id);
  const next = citas().filter(c => c.ep === e.id && c.fecha >= HOY);
  const siguiente = next.map(c => rowCita(c)).join('')
    + ps.filter(x => x.estado === 'pedida').map(x => `<button class="row" data-a="open" data-k="pruebas" data-id="${x.id}"><span class="txt"><span class="t">${x.esperando ? 'Esperando cita' : 'Pedir cita'}: ${esc(x.nombre)}</span><span class="s">${x.esperando ? `La pediste ${esc(rel(x.esperando))}, que llamen` : tipoP(x) + ' sin cita'}</span></span>${tagT(tipoP(x))}</button>`).join('')
    + ts.map(t => tareaRow(t, true)).join('');
  return { title: e.titulo, kick: `${p.nombre} · ${abierto ? 'Abierto' : 'Cerrado'}`, body: `
${abierto && e.prev && !next.length ? `<div class="next ${e.prev < HOY ? 'late' : 'soft'}">${ic('cal', 18)} Revisión prevista en ${esc(fmonth(e.prev))}${e.prev < HOY ? ' · atrasada, sin cita' : ''}</div>` : ''}
<section class="sec"><h3>Lo siguiente</h3><div class="list">${siguiente || '<p class="empty">Nada pendiente en este episodio.</p>'}</div></section>
${abierto ? `<section class="sec"><h3>Añadir a este episodio</h3>${gbtns(ADD, e.id)}</section>` : ''}
<section class="sec"><h3>Historia</h3><div class="hist">${historia(e).map(h => h[1]).join('')}</div></section>
${rs.length ? `<section class="sec"><h3>Medicación</h3><div class="list">${rs.map(medRow).join('')}</div></section>` : ''}
${ds.length ? `<section class="sec"><h3>Informes</h3><div class="list">${ds.map(informeRow).join('')}</div></section>` : ''}
<div class="foot">${metaLine(e)}<button class="b2" data-a="form" data-f="episodio" data-id="${e.id}">Editar episodio</button>
<button class="b2" data-a="${abierto ? 'cerrarEp' : 'abrirEp'}" data-id="${e.id}">${abierto ? 'Cerrar este episodio' : 'Reabrir este episodio'}</button>${privBtn('episodios', e)}</div>` };
};

/** «Del 3 al 7 dic (4 días)» o «Desde el 3 dic: sigue ingresado (hace 2 días)». */
export function estancia(v) {
  if (v.fin) { const n = diasEntre(v.fecha, v.fin); return `Del ${fshort(v.fecha)} al ${fshort(v.fin)} (${n ? n + ' día' + (n > 1 ? 's' : '') : 'el mismo día'})`; }
  return v.fecha > HOY ? `Ingresa el ${fdate(v.fecha)}${v.hora ? ', ' + v.hora : ''}` : `Desde el ${fshort(v.fecha)}: sigue ingresado (${rel(v.fecha)})`;
}

FICHAS.visitas = s => {
  const v = get('visitas', s.id); if (!v) return null;
  const m = medi(v.med), e = epi(v.ep), p = epPer(v.ep), c = citas().find(x => x.id === v.id), ing = v.tipo === 'ingreso';
  const ps = live('pruebas').filter(x => x.vis === v.id), rs = live('med').filter(r => r.vis === v.id), ts = live('tareas').filter(t => t.vis === v.id), ds = live('docs').filter(x => x.vis === v.id);
  const salio = ps.map(x => `<button class="li" data-a="open" data-k="pruebas" data-id="${x.id}">${ic('flask', 20)}<div><p class="t">${esc(x.nombre)}</p><p class="s">Prueba · ${esc(x.estado)}</p></div></button>`).join('')
    + rs.map(medRow).join('') + ts.map(t => `<div class="li">${ic('task', 20)}<div><p class="t">${esc(t.texto)}</p><p class="s">${t.hecha ? 'Hecha' : 'Pendiente'}</p></div></div>`).join('');
  const enCurso = ing && v.estado === 'hecha' && !v.fin;
  const alta = conAlta(v);
  const informes = v.estado === 'hecha' ? `<section class="sec"><h3>${alta ? 'Informe de alta' : 'Informes'}</h3>${ds.length ? `<div class="list">${ds.map(informeRow).join('')}</div>` : ''}
${enCurso ? '' : `<button class="b2" data-a="form" data-f="doc" data-ep="${v.ep}" data-vis="${v.id}">${ic('doc', 18)} ${ds.length ? 'Adjuntar otro informe' : alta ? 'Adjuntar el informe de alta' : 'Adjuntar informe'}</button>`}</section>` : '';
  return { title: vTitulo(v), kick: tipoV(v) + (v.estado === 'cita' ? (ing ? ' · programado' : ' · cita') : enCurso ? ' · en curso' : ''), body: `${v.red ? `<div>${badge(v.red, true)}</div>` : ''}<dl class="kv"><dt>Quién</dt><dd><button data-a="open" data-k="personas" data-id="${p.id}">${esc(p.nombre)}</button></dd>
<dt>Episodio</dt><dd><button data-a="open" data-k="episodios" data-id="${e?.id || ''}">${esc(e?.titulo || '—')}</button></dd>
<dt>Cuándo</dt><dd>${ing ? esc(estancia(v)) : `${esc(fdate(v.fecha))}${v.hora ? ', ' + esc(v.hora) : ''} · ${esc(rel(v.fecha))}`}</dd><dt>Dónde</dt><dd>${esc(v.lugar || '—')}${v.lugar2 ? `<br><b>${esc(v.lugar2)}</b>` : ''}</dd>${(alta) && m ? `<dt>${ing ? 'Responsable' : 'Atendió'}</dt><dd>${esc(m.nombre)}</dd>` : ''}</dl>
${enCurso ? `<button class="b1" data-a="alta" data-id="${v.id}">${ic('check', 18)} Dar el alta y adjuntar el informe</button>` : ''}
${v.prep ? `<section class="sec"><h3>Preparación</h3><p class="q" style="margin:0">${esc(v.prep)}</p></section>` : ''}
${v.dijo ? `<section class="sec"><h3>${v.tipo === 'intervencion' ? 'Cómo fue' : alta ? 'Qué pasó' : 'Qué dijeron'}</h3><p class="q" style="margin:0">${esc(v.dijo)}</p></section>` : ''}
${informes}
${salio ? `<section class="sec"><h3>Salió de esta visita</h3><div class="list">${salio}</div></section>` : ''}
<div class="foot">${v.estado === 'cita' ? `<button class="b1" data-a="vhecha" data-id="${v.id}">${ic('check', 18)} ${ing ? 'Ya ha ingresado' : 'Ya fue: apuntar qué dijeron'}</button>${calBtn(c)}` : ''}
${telLink(m)}<button class="b2" data-a="form" data-f="visita" data-id="${v.id}">Editar</button><button class="b2 danger" data-a="borrar" data-k="visitas" data-id="${v.id}">Borrar visita</button>${metaLine(v)}</div>` };
};

/** La ficha de una prueba es también su formulario: el borrador s.d se rellena al abrirla. */
FICHAS.pruebas = s => {
  const x = get('pruebas', s.id); if (!x) return null;
  const d = s.d, i = PST.findIndex(a => a[0] === x.estado), c = citas().find(y => y.id === x.id), informes = live('docs').filter(y => y.prueba === x.id);
  const pedida = x.esperando
    ? `<div class="next soft">${ic('phone', 18)} La pediste ${esc(rel(x.esperando))}. Esperando que llamen.</div>`
    : `<button class="choice" data-a="pespera" data-id="${x.id}">${ic('phone', 28)}<span><span class="t">La he pedido, me llamarán</span><br><span class="s">Pasa a «Esperando que te llamen». No cuenta como atrasado.</span></span></button>`;
  return { title: x.nombre, kick: `${tipoP(x)} · ${epPer(x.ep).nombre} · ${epi(x.ep)?.titulo || ''}`, body: `${x.red ? `<div>${badge(x.red, true)}</div>` : ''}
<div class="steps" role="group" aria-label="Estado de la prueba">${PST.map(([v, l], j) => `<button class="st ${j < i ? 'done' : j === i ? 'cur' : ''}" aria-pressed="${j === i}" data-a="pestado" data-id="${x.id}" data-v="${v}"><span class="c">${j < i ? ic('check', 14) : ''}</span>${l}</button>`).join('')}</div>
${x.estado !== 'pedida' ? `<div class="two">${inp(d, 'fecha', 'Fecha', 'date')}${inp(d, 'hora', 'Hora', 'time')}</div>${sel(d, 'red', 'Dónde: red de salud', redOpts())}${lugares(d, 'Hospital universitario', 'Centro')}` : `${pedida}<p class="hint">Cuando te den cita, pulsa «Citada» y apunta fecha, hora y lugar.</p>`}
${x.estado === 'citada' ? ta(d, 'prep', 'Preparación', 'Ayunas, llegar antes…') : ''}
${x.estado === 'hecha' || x.estado === 'resultado' ? ta(d, 'res', 'Resultado', 'Qué dice el informe') : ''}
${x.estado === 'hecha' || x.estado === 'resultado' || informes.length ? `<section class="sec"><h3>Informes</h3>${informes.length ? `<div class="list">${informes.map(informeRow).join('')}</div>` : ''}<button class="b2" data-a="form" data-f="doc" data-ep="${x.ep}" data-prueba="${x.id}">${ic('doc', 18)} Subir informe</button></section>` : ''}
${errP(s)}
<div class="foot">${x.estado !== 'pedida' ? '<button class="b1" data-a="save">Guardar</button>' : ''}
${calBtn(c)}
<button class="b2 danger" data-a="borrar" data-k="pruebas" data-id="${x.id}">Borrar prueba</button>${metaLine(x)}</div>` };
};

FICHAS.medicos = s => {
  const m = get('medicos', s.id); if (!m) return null;
  const ps = [...new Set(live('visitas').filter(v => v.med === m.id).map(v => epPer(v.ep).nombre))];
  return { title: m.nombre, kick: m.esp, body: `<dl class="kv"><dt>Teléfono</dt><dd>${esc(m.tel || '—')}</dd><dt>Atiende a</dt><dd>${esc(ps.join(', ') || '—')}</dd>${m.notas ? `<dt>Notas</dt><dd>${esc(m.notas)}</dd>` : ''}</dl>
<div class="foot">${telLink(m)}<button class="b2" data-a="form" data-f="medico" data-id="${m.id}">Editar</button><button class="b2 danger" data-a="borrar" data-k="medicos" data-id="${m.id}">Borrar médico</button>${metaLine(m)}</div>` };
};

/** Al marcar una tarea «Pedir cita…»: ya tengo cita / me llamarán / ya no hace falta. */
FICHAS.pedircita = s => {
  const t = get('tareas', s.id); if (!t) return null;
  const m = medi(t.med);
  return { title: t.texto, kick: `${epPer(t.ep).nombre} · ${epi(t.ep)?.titulo || ''}`, body: `${t.esperando ? `<div class="next soft">${ic('phone', 18)} La pediste ${esc(rel(t.esperando))}. Esperando que llamen.</div>` : ''}
<button class="choice" data-a="tcita" data-id="${t.id}">${ic('cal', 28)}<span><span class="t">Ya tengo cita</span><br><span class="s">Apunta el día y la hora. La tarea se cierra sola y la cita sale en Inicio y en la agenda.</span></span></button>
${t.esperando ? '' : `<button class="choice" data-a="tespera" data-id="${t.id}">${ic('phone', 28)}<span><span class="t">La he pedido, me llamarán</span><br><span class="s">Sale de «Por hacer» y pasa a «Esperando que te llamen». No cuenta como atrasado.</span></span></button>`}
<button class="choice" data-a="thecha" data-id="${t.id}">${ic('check', 28)}<span><span class="t">Ya no hace falta</span><br><span class="s">Se marca como hecha sin apuntar ninguna cita.</span></span></button>
${m ? `<div class="foot">${telLink(m)}<p class="meta">${esc(m.nombre)} · ${esc(m.esp)}</p></div>` : ''}` };
};

FICHAS.nuevo = () => ({ title: 'Añadir', body: `${gbtns(NUEVO)}
<div class="two"><button class="b2" data-a="form" data-f="medico">+ Médico</button><button class="b2" data-a="form" data-f="persona">+ Familiar</button></div>` });

FICHAS.dispositivos = () => ({ title: 'Conectar otro móvil', body: `<div class="qrbox"><div id="qrbox" class="qrimg" aria-label="Código QR con el enlace"><p class="small">Creando el QR…</p></div><code class="code">${esc(shareLink())}</code><button class="b2" data-a="copy">Copiar enlace</button></div>
<section class="sec"><h3>En el otro móvil</h3><ol class="plain"><li>Escanea el QR o abre el enlace.</li><li>Entra con la cuenta de Google que vaya a usar la app.</li><li>Si es una cuenta distinta de la que creó la hoja, elige la hoja «Medikuak» en su Drive cuando la app lo pida. Es una sola vez: así Google da permiso a la app solo para ese archivo.</li><li>Pon nombre al móvil.</li></ol></section>
<div class="banner">${ic('lock', 18)}<span>El enlace solo dice qué hoja usar, no da acceso. La hoja tiene que estar compartida con esa cuenta: Editor para cambiar, Lector solo para ver.</span></div>` });
