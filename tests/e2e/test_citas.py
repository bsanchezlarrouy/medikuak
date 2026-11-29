"""Apuntar citas, consultas, urgencias, vacunas, intervenciones y pruebas."""
import urllib.parse as up

from playwright.sync_api import expect

from conftest import dentro_de


def visita(google, **filtro):
    return next(v for v in google.vivas('Visitas') if all(v.get(k) == x for k, x in filtro.items()))


def test_apuntar_una_cita_con_lo_que_hay_que_hacer(ana, google):
    ana.apuntar_cita(fecha=dentro_de(10), red='qui', lugar='Hospital Quirónsalud', lugar2='Planta 3, consulta 14',
                     tareas='Pedir cita para la resonancia\nLlevar el volante')
    expect(ana.p.locator('#toast')).to_contain_text('Cita apuntada')
    ana.esperar(lambda: google.vivas('Visitas') and google.vivas('Tareas'), que='que la cita llegue a la hoja')

    v = visita(google)
    assert (v['Fecha'], v['Hora'], v['Estado'], v['Red (id)']) == (dentro_de(10), '10:30', 'cita', 'qui')
    assert (v['Lugar'], v['Dónde (detalle)']) == ('Hospital Quirónsalud', 'Planta 3, consulta 14')
    tareas = {t['Tarea']: t['Tipo'] for t in google.vivas('Tareas')}
    assert tareas == {'Pedir cita para la resonancia': 'cita', 'Llevar el volante': ''}

    ana.ir_a('agenda')
    expect(ana.p.locator('#main')).to_contain_text('Traumatología · Dra. Ruiz')
    expect(ana.p.locator('#main')).to_contain_text('Planta 3, consulta 14')


def test_la_proxima_cita_se_anade_al_calendario_con_la_direccion_completa(ana):
    ana.apuntar_cita(lugar='Hospital de Cruces', lugar2='Pabellón 2')
    ana.ir_a('inicio')
    href = ana.p.locator('#main .hero a[href*="calendar.google.com"]').get_attribute('href')
    q = up.parse_qs(up.urlparse(href).query)
    assert q['location'] == ['Hospital de Cruces, Pabellón 2']
    assert q['text'] == ['Lucía · Traumatología · Dra. Ruiz']


def test_editar_una_cita_conserva_el_lugar_y_deja_cambiarlo(ana, google):
    ana.apuntar_cita(red='osa', lugar='Hospital de Cruces', lugar2='Planta 1')
    ana.ir_a('agenda')
    ana.p.click('#main [data-a=open][data-k=visitas]')
    ana.ficha.locator('[data-a=form][data-f=visita]').click()

    expect(ana.ficha.locator('[name=lugar]')).to_have_value('Hospital de Cruces')
    expect(ana.ficha.locator('[name=red]')).to_have_value('osa')
    ana.rellenar(lugar='Hospital de Basurto', lugar2='Pabellón Revilla').guardar()
    ana.esperar(lambda: google.vivas('Visitas') and visita(google)['Lugar'] == 'Hospital de Basurto', que='que se guarde el cambio')
    assert visita(google)['Dónde (detalle)'] == 'Pabellón Revilla'
    assert visita(google)['Red (id)'] == 'osa'


def test_los_lugares_usados_se_sugieren_al_apuntar_otra_cita(ana):
    ana.apuntar_cita(lugar='Hospital de Cruces')
    ana.nuevo('visita', tipo='', estado='cita')
    sugerencias = ana.ficha.locator('#dl-lugar option').evaluate_all('os => os.map(o => o.value)')
    assert sugerencias == ['Hospital de Cruces']


def test_una_cita_sin_hora_no_se_guarda(ana, google):
    ana.nuevo('visita', tipo='', estado='cita')
    ana.rellenar(ep='__new', epNuevo='Rodilla', med='__new', mNombre='Dra. Ruiz', mEsp='Traumatología', fecha=dentro_de(3))
    ana.guardar()
    expect(ana.ficha.locator('.ferr')).to_have_text('Pon la hora de la cita')
    ana.p.wait_for_timeout(1500)
    assert google.vivas('Visitas') == []


