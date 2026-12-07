"""Actualizar la app sin perder nada.

Las versiones anteriores están copiadas en tests/e2e/versiones/<fecha>/. Cada test usa la app
antigua en un navegador, publica la versión actual en la misma dirección (como hace GitHub Pages)
y recarga: los datos del navegador y la hoja de Google son los que dejó la versión antigua.
"""
import pytest
from playwright.sync_api import expect

from conftest import dentro_de

ANTES = '2026-11-26T10:00:00Z'   # «Actualizado» de lo apuntado con las versiones antiguas


def empezar_con_version(versiones, movil, version, email='ana@gmail.com', nombre='Móvil Ana'):
    """Crea la familia con una versión antigua (en ella, crear la hoja no pedía confirmación)."""
    versiones.version = version
    m = movil(email, base=versiones.url).abrir().entrar()
    m.p.click('[data-a=crear]')
    m.nombrar(nombre)
    m.anadir_familiar('Lucía')
    m.esperar(lambda: m.google.vivas('Familia'), que='que Lucía llegue a la hoja')
    return m


def olvidar(m):
    """El navegador borra todo lo de la app (sin la app abierta, para que no vuelva a guardar nada)."""
    m.p.goto(m.base + 'no-existe')
    m.p.evaluate("""() => { localStorage.clear(); return new Promise(r => { const q = indexedDB.deleteDatabase('medikuak'); q.onsuccess = q.onerror = q.onblocked = () => r(); }); }""")
    m.abrir()


def actualizar(versiones, *moviles):
    """Se publica la versión actual y cada móvil vuelve a abrir la app."""
    versiones.version = None
    for m in moviles:
        m.p.reload()


@pytest.mark.parametrize('version', ['2026-11-25', '2026-11-27'])
def test_al_actualizar_se_conservan_la_hoja_los_datos_y_el_nombre_del_movil(versiones, movil, google, version):
    ana = empezar_con_version(versiones, movil, version)
    persona = google.vivas('Familia')[0]['id']
    google.anadir_fila('Episodios', id='ep1', **{'Persona (id)': persona}, Título='Dolor de rodilla', Estado='abierto', Inicio='2026-11-20', Actualizado=ANTES)
    google.anadir_fila('Medicos', id='m1', Nombre='Dra. Ruiz', Especialidad='Traumatología', Actualizado=ANTES)
    google.anadir_fila('Visitas', id='v1', **{'Episodio (id)': 'ep1', 'Médico (id)': 'm1'}, Fecha=dentro_de(6), Hora='10:30', Estado='cita', Lugar='Hospital de Cruces', Actualizado=ANTES)
    hojas_antes = set(google.hojas)

    actualizar(versiones, ana)
    expect(ana.p.locator('#ov')).to_be_hidden()   # ni entrar, ni crear hoja, ni nombre del móvil
    expect(ana.p.locator('#top .sync')).to_contain_text('Sincronizado')
    expect(ana.p.locator('#main .hero')).to_contain_text('Traumatología · Dra. Ruiz')
    ana.ir_a('mas')
    expect(ana.p.locator('#main')).to_contain_text('Móvil Ana (este)')
    assert set(google.hojas) == hojas_antes, 'no se crea otra hoja'

    # al escribir con la versión nueva, la hoja gana las columnas nuevas sin perder lo que había
    ana.apuntar_cita(episodio='Revisión', medico=('Dr. Gil', 'Oftalmología'), hora='12:00')
    ana.esperar(lambda: 'Alta' in google.hojas[google.hoja]['tabs']['Visitas'][0], que='que la pestaña Visitas tenga las columnas nuevas')
    vieja = next(v for v in google.vivas('Visitas') if v['id'] == 'v1')
    assert (vieja['Fecha'], vieja['Hora'], vieja['Médico (id)']) == (dentro_de(6), '10:30', 'm1')


