"""Empezar a usar la app: crear la hoja, conectar otros dispositivos y cerrar sesión."""
from playwright.sync_api import expect


def test_crear_la_hoja_de_la_familia(movil, google):
    ana = movil('ana@gmail.com').abrir().entrar()
    ana.p.click('[data-a=crear]')
    expect(ana.p.locator('[data-a=crear]')).to_contain_text('Pulsa otra vez para crear una hoja nueva y vacía')
    assert google.hojas == {}, 'el primer toque solo avisa'
    ana.p.click('[data-a=crear]')
    expect(ana.p.locator('#devIn')).to_have_value('Móvil de Ana')   # propone un nombre con el de la cuenta
    ana.nombrar('Móvil Ana')

    assert list(google.hojas[google.hoja]['tabs']) == ['Familia', 'Redes', 'Medicos', 'Episodios', 'Visitas', 'Pruebas', 'Medicacion', 'Tareas', 'Informes', 'Ajustes']
    ana.esperar(lambda: google.vivas('Redes'), que='que se suban las redes de salud')
    assert [r['Nombre'] for r in google.vivas('Redes')] == ['Osakidetza', 'Quirónsalud', 'IMQ']


def test_otro_dispositivo_con_la_misma_cuenta_encuentra_la_hoja(ana, movil, google):
    ana.esperar(lambda: google.vivas('Familia'), que='que Lucía llegue a la hoja')
    tablet = movil('ana@gmail.com').abrir().entrar()
    expect(tablet.p.locator('#ov')).to_contain_text('Ya tienes la hoja de la familia')
    tablet.p.click('#ov [data-a=usar]')
    tablet.nombrar('Tablet')

    assert len(google.hojas) == 1, 'no se crea una segunda hoja'
    tablet.ir_a('familia')
    expect(tablet.p.locator('#main')).to_contain_text('Lucía')


def test_otra_cuenta_se_une_con_el_enlace_y_el_selector_de_drive(ana, movil, google):
    google.compartir('jon@gmail.com', 'writer')
    jon = movil('jon@gmail.com').abrir('#hoja=' + google.hoja)
    expect(jon.p.locator('#ov')).to_contain_text('hoja compartida')
    jon.entrar()
    # compartida pero sin elegir en su Drive: Google no deja a la app abrirla todavía
    expect(jon.p.locator('#ov')).to_contain_text('Esta cuenta no puede abrir la hoja')

    jon.elegir_en_drive(google.hoja).nombrar('Móvil Jon')
    jon.ir_a('familia')
    expect(jon.p.locator('#main')).to_contain_text('Lucía')
    assert 'hoja=' not in jon.p.url, 'el id de la hoja se quita de la dirección'


def test_elegir_la_hoja_no_basta_si_no_esta_compartida(ana, movil, google):
    intruso = movil('intruso@gmail.com').abrir('#hoja=' + google.hoja).entrar()
    expect(intruso.p.locator('#ov')).to_contain_text('Esta cuenta no puede abrir la hoja')
    intruso.elegir_en_drive(google.hoja)
    intruso.p.wait_for_timeout(500)
    expect(intruso.p.locator('#ov')).to_contain_text('Esta cuenta no puede abrir la hoja')
    expect(intruso.p.locator('#main')).not_to_contain_text('Lucía')


def test_los_datos_siguen_al_recargar(ana):
    ana.p.reload()
    ana.ir_a('familia')
    expect(ana.p.locator('#main')).to_contain_text('Lucía')


def test_cerrar_sesion_borra_la_copia_del_movil_pero_no_la_hoja(ana, google):
    ana.esperar(lambda: google.vivas('Familia'), que='que Lucía llegue a la hoja')
    ana.ir_a('mas')
    ana.p.click('[data-a=logout]')
    expect(ana.p.locator('[data-a=logout]')).to_contain_text('Pulsa otra vez')   # pide confirmación
    ana.p.click('[data-a=logout]')
    expect(ana.p.locator('[data-a=login]')).to_be_visible()

    assert ana.p.evaluate("Object.keys(localStorage).filter(k => k.startsWith('medikuak-'))") == []
    copia = ana.p.evaluate("""new Promise(r => { const q = indexedDB.open('medikuak');
        q.onsuccess = () => { try { const g = q.result.transaction('kv').objectStore('kv').get('data'); g.onsuccess = () => r(g.result || null) } catch (e) { r(null) } } })""")
    assert copia is None
    assert [f['Nombre'] for f in google.vivas('Familia')] == ['Lucía']


def test_el_qr_se_crea_en_el_propio_movil(ana):
    de_fuera = []
    ana.ctx.on('request', lambda r: de_fuera.append(r.url) if not r.url.startswith((ana.base, 'https://sheets.googleapis.com', 'https://www.googleapis.com', 'https://fonts.')) else None)
    ana.ir_a('mas')
    ana.p.click('#main [data-a=open][data-k=dispositivos]')
    expect(ana.p.locator('#qrbox svg')).to_have_count(1)
    expect(ana.ficha.locator('code')).to_contain_text('#hoja=')
    assert de_fuera == [], 'no se descarga código de terceros para el QR'
