/* Enlaces a otras apps. La app no pide permiso sobre el calendario: abre la plantilla
   de evento de Google Calendar y la persona decide si lo guarda. */

const p2 = n => String(n).padStart(2, '0');

/** Dirección para el evento y el mapa: el centro y, si hay, el detalle (pabellón, planta…). */
export const direccion = c => [c.lugar, c.lugar2].filter(Boolean).join(', ');

/** Enlace a la plantilla de Google Calendar para una cita de citas(). Dura una hora. */
export function gcal(c) {
  const [h, m] = (c.hora || '09:00').split(':').map(Number), d = c.fecha.replace(/-/g, '');
  const e = Math.min(h * 60 + m + 60, 23 * 60 + 59);
  const titulo = `${c.p.nombre} · ${c.tipo === 'Consulta' || c.tipo === 'Prueba' ? '' : c.tipo + ' · '}${c.titulo}`;
  return 'https://calendar.google.com/calendar/render?action=TEMPLATE&text=' + encodeURIComponent(titulo)
    + `&dates=${d}T${p2(h)}${p2(m)}00/${d}T${p2(Math.floor(e / 60))}${p2(e % 60)}00&ctz=Europe/Madrid`
    + (direccion(c) ? '&location=' + encodeURIComponent(direccion(c)) : '');
}

export const mapsUrl = l => 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(l);

/** Solo se aceptan enlaces de Google Drive o Docs para los informes. */
export const esEnlaceDrive = u => /^https:\/\/(drive|docs)\.google\.com\//.test(String(u || '').trim());

/** Solo se pinta como imagen un logo PNG en base64 (lo que genera la propia app). */
export const esLogo = u => /^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(u || '');
