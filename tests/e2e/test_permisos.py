"""Quién puede ver y cambiar: Lector, y lo privado con PIN en la tablet familiar."""
from playwright.sync_api import expect

from conftest import unir


def crear_pin(m, pin='1234'):
    m.ir_a('mas')
    m.p.click('#main [data-a=pin][data-mode=set]')
    m.rellenar(n1=pin, n2=pin)
    m.ficha.locator('[data-a=pinok]').click()
    expect(m.p.locator('#toast')).to_contain_text('PIN creado')


def meter_pin(m, pin):
    m.rellenar(pin=pin)
    m.ficha.locator('[data-a=pinok]').click()


def test_un_lector_puede_ver_pero_no_cambiar(ana, movil, google):
    ana.apuntar_cita()
    ana.esperar(lambda: google.vivas('Visitas'), que='que la cita llegue a la hoja')
    eva = unir(movil, google, 'eva@gmail.com', 'Móvil Eva', rol='reader')

    expect(eva.p.locator('#top .banner')).to_contain_text('Solo lectura')
    expect(eva.p.locator('#main .hero')).to_contain_text('Dra. Ruiz')
    eva.p.click('#fab')
    expect(eva.p.locator('#toast')).to_contain_text('Solo lectura')
    expect(eva.p.locator('#sheets .sheet')).to_have_count(0)


def test_lo_privado_se_oculta_en_la_tablet_hasta_meter_el_pin(ana, movil, google):
    ana.apuntar_cita(episodio='Dolor de rodilla')
    crear_pin(ana)
    ana.esperar(lambda: google.vivas('Ajustes'), que='que el PIN llegue a la hoja')
    assert google.vivas('Ajustes')[0]['Valor'].startswith('pbkdf2$'), 'en la hoja solo queda el hash'

    # en su móvil, Ana no quiere ocultar nada: tiene que meter el PIN para desactivarlo
    ana.p.click('#main [data-a=locksw]')
    meter_pin(ana, '0000')
    expect(ana.ficha.locator('.ferr')).to_have_text('PIN incorrecto')
    meter_pin(ana, '1234')
    expect(ana.p.locator('#toast')).to_contain_text('se ve siempre')

    # marca el episodio como privado
    ana.ir_a('familia')
    ana.p.click('#main [data-k=personas]')
    ana.ficha.locator('[data-k=episodios]').click()
    ana.ficha.locator('[data-a=priv]').click()
    ana.esperar(lambda: google.vivas('Episodios')[0]['Privado'] == 'sí', que='que se guarde como privado')
    ana.cerrar_fichas().ir_a('inicio')
    expect(ana.p.locator('#main')).to_contain_text('Dolor de rodilla')

    tablet = unir(movil, google, 'haudaguretablet@gmail.com', 'Tablet')
    expect(tablet.p.locator('body')).not_to_contain_text('Dolor de rodilla')
    tablet.p.click('[data-a=unlock]')
    meter_pin(tablet, '1234')
    expect(tablet.p.locator('#main')).to_contain_text('Dolor de rodilla')

    # al salir de la app se vuelve a ocultar
    tablet.p.evaluate("Object.defineProperty(document, 'hidden', {value: true, configurable: true}); document.dispatchEvent(new Event('visibilitychange'))")
    expect(tablet.p.locator('#main')).not_to_contain_text('Dolor de rodilla')


def test_marcar_privado_pide_crear_antes_un_pin(ana):
    ana.ir_a('familia')
    ana.p.click('#main [data-k=personas]')
    ana.ficha.locator('[data-a=priv]').click()
    expect(ana.p.locator('#toast')).to_contain_text('Primero crea un PIN')
    expect(ana.ficha).to_contain_text('Crear un PIN')
