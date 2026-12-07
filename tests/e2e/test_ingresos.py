"""Ingresos hospitalarios y urgencias, con su informe de alta."""
from playwright.sync_api import expect

from conftest import dentro_de

PDF = {'name': 'alta.pdf', 'mimeType': 'application/pdf', 'buffer': b'%PDF-1.4\n' + b'0' * 2000}
HOY = dentro_de(0)


def apuntar_ingreso(m, episodio='Neumonía', dias=3):
    m.nuevo('visita', tipo='ingreso')
    m.rellenar(ep='__new', epNuevo=episodio, red='osa', lugar='Hospital de Cruces', lugar2='Planta 5, habitación 512', fecha=dentro_de(-dias))
    return m.guardar()


def abrir_en_la_historia(m, texto):
    m.cerrar_fichas().ir_a('familia')
    m.p.click('#main [data-k=personas]')
    m.ficha.locator('[data-k=episodios]').first.click()
    m.ficha.locator('.hist .hi', has_text=texto).click()


def test_un_ingreso_en_curso_sale_en_inicio_y_al_dar_el_alta_se_adjunta_el_informe(ana, google):
    apuntar_ingreso(ana, dias=3)
    expect(ana.p.locator('#toast')).to_contain_text('Ingreso apuntado')
    ana.ir_a('inicio')
    ingresado = ana.p.locator('#main .s-ing')
    expect(ingresado).to_contain_text('Lucía · Neumonía')
    expect(ingresado).to_contain_text('Hospital de Cruces · Planta 5, habitación 512 · 3 días')

    ingresado.locator('[data-a=alta]').click()
    expect(ana.ficha.locator('h2')).to_contain_text('Dar el alta')
    expect(ana.ficha.locator('[name=fin]')).to_have_value(HOY)
    ana.ficha.locator('input[name=archivo]').set_input_files(PDF)
    expect(ana.ficha).to_contain_text(f'«{HOY} Neumonía - Informe de alta.pdf»')
    ana.guardar()
    expect(ana.p.locator('#toast')).to_contain_text('con su informe')
    expect(ana.p.locator('#main .s-ing')).to_have_count(0)

    [archivo] = google.subidos()
    assert archivo['name'] == f'{HOY} Neumonía - Informe de alta.pdf'
    ana.esperar(lambda: google.vivas('Informes') and google.vivas('Visitas')[0]['Alta'], que='que el alta y el informe lleguen a la hoja')
    visita = google.vivas('Visitas')[0]
    assert (visita['Tipo'], visita['Fecha'], visita['Alta']) == ('ingreso', dentro_de(-3), HOY)
    assert google.vivas('Informes')[0]['Visita (id)'] == visita['id']

    abrir_en_la_historia(ana, 'Ingreso')
    expect(ana.ficha.locator('.kv')).to_contain_text('(3 días)')
    expect(ana.ficha.locator('a.li')).to_contain_text('Informe de alta')


def test_urgencias_con_el_informe_adjunto_al_apuntarlas(ana, google):
    ana.nuevo('visita', tipo='urgencias')
    ana.rellenar(ep='__new', epNuevo='Tobillo', lugar='Hospital de Cruces', dijo='Esguince')
    ana.ficha.locator('input[name=archivo]').set_input_files(PDF)
    ana.guardar()
    expect(ana.p.locator('#toast')).to_contain_text('Urgencias guardadas, con su informe')
    assert [a['name'] for a in google.subidos()] == [f'{HOY} Tobillo - Alta de urgencias.pdf']


def test_el_informe_de_alta_se_puede_adjuntar_despues_desde_la_visita(ana, google):
    ana.nuevo('visita', tipo='urgencias')
    ana.rellenar(ep='__new', epNuevo='Tobillo', lugar='Hospital de Cruces').guardar()
    abrir_en_la_historia(ana, 'Urgencias')
    ana.ficha.locator('[data-a=form][data-f=doc]', has_text='Adjuntar el informe de alta').click()
    expect(ana.ficha.locator('h2')).to_contain_text('Informe de alta')
    expect(ana.ficha.locator('[name=titulo]')).to_have_value(f'{HOY} Tobillo - Alta de urgencias')
    ana.ficha.locator('input[name=archivo]').set_input_files(PDF)
    ana.guardar()
    expect(ana.p.locator('#toast')).to_contain_text('Informe subido')
    expect(ana.ficha.locator('a.li')).to_contain_text('Alta de urgencias')   # vuelve a la visita, ya con su informe
    ana.esperar(lambda: google.vivas('Informes'), que='que el informe llegue a la hoja')
    assert google.vivas('Informes')[0]['Visita (id)'] == google.vivas('Visitas')[0]['id']


def test_un_ingreso_programado_sale_en_la_agenda_sin_pedir_hora(ana):
    ana.nuevo('visita', tipo='ingreso')
    ana.opcion('estado', 'cita')
    ana.rellenar(ep='__new', epNuevo='Cirugía de rodilla', lugar='Hospital de Basurto', fecha=dentro_de(5), prep='Ayunas desde las 00:00').guardar()
    expect(ana.p.locator('#toast')).to_contain_text('Ingreso programado apuntado')
    ana.ir_a('agenda')
    expect(ana.p.locator('#main .tag', has_text='Ingreso')).to_have_count(1)
    expect(ana.p.locator('#main')).to_contain_text('Hospital de Basurto')
