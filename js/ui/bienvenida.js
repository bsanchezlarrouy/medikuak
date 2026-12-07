/* Pantalla que tapa la app hasta que está lista: entrar, crear o elegir la hoja, nombre del móvil. */

import { $, esc } from '../util.js';
import { ic, MARK } from '../iconos.js';
import { fshort } from '../fechas.js';
import { configured } from '../configuracion.js';
import { C, S, auth } from '../estado.js';
import { live } from '../datos.js';
import { tokenOk } from '../google/auth.js';

const tick = t => `<li>${ic('check', 22)}<span>${t}</span></li>`;

/** HTML de la pantalla que toca, o '' si la app ya se puede usar. */
export function ovHTML() {
  const err = S.err ? `<p class="ferr">${esc(S.err)}</p>` : '';
  if (!configured()) return `${MARK}<h2>Falta configurar la app</h2><p>Pon el ID de cliente de Google en <code>config.js</code>. El README del repositorio explica cómo.</p>`;
  if (S.busy) return `${MARK}<h2>${esc(S.busy)}</h2><p class="small">Un momento.</p>`;
  if (!auth.email) return `${MARK}<h2>Las citas médicas de la familia, en tu bolsillo</h2><p>Visitas, pruebas, tratamientos y próximas citas de todos, en una hoja de tu Google Drive que compartes con quien quieras.</p>
<ul class="ticks">${tick('La app solo podrá abrir la hoja que ella cree o la que tú elijas en tu Drive.')}${tick('Nada más: ni el resto de tu Drive ni tus otras hojas.')}${tick('Sin contraseñas: entras con tu cuenta de Google y puedes quitarle el permiso cuando quieras.')}</ul>
${C.sheetId ? '<p class="small">Este enlace es de una hoja compartida. Entra con la cuenta de Google con la que te la compartieron.</p>' : ''}
<button class="b1" data-a="login">Entrar con Google</button>${err}`;
  if (!C.sheetId && Array.isArray(S.found) && S.found.length) return `<h2>Ya tienes la hoja de la familia</h2><p class="small">Cuenta: ${esc(auth.email)}</p>
${S.found.map(f => `<button class="choice" data-a="usar" data-id="${esc(f.id)}">${ic('sheet', 28)}<span><span class="t">Usar «${esc(f.name)}»</span><br><span class="s">${f.ownedByMe ? 'En tu Drive' : 'De ' + esc((f.owners && f.owners[0] && f.owners[0].displayName) || 'otra cuenta')} · cambiada ${esc(fshort((f.modifiedTime || '').slice(0, 10)))}</span></span></button>`).join('')}
${err}<button class="b2" data-a="nuevaigual">Crear otra hoja nueva</button><button class="b2" data-a="otra">Usar otra cuenta</button>`;
  if (!C.sheetId && S.found === 'buscando') return `${MARK}<h2>Buscando tu hoja…</h2>`;
  // Sin hoja en este dispositivo. Primero, usar la que ya existe; crear otra pide confirmación,
  // para no acabar con dos hojas si el navegador ha olvidado cuál se usaba.
  if (!C.sheetId) return `<h2>Conectar la hoja de la familia</h2><p class="small">Cuenta: ${esc(auth.email)}</p>
${S.buscarErr ? `<p class="ferr">${esc(S.buscarErr)} Si ya usáis Medikuak, elígela tú.</p>` : ''}
<button class="choice" data-a="picker">${ic('join', 28)}<span><span class="t">Ya usamos Medikuak: elegir la hoja</span><br><span class="s">La hoja «Medikuak» de tu Drive o la que te han compartido. También vale abrir el enlace o el QR de otro móvil.</span></span></button>
<button class="choice${S.confirm === 'crear' ? ' warnc' : ''}" data-a="crear">${ic('sheet', 28)}<span><span class="t">${S.confirm === 'crear' ? 'Pulsa otra vez para crear una hoja nueva y vacía' : 'Es la primera vez: crear la hoja'}</span><br><span class="s">${S.confirm === 'crear' ? 'Si ya tenéis una hoja «Medikuak», no la crees: elígela arriba.' : 'Se crea «Medikuak» en tu Drive. Luego la compartes con quien quieras.'}</span></span></button>
${err}<button class="b2" data-a="otra">Usar otra cuenta</button>`;
  if (S.sheetState === 'denied') return `${ic('lock', 48)}<h2>Esta cuenta no puede abrir la hoja</h2><p><b>${esc(auth.email)}</b> no tiene la hoja compartida, o todavía no la ha elegido en su Drive.</p>
<ol class="plain"><li>Pide a quien la creó que la comparta con esta cuenta (en Google Sheets, botón Compartir).</li><li>Después pulsa «Elegir la hoja en mi Drive».</li></ol>
<button class="b1" data-a="picker">Elegir la hoja en mi Drive</button><button class="b2" data-a="otra">Usar otra cuenta</button><button class="b2" data-a="otrahoja">Crear o elegir otra hoja</button>${err}`;
  if (!tokenOk() && !S.last && !live('personas').length) return `${MARK}<h2>Entra de nuevo con Google</h2><p>La sesión ha caducado antes de terminar de conectar la hoja.</p><button class="b1" data-a="relogin">Entrar con Google</button>`;
  if (!C.device) return `<h2>¿Cómo llamamos a este móvil?</h2><p>Así veréis quién apuntó cada cosa.</p><label class="f"><span>Nombre del móvil</span><input id="devIn" value="${esc(auth.name ? 'Móvil de ' + auth.name : '')}" maxlength="30" placeholder="Móvil de Ana"></label><button class="b1" data-a="empezar">Empezar</button>`;
  return '';
}

export function renderOv() {
  const o = $('#ov'), h = ovHTML();
  if (!h) { o.hidden = true; o.innerHTML = ''; return; }
  o.hidden = false; o.innerHTML = `<div class="onb">${h}</div>`;
}
