"""Informes: subir una foto o un PDF a Drive desde la app, con nombre propuesto."""
from playwright.sync_api import expect

from conftest import dentro_de, unir

PDF = {'name': 'escaneo.pdf', 'mimeType': 'application/pdf', 'buffer': b'%PDF-1.4\n' + b'0' * 1200}
HOY = dentro_de(0)


def prueba_hecha(m, nombre='Resonancia'):
    """Apunta una prueba en «Dolor de rodilla», la marca como hecha y deja abierta su ficha."""
    m.apuntar_cita(episodio='Dolor de rodilla')
    m.nuevo('prueba', tipo='')
    m.rellenar(nombre=nombre).guardar()
    m.ir_a('inicio')
    m.p.click(f'#main [data-a=open][data-k=pruebas]:has-text("{nombre}")')
    m.ficha.locator('[data-a=pestado][data-v=hecha]').click()


def test_subir_el_informe_de_una_prueba_con_el_nombre_propuesto(ana, movil, google):
    jon = unir(movil, google, 'jon@gmail.com', 'Móvil Jon')
    prueba_hecha(ana)
    ana.ficha.locator('[data-a=form][data-f=doc]').click()

    ana.esperar(lambda: google.vivas('Pruebas'), que='que la prueba llegue a la hoja')
    prueba_id = google.vivas('Pruebas')[0]['id']
    expect(ana.ficha.locator('[name=prueba]')).to_have_value(prueba_id)   # viene puesta la prueba de la que sale
    expect(ana.ficha.locator('[name=titulo]')).to_have_value(f'{HOY} Dolor de rodilla - Resonancia')
    ana.ficha.locator('input[name=archivo]').set_input_files(PDF)
    expect(ana.ficha).to_contain_text('escaneo.pdf · 1 KB')
    ana.guardar()
    expect(ana.p.locator('#toast')).to_contain_text('Informe subido')

    [archivo] = google.subidos()
    assert archivo['name'] == f'{HOY} Dolor de rodilla - Resonancia.pdf'
    assert archivo['carpeta'] == 'Medikuak · Informes'
    assert archivo['bytes'] == len(PDF['buffer'])
    lectores = {p['emailAddress']: p['role'] for p in google.carpeta()['permisos']}
    assert lectores == {'ana@gmail.com': 'owner', 'jon@gmail.com': 'reader'}, 'se comparte, solo para ver, con quien tiene la hoja'

    ana.esperar(lambda: google.vivas('Informes'), que='que el informe llegue a la hoja')
    fila = google.vivas('Informes')[0]
    assert fila['Prueba (id)'] == prueba_id and fila['Enlace'].startswith('https://drive.google.com/file/d/')
    expect(ana.ficha.locator('a.li')).to_contain_text(f'{HOY} Dolor de rodilla - Resonancia')   # vuelve a la ficha de la prueba

    jon.volver_a_la_app().ir_a('familia')
    jon.p.click('#main [data-k=personas]')
    jon.ficha.locator('[data-k=episodios]').click()
    expect(jon.ficha.locator('a.li', has_text='Resonancia')).to_have_attribute('href', fila['Enlace'])


def test_el_nombre_propuesto_sigue_a_la_prueba_hasta_que_lo_cambias(ana):
    prueba_hecha(ana, 'Radiografía')
    ana.cerrar_fichas()
    ana.nuevo('doc')
    expect(ana.ficha.locator('[name=titulo]')).to_have_value(f'{HOY} Dolor de rodilla - Informe')
    ana.rellenar(prueba=ana.ficha.locator('[name=prueba] option', has_text='Radiografía').get_attribute('value'))
    expect(ana.ficha.locator('[name=titulo]')).to_have_value(f'{HOY} Dolor de rodilla - Radiografía')

    ana.rellenar(titulo='RX rodilla izquierda')
    ana.ficha.locator('[name=fecha]').fill('2026-11-02')
    ana.ficha.locator('[name=fecha]').dispatch_event('change')
    expect(ana.ficha.locator('[name=titulo]')).to_have_value('RX rodilla izquierda')   # lo escrito a mano se respeta

    ana.ficha.locator('[data-n=tituloTocado]').click()
    expect(ana.ficha.locator('[name=titulo]')).to_have_value('2026-11-02 Dolor de rodilla - Radiografía')


def test_sin_conexion_no_se_sube_y_lo_explica(ana, google):
    prueba_hecha(ana)
    ana.ficha.locator('[data-a=form][data-f=doc]').click()
    ana.ficha.locator('input[name=archivo]').set_input_files(PDF)
    ana.cortar_red()
    ana.guardar()
    expect(ana.ficha.locator('.ferr')).to_contain_text('para subir el informe hace falta internet')
    assert google.subidos() == []


def test_sin_archivo_no_deja_guardar(ana):
    prueba_hecha(ana)
    ana.ficha.locator('[data-a=form][data-f=doc]').click()
    ana.guardar()
    expect(ana.ficha.locator('.ferr')).to_have_text('Haz una foto o elige el archivo del informe')


def test_un_informe_que_ya_esta_en_drive_se_enlaza_sin_subir_nada(ana, google):
    prueba_hecha(ana)
    ana.ficha.locator('[data-a=form][data-f=doc]').click()
    ana.opcion('modo', 'enlace')
    ana.rellenar(url='https://drive.google.com/file/d/xyz/view').guardar()
    expect(ana.p.locator('#toast')).to_contain_text('Informe añadido')
    ana.esperar(lambda: google.vivas('Informes'), que='que el informe llegue a la hoja')
    assert google.vivas('Informes')[0]['Enlace'] == 'https://drive.google.com/file/d/xyz/view'
    assert google.subidos() == []
