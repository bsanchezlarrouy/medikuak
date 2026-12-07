/* Formularios para apuntar y editar. Como las fichas, reciben s y devuelven {title, body}.
   Lo que se teclea va al borrador s.d; guardar.js lo valida y lo guarda. */

import { esc } from '../util.js';
import { ic } from '../iconos.js';
import { fshort } from '../fechas.js';
import { nombreInforme, queInforme, tamano, ACEPTA, extension } from '../informes.js';
import { nombreDelInforme } from '../guardar.js';
import { CARPETA } from '../google/drive.js';
import { live, get, epi, medi, redOpts, conAlta, vTitulo } from '../datos.js';
import { esLogo } from '../enlaces.js';
import { inp, sel, ta, seg, errP, saveBtn, lugares, epField, medField, campoArchivo } from './campos.js';

const TIPOS_VISITA = [['', 'Consulta'], ['intervencion', 'Intervención'], ['urgencias', 'Urgencias'], ['ingreso', 'Ingreso'], ['vacuna', 'Vacuna']];

export const FORMS = {};

function vacuna(s) {
  const d = s.d, hecha = d.estado === 'hecha';
  return { title: s.id ? 'Editar vacuna' : 'Vacuna', body: `${seg(d, 'tipo', 'Tipo', TIPOS_VISITA, 'tipos')}${s.id ? '' : seg(d, 'estado', '¿Cuándo?', [['hecha', 'Ya puesta'], ['cita', 'Es una cita futura']])}${epField(s)}
<div class="two">${inp(d, 'vacuna', 'Vacuna', 'text', 'Gripe, tétanos…')}${inp(d, 'dosis', 'Dosis', 'text', '1ª, refuerzo…')}</div>
${sel(d, 'red', 'Red de salud', redOpts())}${lugares(d, 'Centro de salud del barrio')}${medField(d, 'med', 'Quién la pone (opcional)', true)}
<div class="two">${inp(d, 'fecha', 'Fecha', 'date')}${inp(d, 'hora', hecha ? 'Hora (opcional)' : 'Hora', 'time')}</div>
${hecha ? ta(d, 'dijo', 'Notas (opcional)', 'Lote, reacciones, recomendaciones') : ''}
${hecha && !s.id ? `${inp(d, 'proxDosis', 'Siguiente dosis, más o menos (opcional)', 'date')}<p class="hint">Si la pones, se crea la tarea de pedir esa cita.</p>` : ''}${errP(s)}${saveBtn(hecha ? 'Guardar vacuna' : 'Guardar cita de vacuna')}` };
}

/** Ingreso hospitalario: ya ingresado (con alta o sin ella todavía) o programado. Al dar el alta
    se puede adjuntar el informe de alta. */
function ingreso(s) {
  const d = s.d, hecha = d.estado === 'hecha', informes = s.id ? live('docs').filter(x => x.vis === s.id).length : 0;
  const title = s.id ? (d.fin && !get('visitas', s.id)?.fin ? 'Dar el alta' : 'Editar ingreso') : hecha ? 'Ingreso' : 'Ingreso programado';
  return { title, body: `${seg(d, 'tipo', 'Tipo', TIPOS_VISITA, 'tipos')}${seg(d, 'estado', '¿Cuándo?', [['hecha', 'Ya ingresado'], ['cita', 'Programado']])}${epField(s)}
${sel(d, 'red', 'Red de salud', redOpts())}${lugares(d, 'Hospital universitario', 'Hospital', 'Planta 5, habitación 512')}${medField(d, 'med', 'Médico responsable (opcional)', true)}
<div class="two">${inp(d, 'fecha', 'Ingreso', 'date')}${inp(d, 'hora', 'Hora (opcional)', 'time')}</div>
${hecha ? `<label class="f"><span>Alta (vacía si sigue ingresado)</span><input name="fin" type="date" value="${esc(d.fin || '')}" data-rr="1"></label>` : ta(d, 'prep', 'Preparación', 'Ayunas, qué llevar, a qué hora presentarse')}
${hecha ? ta(d, 'dijo', '¿Qué pasó y qué dijeron?', 'Motivo, diagnóstico, tratamiento, recomendaciones al alta') : ''}
${hecha && d.fin ? campoArchivo(d, informes ? `Informe de alta (ya hay ${informes} adjunto${informes > 1 ? 's' : ''}; puedes añadir otro)` : 'Informe de alta (opcional)', d.archivo ? nombreDelInforme(s) + extension(d.archivo.name, d.archivo.type) : '') : ''}
${hecha && !s.id ? `${ta(d, 'pruebas', 'Pruebas pendientes (una por línea)', 'Analítica de control')}<div class="two">${inp(d, 'farmaco', 'Medicamento al alta', 'text', 'Amoxicilina 500 mg')}${inp(d, 'pauta', 'Cómo tomarlo', 'text', '1 cada 8 h, 7 días')}</div>` : ''}
${!s.id ? ta(d, 'tareas', 'Qué hay que hacer (una por línea)', 'Pedir cita de revisión en un mes') : ''}${errP(s)}${guardarBtn(s, hecha ? (d.fin ? 'Guardar ingreso y alta' : 'Guardar ingreso') : 'Guardar ingreso programado')}` };
}

