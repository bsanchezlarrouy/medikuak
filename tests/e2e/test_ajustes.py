"""Pantalla Más: logos de las redes de salud y nombre del dispositivo."""
from playwright.sync_api import expect

from conftest import RAIZ


def test_el_logo_de_una_red_se_reduce_y_se_guarda_en_la_hoja(ana, google):
    ana.ir_a('mas')
    ana.p.click('#main [data-a=form][data-f=red][data-id=osa]')
    ana.ficha.locator('input[type=file]').set_input_files(str(RAIZ / 'icon-512.png'))
    expect(ana.ficha.locator('.logoprev img')).to_have_count(1)
    ana.guardar()
    ana.esperar(lambda: any(r['id'] == 'osa' and r['Logo (no tocar)'] for r in google.vivas('Redes')), que='que el logo llegue a la hoja')
    logo = next(r['Logo (no tocar)'] for r in google.vivas('Redes') if r['id'] == 'osa')
    assert logo.startswith('data:image/png;base64,')
    assert len(logo) < 45000, 'cabe en una celda de Google Sheets'


def test_cambiar_el_nombre_del_movil(ana):
    ana.ir_a('mas')
    ana.p.fill('#devname', 'Móvil de Ana nuevo')
    ana.p.click('[data-a=devname]')
    expect(ana.p.locator('#main')).to_contain_text('Móvil de Ana nuevo (este)')


def test_en_pantalla_ancha_las_fichas_salen_al_lado(movil):
    tablet = movil('ana@gmail.com', ancho=1100).crear_familia('Tablet')
    tablet.anadir_familiar('Lucía')
    tablet.p.click('#main [data-k=personas]')
    caja = tablet.ficha.bounding_box()
    assert caja['x'] > 400, 'en tablet la ficha es un panel lateral, no una hoja a pantalla completa'
