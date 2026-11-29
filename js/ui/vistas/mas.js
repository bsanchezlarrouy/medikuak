/* Más: cuenta, hoja, redes de salud, dispositivos, PIN y privacidad. */

import { esc } from '../../util.js';
import { ic } from '../../iconos.js';
import { hace } from '../../fechas.js';
import { KEYS } from '../../esquema.js';
import { C, S, auth } from '../../estado.js';
import { live, devices, hayPin } from '../../datos.js';
import { sheetUrl } from '../../google/hoja.js';
import { badge } from '../componentes.js';

export function vMas() {
  const n = KEYS.reduce((a, k) => a + live(k).length, 0);
  const redes = live('redes').map(r => `<button class="row" data-a="form" data-f="red" data-id="${r.id}"><span class="txt">${badge(r.id, true)}<span class="s">${live('visitas').concat(live('pruebas')).filter(x => x.red === r.id).length} citas · ${r.logo ? 'con logo' : 'sin logo: toca para ponerlo'}</span></span>${ic('chev', 20)}</button>`).join('');
  return `<section class="sec"><h3>Tu cuenta</h3><div class="card"><p class="t">${esc(auth.email || '')}</p><p class="s">${C.lector ? 'Lector: puedes ver, no cambiar.' : 'Editor: puedes ver y cambiar.'}</p></div>
<div class="two"><button class="b2" data-a="otra">Usar otra cuenta</button>${C.lector ? '<button class="b2" data-a="recheck">Comprobar permiso</button>' : '<button class="b2" data-a="syncnow">Sincronizar ahora</button>'}</div>
${S.err ? `<p class="ferr">${esc(S.err)}</p>` : S.last ? `<p class="meta">Última sincronización: ${esc(new Date(S.last).toLocaleString('es-ES'))}</p>` : ''}</section>
<section class="sec"><h3>Hoja de la familia</h3><div class="card"><p class="t">Medikuak</p><p class="s">Una hoja de Google Sheets en el Drive de quien la creó, con una pestaña por tabla. Los borrados se limpian a los 30 días.</p><a href="${esc(sheetUrl(C.sheetId))}" target="_blank" rel="noopener">Abrir en Google Sheets</a></div>
<ol class="plain"><li>Para que entre otra persona, abre la hoja, pulsa <b>Compartir</b> y añade su correo de Google: <b>Editor</b> para cambiar o <b>Lector</b> solo para ver.</li><li>En su móvil, que abra el enlace o escanee el QR de «Conectar otro móvil».</li></ol></section>
<section class="sec"><h3>Redes de salud y logos</h3><div class="list">${redes || '<p class="empty">Ninguna todavía.</p>'}</div><button class="add" data-a="form" data-f="red">+ Otra red de salud</button></section>
<section class="sec"><h3>Móviles conectados</h3><div class="list">${devices().map(([d, t]) => `<div class="li">${ic('phone', 20)}<div><p class="t">${esc(d)}${d === C.device ? ' (este)' : ''}</p><p class="s">Último cambio ${esc(hace(t))}</p></div></div>`).join('')}</div>
<button class="b1" data-a="open" data-k="dispositivos">${ic('qr', 20)} Conectar otro móvil</button></section>
<section class="sec"><h3>Este móvil</h3><label class="f"><span>Nombre (sale junto a lo que apuntes)</span><input id="devname" value="${esc(C.device)}" maxlength="30"></label><button class="b2" data-a="devname">Guardar nombre</button></section>
<section class="sec"><h3>Personas y episodios privados</h3>
<p class="hint">Marca una persona o un episodio como privado desde su ficha. En los dispositivos que lo ocultan solo se ve después de meter el PIN.</p>
${hayPin() ? `<div class="list"><button class="sw" role="switch" aria-checked="${C.lock !== false}" data-a="locksw"><span>Ocultar lo privado en este dispositivo</span><i></i></button></div>
<button class="b2" data-a="pin" data-mode="change">Cambiar el PIN</button>` : '<button class="b2" data-a="pin" data-mode="set">Crear un PIN</button>'}
<p class="meta">El PIN esconde lo privado en la app, no en la hoja: quien abra la hoja en Google Sheets con una cuenta que tenga acceso puede verlo.</p></section>
<section class="sec"><h3>Privacidad</h3><ul class="plain">
<li>Google solo deja a la app abrir los archivos que ella crea o que tú eliges en tu Drive. No ve el resto de tu Drive ni tus otras hojas.</li>
<li>Los datos de salud solo están en la hoja y en la copia de este móvil. No van en la dirección web ni en el código de la app.</li>
<li>Copia en este móvil: ${n} registros, para usarla sin conexión.</li></ul>
<button class="b2 danger" data-a="logout">${S.confirm === 'logout' ? 'Pulsa otra vez: se borra la copia de este móvil' : 'Cerrar sesión y borrar la copia de este móvil'}</button>
<p class="meta">La hoja de Google no se toca: lo que ya se ha sincronizado sigue allí.</p></section>`;
}
