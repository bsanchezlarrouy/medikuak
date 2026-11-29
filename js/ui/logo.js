/* El logo de una red de salud se reduce a un icono PNG pequeño para que quepa en una celda
   de la hoja (máximo 50.000 caracteres) y lo vean todos. */

const LIMITE = 45000;

export function toLogo(file) {
  return new Promise((ok, ko) => {
    const fr = new FileReader(); fr.onerror = ko;
    fr.onload = () => {
      const im = new Image(); im.onerror = ko;
      im.onload = () => {
        for (const N of [96, 72, 56, 40]) {
          const c = document.createElement('canvas'); c.width = c.height = N;
          const x = c.getContext('2d'), k = Math.min(N / im.width, N / im.height), w = im.width * k, h = im.height * k;
          x.drawImage(im, (N - w) / 2, (N - h) / 2, w, h);
          const u = c.toDataURL('image/png');
          if (u.length < LIMITE) return ok(u);
        }
        ko(new Error('grande'));
      };
      im.src = fr.result;
    };
    fr.readAsDataURL(file);
  });
}
