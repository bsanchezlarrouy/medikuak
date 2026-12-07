"""Piezas comunes de los tests de navegador.

- servidor: sirve la app desde el repositorio en un puerto libre de 127.0.0.1
- google: un Google falso nuevo para cada test (ver google_falso.py)
- movil(email): abre la app en un móvil nuevo (contexto de navegador limpio) con esa cuenta

Los tests se leen como lo que hace una persona: ana = movil('ana@gmail.com'); ana.entrar(); …
"""
import datetime as dt
import functools
import pathlib
import threading
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

import pytest
from playwright.sync_api import sync_playwright, expect

from google_falso import GoogleFalso

RAIZ = pathlib.Path(__file__).resolve().parents[2]
expect.set_options(timeout=8000)

# Errores de consola esperados: son las comprobaciones de acceso a la hoja (404, 403, 400).
ESPERADOS = ('Failed to load resource', 'ERR_FAILED', 'ERR_INTERNET_DISCONNECTED')


def dentro_de(dias):
    return (dt.date.today() + dt.timedelta(days=dias)).isoformat()


class _Silencioso(SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass


@pytest.fixture(scope='session')
def servidor():
    srv = ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(_Silencioso, directory=str(RAIZ)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    yield f'http://127.0.0.1:{srv.server_address[1]}/'
    srv.shutdown()


class Versiones:
    """Servidor en el que se puede cambiar la versión de la app sin cambiar de dirección,
    como cuando GitHub Pages publica una versión nueva: los datos del navegador se conservan.
    Las versiones antiguas son copias de su index.html en tests/e2e/versiones/<fecha>/;
    lo que no está ahí (config.js, vendor/…) se sirve desde el repositorio."""

    def __init__(self):
        self.version = None   # None = la versión actual
        versiones = self

        class Handler(_Silencioso):
            def translate_path(self, path):
                if versiones.version:
                    viejo = RAIZ / 'tests/e2e/versiones' / versiones.version / path.split('?')[0].lstrip('/')
                    if path.split('?')[0] in ('/', '') :
                        viejo = viejo / 'index.html'
                    if viejo.is_file():
                        return str(viejo)
                return super().translate_path(path)

        self.srv = ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Handler, directory=str(RAIZ)))
        threading.Thread(target=self.srv.serve_forever, daemon=True).start()
        self.url = f'http://127.0.0.1:{self.srv.server_address[1]}/'


@pytest.fixture
def versiones():
    v = Versiones()
    yield v
    v.srv.shutdown()


@pytest.fixture(scope='session')
def navegador():
    with sync_playwright() as pw:
        br = pw.chromium.launch()
        yield br
        br.close()


@pytest.fixture
def google():
    return GoogleFalso()


