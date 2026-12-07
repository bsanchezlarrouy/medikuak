/* Informes: nombre propuesto para el archivo y qué archivos se aceptan. Sin estado: se prueba en Node. */

/** Tamaño máximo de un informe (fotos de móvil y PDF escaneados caben de sobra). */
export const MAX_MB = 50;

/** Tipos que se aceptan: PDF y fotos. */
export const ACEPTA = 'application/pdf,image/*';
export const tipoOk = tipo => tipo === 'application/pdf' || /^image\//.test(tipo || '');

/** Quita lo que Drive o un ordenador no aceptan bien en un nombre de archivo. */
export const limpiar = s => String(s || '').replace(/[\\/:*?"<>|\u0000-\u001f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 120);

/** Extensión del archivo elegido, en minúsculas y con punto («.pdf»); por el tipo si el nombre no la trae. */
export function extension(nombre, tipo) {
  const m = /\.([A-Za-z0-9]{1,5})$/.exec(nombre || '');
  if (m) return '.' + m[1].toLowerCase();
  return { 'application/pdf': '.pdf', 'image/jpeg': '.jpg', 'image/png': '.png', 'image/heic': '.heic', 'image/webp': '.webp' }[tipo] || '';
}

/** Nombre propuesto: «2026-12-07 Dolor de rodilla - Resonancia». prueba es de qué es el informe
    (una prueba, «Informe de alta»…); sin nada: «… - Informe». */
export const nombreInforme = ({ fecha, episodio, prueba }) =>
  limpiar(`${fecha || ''} ${episodio || ''} - ${prueba || 'Informe'}`.replace(/^ - /, ''));

/** De qué es el informe de una visita, para su nombre. */
export const queInforme = (v, esp) => ({ ingreso: 'Informe de alta', urgencias: 'Alta de urgencias', intervencion: 'Informe de la intervención', vacuna: 'Vacuna' }[v.tipo] || (esp ? 'Consulta ' + esp : 'Informe de consulta'));

/** Tamaño legible: «850 KB», «2,4 MB». */
export const tamano = b => b < 1e6 ? `${Math.max(1, Math.round(b / 1e3))} KB` : `${(b / 1e6).toFixed(1).replace('.', ',')} MB`;