def test_las_citas_antiguas_que_tomaban_el_lugar_del_medico_lo_conservan(versiones, movil, google):
    """Hasta el 27 de noviembre, el lugar de una cita era el de su médico."""
    ana = empezar_con_version(versiones, movil, '2026-11-25')
    persona = google.vivas('Familia')[0]['id']
    google.anadir_fila('Episodios', id='ep1', **{'Persona (id)': persona}, Título='Dolor de rodilla', Estado='abierto', Inicio='2026-11-20', Actualizado=ANTES)
    google.anadir_fila('Medicos', id='m1', Nombre='Dra. Ruiz', Especialidad='Traumatología', **{'Red (id)': 'osa'}, Centro='Hospital de Cruces', Actualizado=ANTES)
    google.anadir_fila('Visitas', id='v1', **{'Episodio (id)': 'ep1', 'Médico (id)': 'm1'}, Fecha=dentro_de(6), Hora='10:30', Estado='cita', Actualizado=ANTES)
    ana.volver_a_la_app()

    actualizar(versiones, ana)
    hero = ana.p.locator('#main .hero')
    expect(hero).to_contain_text('Hospital de Cruces')
    expect(hero).to_contain_text('Osakidetza')
    ana.esperar(lambda: next(v for v in google.vivas('Visitas') if v['id'] == 'v1').get('Lugar') == 'Hospital de Cruces', que='que el lugar se guarde en la cita')
    assert next(v for v in google.vivas('Visitas') if v['id'] == 'v1')['Red (id)'] == 'osa'


def test_con_la_sesion_caducada_al_actualizar_entra_sola_y_sigue_con_su_hoja(versiones, movil, google):
    ana = empezar_con_version(versiones, movil, '2026-11-27')
    ana.p.evaluate("""const g = JSON.parse(localStorage.getItem('medikuak-google')); g.exp = Date.now() - 1000;
        localStorage.setItem('medikuak-google', JSON.stringify(g)); localStorage.removeItem('medikuak-silent')""")
    actualizar(versiones, ana)
    expect(ana.p.locator('#top .sync')).to_contain_text('Sincronizado')
    expect(ana.p.locator('#ov')).to_be_hidden()
    assert len(google.hojas) == 1


def test_un_movil_que_se_unio_con_la_version_antigua_sigue_conectado(versiones, movil, google):
    ana = empezar_con_version(versiones, movil, '2026-11-27')
    google.compartir('jon@gmail.com', 'writer')
    jon = movil('jon@gmail.com', base=versiones.url).abrir('#hoja=' + google.hoja).entrar()
    jon.elegir_en_drive(google.hoja).nombrar('Móvil Jon')

    actualizar(versiones, ana, jon)
    expect(jon.p.locator('#ov')).to_be_hidden()
    jon.ir_a('familia')
    expect(jon.p.locator('#main')).to_contain_text('Lucía')


def test_si_el_navegador_olvida_sus_datos_al_entrar_encuentra_la_hoja(versiones, movil, google):
    """Safari borra lo guardado por una web que no se abre en 7 días (salvo si está en la pantalla de inicio)."""
    ana = empezar_con_version(versiones, movil, '2026-11-27')
    actualizar(versiones, ana)
    olvidar(ana)
    ana.entrar()
    expect(ana.p.locator('#ov')).to_contain_text('Ya tienes la hoja de la familia')
    ana.p.click('#ov [data-a=usar]')
    ana.nombrar('Móvil Ana')
    ana.ir_a('familia')
    expect(ana.p.locator('#main')).to_contain_text('Lucía')
    assert len(google.hojas) == 1


def test_si_no_puede_buscar_en_drive_lo_dice_y_no_crea_otra_hoja_sin_confirmar(versiones, movil, google):
    ana = empezar_con_version(versiones, movil, '2026-11-27')
    actualizar(versiones, ana)
    google.drive_activada = False
    olvidar(ana)
    ana.entrar()
    ov = ana.p.locator('#ov')
    expect(ov).to_contain_text('No se ha podido buscar la hoja en tu Drive')
    expect(ov.locator('.choice').first).to_contain_text('Ya usamos Medikuak: elegir la hoja')
    ana.p.click('#ov [data-a=crear]')
    expect(ov).to_contain_text('Si ya tenéis una hoja «Medikuak», no la crees')
    assert len(google.hojas) == 1

    ana.elegir_en_drive(google.hoja).nombrar('Móvil Ana')
    ana.ir_a('familia')
    expect(ana.p.locator('#main')).to_contain_text('Lucía')