/** Botón de guardar que, si hay un archivo, avisa de que se sube (y se desactiva mientras tanto). */
const guardarBtn = (s, l) => `<div class="foot"><button class="b1" data-a="save"${s.subiendo ? ' disabled' : ''}>${s.subiendo ? 'Subiendo el informe…' : s.d.archivo ? l + ' y subir el informe' : l}</button></div>`;

/** Consulta, cita, intervención, urgencias, ingreso o vacuna (según d.tipo y d.estado). */
FORMS['form-visita'] = s => {
  const d = s.d;
  if (d.tipo === 'vacuna') return vacuna(s);
  if (d.tipo === 'ingreso') return ingreso(s);
  const urg = d.tipo === 'urgencias', int = d.tipo === 'intervencion';
  if (urg) d.estado = 'hecha';   // las urgencias se apuntan cuando ya han pasado
  const hecha = d.estado === 'hecha', informes = s.id ? live('docs').filter(x => x.vis === s.id).length : 0;
  const title = urg ? (s.id ? 'Editar urgencias' : 'Urgencias')
    : s.id ? (int ? 'Editar intervención' : 'Editar consulta')
      : int ? (hecha ? 'Intervención ya hecha' : 'Nueva intervención') : hecha ? 'Nueva consulta' : 'Nueva cita';
  const donde = urg
    ? `${sel(d, 'red', 'Red de salud', redOpts())}${lugares(d, 'Hospital universitario', 'Hospital', 'Urgencias pediátricas, box 4')}${medField(d, 'med', 'Médico que atendió (opcional)', true)}`
    : medField(d, 'med', int ? 'Quién opera o atiende' : 'Médico') + sel(d, 'red', 'Red de salud', redOpts()) + lugares(d);
  const notas = !hecha ? '' : urg ? ta(d, 'dijo', '¿Qué pasó y qué dijeron?', 'Motivo, diagnóstico, tratamiento, cuándo volver')
    : int ? ta(d, 'dijo', '¿Cómo fue?', 'Qué se hizo, informe de alta, cuidados') : ta(d, 'dijo', '¿Qué dijeron?', 'Diagnóstico, tratamiento, qué vigilar');
  return { title, body: `${seg(d, 'tipo', 'Tipo', TIPOS_VISITA, 'tipos')}${s.id || urg ? '' : seg(d, 'estado', '¿Cuándo?', [['hecha', 'Ya fue'], ['cita', 'Es una cita futura']])}${epField(s)}
${donde}
<div class="two">${inp(d, 'fecha', 'Fecha', 'date')}${inp(d, 'hora', hecha ? 'Hora (opcional)' : 'Hora', 'time')}</div>
${int && !hecha ? ta(d, 'prep', 'Preparación', 'Ayunas desde las 00:00, ingreso a las 7:30, traer la analítica') : ''}
${notas}
${urg ? campoArchivo(d, informes ? `Informe de urgencias (ya hay ${informes}; puedes añadir otro)` : 'Informe de urgencias (opcional)', d.archivo ? nombreDelInforme(s) + extension(d.archivo.name, d.archivo.type) : '') : ''}
${hecha && !s.id ? `${ta(d, 'pruebas', 'Pruebas que pide (una por línea)', 'Resonancia de rodilla')}<div class="two">${inp(d, 'farmaco', 'Medicamento', 'text', 'Ibuprofeno 600 mg')}${inp(d, 'pauta', 'Cómo tomarlo', 'text', '1 cada 8 h')}</div>` : ''}
${!s.id ? ta(d, 'tareas', 'Qué hay que hacer (una por línea)', 'Pedir cita en 3 meses') : ''}${errP(s)}${guardarBtn(s, urg ? 'Guardar urgencias' : int ? 'Guardar intervención' : hecha ? 'Guardar consulta' : 'Guardar cita')}` };
};