class Movil:
    """Un dispositivo con la app abierta. Los métodos son pasos de una persona."""

    def __init__(self, navegador, servidor, google, email, ancho=390):
        self.email, self.sin_red, self.base, self.google = email, False, servidor, google
        self.ctx = navegador.new_context(viewport={'width': ancho, 'height': 844}, locale='es-ES', timezone_id='Europe/Madrid')
        self.ctx.set_default_timeout(8000)
        google.conectar(self.ctx, self)
        self.errores = []
        self.p = self.ctx.new_page()
        self.p.on('pageerror', lambda e: self.errores.append(str(e)))
        self.p.on('console', lambda m: self.errores.append(m.text) if m.type == 'error' and not m.text.startswith(ESPERADOS) else None)

    # ---------- abrir y entrar ----------
    def abrir(self, ruta=''):
        self.p.goto(self.base + ruta)
        return self

    def entrar(self):
        """Pulsa «Entrar con Google» (Google falso responde con la cuenta de este móvil)."""
        self.p.click('[data-a=login]')
        return self

    def nombrar(self, nombre):
        """Pantalla «¿Cómo llamamos a este móvil?»."""
        self.p.fill('#devIn', nombre)
        self.p.click('[data-a=empezar]')
        expect(self.p.locator('#ov')).to_be_hidden()
        return self

    def crear_familia(self, nombre='Móvil Ana'):
        """Primera vez: entrar, crear la hoja y poner nombre al móvil."""
        self.abrir().entrar()
        self.p.click('[data-a=crear]')
        self.p.click('[data-a=crear]')   # crear una hoja nueva pide confirmación
        return self.nombrar(nombre)

    def elegir_en_drive(self, hoja):
        """Abre el selector de Drive y elige la hoja."""
        self.p.evaluate(f"window.__pickId='{hoja}'")
        self.p.click('#ov [data-a=picker]')
        return self

    # ---------- moverse ----------
    def ir_a(self, pestana):
        self.p.click(f'[data-a=tab][data-v={pestana}]')
        return self

    def texto(self, sel='#main'):
        return self.p.inner_text(sel)

    @property
    def ficha(self):
        """La ficha (hoja que sube desde abajo) de arriba."""
        return self.p.locator('#sheets .sheet').last

    def cerrar_fichas(self):
        while self.p.locator('#sheets .sheet').count():
            self.p.keyboard.press('Escape')
        return self

    def guardar(self):
        self.ficha.locator('[data-a=save]').click()
        return self

    def aviso(self):
        return self.p.inner_text('#toast')

    # ---------- apuntar ----------
    def anadir_familiar(self, nombre):
        self.ir_a('familia')
        self.p.click('#main [data-a=form][data-f=persona]')
        self.ficha.locator('input[name=nombre]').fill(nombre)
        return self.guardar()

    def nuevo(self, f, tipo=None, estado=None):
        """Botón + y una de sus opciones (p. ej. nuevo('visita', estado='cita'))."""
        self.p.click('#fab')
        sel = f'#sheets [data-a=form][data-f={f}]'
        if tipo is not None:
            sel += f'[data-tipo="{tipo}"]'
        if estado is not None:
            sel += f'[data-estado="{estado}"]'
        self.p.locator(sel).first.click()
        return self

    def rellenar(self, **campos):
        """Rellena campos de la ficha por su nombre. Los desplegables se eligen por valor."""
        for n, v in campos.items():
            el = self.ficha.locator(f'[name={n}]')
            if el.evaluate('e => e.tagName') == 'SELECT':
                el.select_option(v)
            else:
                el.fill(v)
        return self

    def opcion(self, campo, valor):
        """Botón de opción única (Tipo, ¿Cuándo?, Estado…)."""
        self.ficha.locator(f'[data-a=dset][data-n={campo}][data-v="{valor}"]').click()
        return self

    def apuntar_cita(self, episodio='Dolor de rodilla', medico=('Dra. Ruiz', 'Traumatología'), fecha=None, hora='10:30', **otros):
        """Cita futura con episodio nuevo y médico nuevo."""
        self.nuevo('visita', tipo='', estado='cita')
        self.rellenar(ep='__new', epNuevo=episodio, med='__new', mNombre=medico[0], mEsp=medico[1], fecha=fecha or dentro_de(10), hora=hora, **otros)
        return self.guardar()

    # ---------- red y sincronización ----------
    def esperar(self, condicion, ms=8000, que='la condición'):
        """Espera dejando trabajar al navegador (y a Google falso)."""
        for _ in range(ms // 100):
            if condicion():
                return
            self.p.wait_for_timeout(100)
        raise AssertionError(f'No se ha cumplido {que} en {ms} ms')

    def volver_a_la_app(self):
        """Como si la persona volviera a abrir la app: sincroniza."""
        self.p.evaluate("document.dispatchEvent(new Event('visibilitychange'))")
        self.p.wait_for_timeout(300)
        return self

    def cortar_red(self):
        self.sin_red = True
        self.ctx.set_offline(True)
        self.p.evaluate("window.dispatchEvent(new Event('offline'))")
        return self

    def volver_red(self):
        self.sin_red = False
        self.ctx.set_offline(False)
        self.p.evaluate("window.dispatchEvent(new Event('online'))")
        return self


@pytest.fixture
def movil(navegador, servidor, google):
    abiertos = []

    def abrir(email, base=None, **kw):
        m = Movil(navegador, base or servidor, google, email, **kw)
        abiertos.append(m)
        return m

    yield abrir
    errores = [(m.email, e) for m in abiertos for e in m.errores]
    for m in abiertos:
        m.ctx.close()
    assert not errores, f'Errores de JavaScript en la página: {errores}'


def unir(movil, google, email, nombre, rol='writer'):
    """Otra cuenta se une a la hoja de la familia: se la comparten, abre el enlace y la elige en su Drive."""
    google.compartir(email, rol)
    m = movil(email).abrir('#hoja=' + google.hoja).entrar()
    expect(m.p.locator('#ov')).to_contain_text('no puede abrir')
    return m.elegir_en_drive(google.hoja).nombrar(nombre)


@pytest.fixture
def ana(movil):
    """Ana ya ha creado la hoja de la familia en su móvil y ha añadido a Lucía."""
    a = movil('ana@gmail.com').crear_familia()
    a.anadir_familiar('Lucía')
    a.esperar(lambda: a.google.vivas('Familia'), que='que Lucía llegue a la hoja')
    return a
