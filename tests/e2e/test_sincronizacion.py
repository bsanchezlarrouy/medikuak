"""Varios dispositivos, sin conexión, deshacer y hojas de versiones anteriores."""
from playwright.sync_api import expect

from conftest import unir


def test_lo_que_apunta_un_movil_lo_ve_el_otro(ana, movil, google):
    ana.esperar(lambda: google.vivas('Familia'), que='que Lucía llegue a la hoja')
    jon = unir(movil, google, 'jon@gmail.com', 'Móvil Jon')
    jon.ir_a('medicos')
    jon.p.click('#main [data-a=form][data-f=medico]')
    jon.rellenar(nombre='Dr. Gil', esp='Oftalmología').guardar()
    jon.esperar(lambda: google.vivas('Medicos'), que='que el médico llegue a la hoja')

    ana.volver_a_la_app().ir_a('medicos')
    expect(ana.p.locator('#main')).to_contain_text('Dr. Gil')
    ana.p.click('#main [data-k=medicos]')
    expect(ana.ficha).to_contain_text('Apuntado desde Móvil Jon')


def test_sin_conexion_se_guarda_en_el_movil_y_se_sube_al_volver(ana, google):
    ana.esperar(lambda: google.vivas('Familia'), que='que Lucía llegue a la hoja')
    ana.cortar_red()
    ana.anadir_familiar('Ane')
    expect(ana.p.locator('#top .sync')).to_contain_text('Sin conexión · 1 cambio por enviar')
    ana.p.wait_for_timeout(1500)
    assert [f['Nombre'] for f in google.vivas('Familia')] == ['Lucía'], 'sin red no llega nada'

    ana.volver_red()
    ana.esperar(lambda: len(google.vivas('Familia')) == 2, que='que Ane llegue a la hoja al volver la red')
    expect(ana.p.locator('#top .sync')).to_contain_text('Sincronizado')


def test_borrar_y_deshacer(ana, google):
    ana.apuntar_cita()
    ana.esperar(lambda: google.vivas('Visitas'), que='que la cita llegue a la hoja')
    ana.ir_a('agenda')
    ana.p.click('#main [data-a=open][data-k=visitas]')
    ana.ficha.locator('[data-a=borrar]').click()
    ana.esperar(lambda: not google.vivas('Visitas'), que='que se borre en la hoja')
    borrada = google.filas('Visitas')[0]
    assert borrada['Fecha'] == '' and borrada['Lugar'] == '', 'al borrar no quedan datos en la hoja'

    ana.p.click('#toast [data-a=undo]')
    ana.esperar(lambda: google.vivas('Visitas'), que='que vuelva a la hoja')
    expect(ana.p.locator('#main')).to_contain_text('Dra. Ruiz')


def test_una_hoja_antigua_sin_algunas_columnas_se_sigue_usando(ana, movil, google):
    ana.apuntar_cita(hora='10:30')
    ana.esperar(lambda: google.vivas('Visitas'), que='que la cita llegue a la hoja')
    # la pestaña Visitas como la dejó una versión anterior: sin Tipo ni Preparación
    tab = google.hojas[google.hoja]['tabs']['Visitas']
    quedan = [i for i, c in enumerate(tab[0]) if c not in ('Tipo', 'Preparación')]
    google.hojas[google.hoja]['tabs']['Visitas'] = [[f[i] if i < len(f) else '' for i in quedan] for f in tab]

    jon = unir(movil, google, 'jon@gmail.com', 'Móvil Jon')
    jon.ir_a('agenda')
    expect(jon.p.locator('#main')).to_contain_text('10:30')
    # al cambiar algo en Visitas, la pestaña recupera todas las columnas sin perder lo que había
    jon.apuntar_cita(episodio='Revisión anual', medico=('Dr. Gil', 'Oftalmología'), hora='12:00')
    jon.esperar(lambda: 'Tipo' in google.hojas[google.hoja]['tabs']['Visitas'][0], que='que se reescriba la cabecera')
    assert sorted(v['Hora'] for v in google.vivas('Visitas')) == ['10:30', '12:00']


def test_una_pestana_que_falta_se_crea_sola(ana, google):
    del google.hojas[google.hoja]['tabs']['Ajustes']
    ana.anadir_familiar('Ane')
    ana.esperar(lambda: 'Ajustes' in google.hojas[google.hoja]['tabs'] and len(google.vivas('Familia')) == 2, que='que se cree la pestaña')
