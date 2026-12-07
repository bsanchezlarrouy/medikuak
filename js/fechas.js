/* Fechas en formato AAAA-MM-DD, siempre en hora local y a mediodía
   para que los cambios de hora no muevan el día. */

const p2 = x => String(x).padStart(2, '0');

/** Fecha de hoy + n días, como AAAA-MM-DD. */
export const iso = n => {
  const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() + n);
  return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
};
export const HOY = iso(0);
export const YEAR = HOY.slice(0, 4);

export const DIAS = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
export const MES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
export const MESL = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

/** AAAA-MM-DD → Date a mediodía. */
export const dt = s => new Date(s + 'T12:00');

/** Días de a a b (AAAA-MM-DD). */
export const diasEntre = (a, b) => Math.round((dt(b) - dt(a)) / 864e5);

/** Días entre hoy y la fecha (negativo si ya pasó). */
export const diasHasta = s => Math.round((dt(s) - dt(HOY)) / 864e5);

/** «5 mar», con el año solo si no es el actual. */
export const fshort = s => { if (!s) return ''; const d = dt(s); return `${d.getDate()} ${MES[d.getMonth()]}${s.slice(0, 4) !== YEAR ? ' ' + s.slice(0, 4) : ''}`; };

/** «jue 5 mar». */
export const fdate = s => { if (!s) return ''; const d = dt(s); return `${DIAS[d.getDay()]} ${d.getDate()} ${MES[d.getMonth()]}`; };

/** «marzo», o «marzo de 2027» si no es este año. */
export const fmonth = s => { const d = dt(s); return `${MESL[d.getMonth()]}${s.slice(0, 4) !== YEAR ? ' de ' + s.slice(0, 4) : ''}`; };

/** «hoy», «mañana», «ayer», «en 3 días», «hace 2 días». */
export const rel = s => {
  const n = diasHasta(s);
  return n === 0 ? 'hoy' : n === 1 ? 'mañana' : n === -1 ? 'ayer' : n > 0 ? `en ${n} días` : `hace ${-n} días`;
};

/** Cuánto falta para una cita, en grande: «Hoy», «En 3 días», «En 2 semanas»… */
export const cuando = f => {
  const n = diasHasta(f);
  return n === 0 ? 'Hoy' : n === 1 ? 'Mañana' : n < 7 ? `En ${n} días` : n < 14 ? 'La semana que viene' : n < 60 ? `En ${Math.round(n / 7)} semanas` : `En ${Math.round(n / 30)} meses`;
};

/** Hace cuánto pasó un instante (milisegundos): «ahora mismo», «hace 3 min»… */
export const hace = (t, ahora = Date.now()) => {
  const s = Math.max(0, Math.round((ahora - t) / 1000));
  return s < 10 ? 'ahora mismo' : s < 60 ? `hace ${s} s` : s < 3600 ? `hace ${Math.round(s / 60)} min` : s < 86400 ? `hace ${Math.round(s / 3600)} h` : `hace ${Math.round(s / 86400)} días`;
};

/** Desplazamiento en días desde hoy hasta el lunes de esta semana (0 o negativo). */
export const aLunes = () => -((dt(HOY).getDay() + 6) % 7);

/** «10:30» → minutos desde medianoche; null si no hay hora válida. */
export const minutos = h => { const m = /^(\d{1,2}):(\d{2})/.exec(h || ''); return m ? +m[1] * 60 + +m[2] : null; };