FORMS['form-prueba'] = s => {
  const d = s.d, an = d.tipo === 'analitica';
  return { title: an ? 'Nueva analítica' : 'Nueva prueba', body: `${seg(d, 'tipo', 'Tipo', [['', 'Prueba'], ['analitica', 'Analítica']])}${epField(s)}${an ? inp(d, 'nombre', 'Qué analítica (opcional)', 'text', 'Sangre y orina') : inp(d, 'nombre', 'Prueba', 'text', 'Resonancia de rodilla')}${seg(d, 'estado', 'Estado', [['pedida', 'Pedida, sin cita'], ['citada', 'Ya tiene cita']])}
${d.estado === 'citada' ? `<div class="two">${inp(d, 'fecha', 'Fecha', 'date')}${inp(d, 'hora', 'Hora', 'time')}</div>${sel(d, 'red', 'Dónde: red de salud', redOpts())}${lugares(d, 'Hospital universitario', 'Centro')}${ta(d, 'prep', 'Preparación', 'Ayunas…')}` : ''}${errP(s)}${saveBtn()}` };
};

FORMS['form-tarea'] = s => {
  const d = s.d, cita = d.tipo === 'cita';
  return { title: 'Nueva tarea', body: `${epField(s)}${seg(d, 'tipo', 'Tipo', [['', 'Otra cosa'], ['cita', 'Pedir una cita']])}${inp(d, 'texto', 'Qué hay que hacer', 'text', cita ? 'Pedir revisión de dermatología' : 'Recoger el informe')}${cita ? medField(d, 'med', 'Con quién', true) + '<p class="hint">Al marcarla, la app te pregunta si ya tienes cita y la apunta.</p>' : ''}${errP(s)}${saveBtn()}` };
};

FORMS['form-med'] = s => {
  const d = s.d;
  return { title: s.id ? 'Editar medicamento' : 'Nuevo medicamento', body: `${s.id ? '' : epField(s)}${inp(d, 'farmaco', 'Medicamento y dosis', 'text', 'Ibuprofeno 600 mg')}${inp(d, 'pauta', 'Cómo tomarlo', 'text', '1 cada 8 h si hay dolor')}${medField(d, 'medico', 'Lo pautó', true)}
<div class="two">${inp(d, 'ini', 'Desde', 'date')}${inp(d, 'fin', 'Hasta (vacío si sigue)', 'date')}</div>${errP(s)}${saveBtn()}${s.id ? `<div class="foot"><button class="b2 danger" data-a="borrar" data-k="med" data-id="${s.id}">Borrar medicamento</button></div>` : ''}` };
};

/** Informe: se sube una foto o un PDF a Drive (o se pega un enlace). El nombre del archivo
    se propone con la fecha, el episodio y la prueba, hasta que la persona lo cambia a mano. */
