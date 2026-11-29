/* PIN compartido para ver lo privado. Se guarda en la hoja solo como hash PBKDF2-SHA256
   con sal aleatoria: «pbkdf2$<iteraciones>$<sal base64>$<hash base64>». */

export const ITERACIONES = 150000;

const b64 = u => btoa(String.fromCharCode(...new Uint8Array(u)));
const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));

export async function pinHash(pin, salt, iter = ITERACIONES) {
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(pin), 'PBKDF2', false, ['deriveBits']);
  return b64(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: iter }, k, 256));
}

/** Valor a guardar para un PIN nuevo. */
export async function pinNuevo(pin, iter = ITERACIONES) {
  const sa = crypto.getRandomValues(new Uint8Array(16));
  return `pbkdf2$${iter}$${b64(sa)}$${await pinHash(pin, sa, iter)}`;
}

/** ¿Coincide el PIN con el valor guardado? Un valor vacío o mal formado nunca coincide. */
export async function pinOk(pin, guardado) {
  const [tipo, it, sa, h] = String(guardado || '').split('$');
  if (tipo !== 'pbkdf2' || !h) return false;
  try { return await pinHash(pin, unb64(sa), +it) === h; } catch (e) { return false; }
}

/** 4 a 8 números. */
export const pinValido = v => /^\d{4,8}$/.test(v || '');