def test_urgencias_no_piden_medico_y_salen_en_la_historia(ana, google):
    ana.nuevo('visita', tipo='urgencias')
    ana.rellenar(ep='__new', epNuevo='Tobillo', red='osa', lugar='Hospital de Cruces', dijo='Esguince. Reposo y hielo.').guardar()
    expect(ana.p.locator('#toast')).to_contain_text('Urgencias guardadas')
    ana.esperar(lambda: google.vivas('Visitas'), que='que las urgencias lleguen a la hoja')
    v = visita(google)
    assert (v['Tipo'], v['Médico (id)'], v['Estado']) == ('urgencias', '', 'hecha')

    ana.ir_a('familia')
    ana.p.click('#main [data-k=personas]')
    ana.ficha.locator('[data-k=episodios]').click()
    expect(ana.ficha.locator('.hist')).to_contain_text('Urgencias · Hospital de Cruces')
    expect(ana.ficha.locator('.hist')).to_contain_text('Esguince')


def test_una_vacuna_va_al_episodio_vacunas_y_crea_la_tarea_de_la_siguiente_dosis(ana, google):
    ana.nuevo('visita', tipo='vacuna')
    expect(ana.ficha.locator('[name=epNuevo]')).to_have_value('Vacunas')
    ana.opcion('estado', 'hecha')
    ana.guardar()
    expect(ana.ficha.locator('.ferr')).to_have_text('Escribe qué vacuna es')

    ana.rellenar(vacuna='Gripe', dosis='anual', lugar='Centro de salud', proxDosis='2027-10-15').guardar()
    ana.esperar(lambda: google.vivas('Tareas'), que='que la tarea llegue a la hoja')
    assert [e['Título'] for e in google.vivas('Episodios')] == ['Vacunas']
    assert google.vivas('Tareas')[0]['Tarea'] == 'Pedir cita: vacuna gripe, siguiente dosis (hacia 15 oct 2027)'
    ana.ir_a('inicio')
    expect(ana.p.locator('#main')).to_contain_text('siguiente dosis')


def test_una_intervencion_ensena_la_preparacion(ana):
    ana.apuntar_cita()
    ana.nuevo('visita', tipo='intervencion', estado='cita')
    ana.rellenar(fecha=dentro_de(2), hora='08:00', prep='Ayunas desde las 00:00').guardar()
    ana.ir_a('inicio')
    hero = ana.p.locator('#main .hero')
    expect(hero).to_contain_text('Intervención')
    expect(hero).to_contain_text('Ayunas desde las 00:00')


def test_una_analitica_citada_sale_en_la_agenda(ana):
    ana.apuntar_cita()
    ana.nuevo('prueba', tipo='analitica')
    ana.opcion('estado', 'citada')
    ana.rellenar(fecha=dentro_de(4), hora='08:15').guardar()
    ana.ir_a('agenda')
    expect(ana.p.locator('#main .tag', has_text='Analítica')).to_have_count(1)


def test_una_prueba_guardada_desde_su_ficha_no_pierde_la_red(ana, google):
    ana.apuntar_cita()
    ana.nuevo('prueba', tipo='')
    ana.rellenar(nombre='Resonancia')
    ana.opcion('estado', 'citada')
    ana.rellenar(fecha=dentro_de(6), hora='09:00', red='imq', lugar='Clínica IMQ').guardar()
    ana.ir_a('agenda')
    ana.p.click('#main [data-a=open][data-k=pruebas]')
    ana.rellenar(prep='Sin metales').guardar()
    ana.esperar(lambda: google.vivas('Pruebas') and google.vivas('Pruebas')[0]['Preparación'] == 'Sin metales', que='que se guarde la preparación')
    assert google.vivas('Pruebas')[0]['Red (id)'] == 'imq'