FORMS['form-doc'] = s => {
  const d = s.d, campoEp = epField(s), ep = s.ep || (d.ep !== '__new' ? d.ep : '');
  const vis = s.vis && get('visitas', s.vis);   // desde una visita: el informe es de esa visita (de alta, de urgencias…)
  const pruebas = vis ? [] : live('pruebas').filter(x => x.ep === ep).sort((a, b) => (b.fecha || '').localeCompare(a.fecha || ''));
  if (d.prueba && !pruebas.some(x => x.id === d.prueba)) d.prueba = '';
  const que = vis ? queInforme(vis, medi(vis.med)?.esp) : get('pruebas', d.prueba)?.nombre;
  if (!d.tituloTocado) d.titulo = nombreInforme({ fecha: d.fecha, episodio: ep ? epi(ep)?.titulo : d.epNuevo, prueba: que });
  const subir = d.modo !== 'enlace', a = d.archivo;
  return { title: vis ? (conAlta(vis) ? 'Informe de alta' : 'Informe de la visita') : 'Añadir informe', body: `${vis ? `<div class="f"><span>Visita</span><p class="fixed">${esc(vTitulo(vis))} · ${esc(fshort(vis.fin || vis.fecha))}</p></div>` : ''}${campoEp}
${pruebas.length ? sel(d, 'prueba', '¿De qué prueba?', [['', 'Ninguna en concreto']].concat(pruebas.map(x => [x.id, x.nombre + (x.fecha ? ' · ' + fshort(x.fecha) : '')]))) : ''}
<label class="f"><span>Fecha del informe</span><input name="fecha" type="date" value="${esc(d.fecha || '')}" data-rr="1"></label>
${seg(d, 'modo', 'El informe', [['subir', 'Subir foto o PDF'], ['enlace', 'Ya está en Drive']])}
${subir ? `<label class="b2 filebtn" style="cursor:pointer;position:relative">${ic('doc', 18)} ${a ? 'Cambiar archivo' : 'Hacer foto o elegir archivo'}<input type="file" name="archivo" accept="${ACEPTA}" style="position:absolute;opacity:0;width:1px;height:1px"></label>
${a ? `<p class="fixed">${esc(a.name)} · ${esc(tamano(a.size))}</p>` : ''}` : inp(d, 'url', 'Enlace de Google Drive', 'url', 'https://drive.google.com/…')}
<label class="f"><span>Nombre${subir ? ' del archivo en Drive' : ''}</span><input name="titulo" type="text" value="${esc(d.titulo || '')}"></label>
<p class="hint">${d.tituloTocado ? '<button type="button" class="linkb" data-a="dset" data-n="tituloTocado" data-v="">Volver al nombre propuesto</button>' : `Propuesto con la fecha, el episodio y ${vis ? 'la visita' : 'la prueba'}. Puedes cambiarlo.`}</p>
${subir ? `<p class="hint">Se guarda en tu Drive, en la carpeta «${CARPETA}», que se comparte (solo para ver) con quien tenga la hoja.</p>` : '<p class="hint">Se abre con los permisos de Drive de cada uno: compártelo con quien deba verlo.</p>'}
${errP(s)}<div class="foot"><button class="b1" data-a="save"${s.subiendo ? ' disabled' : ''}>${s.subiendo ? 'Subiendo…' : subir ? 'Subir y guardar' : 'Guardar'}</button></div>` };
};

FORMS['form-episodio'] = s => {
  const d = s.d;
  return { title: s.id ? 'Editar episodio' : 'Nuevo episodio', body: `${sel(d, 'persona', '¿De quién?', live('personas').map(p => [p.id, p.nombre]))}${inp(d, 'titulo', 'Nombre', 'text', 'Dolor de rodilla')}
${inp(d, 'prev', 'Revisión prevista (aproximada, sin cita)', 'date')}<p class="hint">Si llega esta fecha sin cita apuntada, sale en «Atrasado».</p>${ta(d, 'notas', 'Cómo empezó', 'Qué pasó, desde cuándo')}${errP(s)}${saveBtn()}` };
};

FORMS['form-red'] = s => {
  const d = s.d, img = esLogo(d.logo);
  return { title: s.id ? 'Red de salud' : 'Nueva red de salud', body: `${inp(d, 'nombre', 'Nombre', 'text', 'Osakidetza')}
<div class="f"><span>Logo</span><div class="logoprev"><span class="red big ${esc(d.h || 'r0')}">${img ? `<img src="${d.logo}" alt="">` : `<b aria-hidden="true">${esc((d.nombre || '?')[0])}</b>`}${esc(d.nombre || 'Nombre')}</span></div>
<label class="b2" style="cursor:pointer;position:relative">Elegir imagen del logo<input type="file" name="logofile" accept="image/png,image/jpeg,image/webp,image/svg+xml" style="position:absolute;opacity:0;width:1px;height:1px"></label>
${img ? '<button class="b2" data-a="dset" data-n="logo" data-v="">Quitar logo</button>' : ''}
<p class="hint">Usa la imagen oficial que descargues de su web o una foto del logo. La app la reduce a un icono pequeño y la guarda en la hoja, para que la veáis los dos.</p></div>
${seg(d, 'h', 'Color si no hay logo', [['r1', 'Verde'], ['r2', 'Azul'], ['r3', 'Rojo'], ['r4', 'Morado']])}${errP(s)}${saveBtn()}` };
};

FORMS['form-medico'] = s => {
  const d = s.d;
  return { title: s.id ? 'Editar médico' : 'Nuevo médico', body: `${inp(d, 'nombre', 'Nombre', 'text', 'Dra. García')}${inp(d, 'esp', 'Especialidad', 'text', 'Cardiología')}${inp(d, 'tel', 'Teléfono', 'tel', '910 000 000')}${ta(d, 'notas', 'Notas', 'Cómo pedir cita, horario…')}${errP(s)}${saveBtn()}` };
};

FORMS['form-persona'] = s => ({ title: s.id ? 'Cambiar nombre' : 'Nuevo familiar', body: `${inp(s.d, 'nombre', 'Nombre', 'text', 'Lucía')}${errP(s)}${saveBtn()}` });
