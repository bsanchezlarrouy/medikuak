"""Tareas: las normales se marcan hechas; las de «pedir cita» acaban en una cita
o esperando a que llamen (y entonces nunca pasan a Atrasado)."""
from playwright.sync_api import expect

from conftest import dentro_de


def tarea_de_cita(m, texto='Pedir cita en dermatología'):
    m.nuevo('tarea')
    m.rellenar(ep='__new', epNuevo='Lunar')
    m.opcion('tipo', 'cita')
    m.rellenar(texto=texto).guardar()


def test_una_tarea_normal_se_marca_hecha(ana, google):
    ana.nuevo('tarea')
    ana.rellenar(ep='__new', epNuevo='Rodilla', texto='Recoger el informe').guardar()
    ana.ir_a('inicio')
    ana.p.locator('label.chk', has_text='Recoger el informe').locator('input').click()
    expect(ana.p.locator('#main')).not_to_contain_text('Recoger el informe')
    ana.esperar(lambda: google.vivas('Tareas') and google.vivas('Tareas')[0]['Hecha'] == 'sí', que='que la tarea quede hecha en la hoja')


def test_si_ya_la_he_pedido_pasa_a_esperando_y_no_cuenta_como_pendiente(ana, google):
    tarea_de_cita(ana)
    ana.ir_a('inicio')
    ana.p.locator('label.chk', has_text='dermatología').locator('input').click()
    ana.ficha.locator('[data-a=tespera]').click()

    esperas = ana.p.locator('#main .s-esp')
    expect(esperas).to_contain_text('Cita en dermatología')
    expect(esperas).to_contain_text('La pediste hoy')
    expect(ana.p.locator('#main .s-hacer')).to_contain_text('Nada pendiente')
    expect(ana.p.locator('#main .s-atr')).to_have_count(0)
    ana.esperar(lambda: google.vivas('Tareas') and google.vivas('Tareas')[0]['Pedida el'], que='que se guarde la espera')


def test_cuando_dan_cita_se_apunta_y_la_tarea_se_cierra(ana, google):
    tarea_de_cita(ana)
    ana.ir_a('inicio')
    ana.p.locator('label.chk', has_text='dermatología').locator('input').click()
    ana.ficha.locator('[data-a=tcita]').click()
    ana.rellenar(med='__new', mNombre='Dr. Pérez', mEsp='Dermatología', fecha=dentro_de(8), hora='12:00').guardar()
    expect(ana.p.locator('#toast')).to_contain_text('Cita apuntada y tarea cerrada')

    ana.esperar(lambda: google.vivas('Visitas') and google.vivas('Tareas') and google.vivas('Tareas')[0]['Hecha'] == 'sí', que='que la tarea quede cerrada')
    assert google.vivas('Tareas')[0]['Cita (id)'] == google.vivas('Visitas')[0]['id']
    expect(ana.p.locator('#main .hero')).to_contain_text('Dermatología · Dr. Pérez')


def test_una_cita_pasada_sin_cerrar_sale_en_atrasado(ana, google):
    ana.apuntar_cita(fecha=dentro_de(1))
    ana.esperar(lambda: google.vivas('Visitas'), que='que la cita llegue a la hoja')
    # en la hoja, alguien la mueve a ayer: la app pregunta si fue
    hoja = google.hojas[google.hoja]['tabs']['Visitas']
    cab = hoja[0]
    hoja[1][cab.index('Fecha')] = dentro_de(-1)
    hoja[1][cab.index('Actualizado')] = '2099-01-01T00:00:00Z'
    ana.volver_a_la_app().ir_a('inicio')
    expect(ana.p.locator('#main .s-atr')).to_contain_text('¿Fue la cita de traumatología?')
