# Medikuak

Citas médicas de la familia: visitas, pruebas, medicación, tareas e informes, organizados por persona y episodio. Se usa desde el móvil y funciona sin conexión.

- **Web pública:** HTML, CSS y JavaScript sin servidor ni compilación, en GitHub Pages.
- **Datos privados:** una hoja de Google Sheets llamada «Medikuak», creada por la propia app en el Drive de quien la crea. Tiene una pestaña por tabla: Familia, Redes, Medicos, Episodios, Visitas, Pruebas, Medicacion, Tareas e Informes.
- **Acceso:** cada persona entra con su cuenta de Google. Solo puede entrar quien tenga la hoja compartida: Editor para cambiar cosas, Lector solo para ver.
- **Permiso mínimo:** la app pide `drive.file`, así que solo puede abrir la hoja que ella crea o la que el usuario elige con el selector de Google Drive. No ve el resto del Drive.
- **Sin conexión:** copia en el móvil (IndexedDB). Cada registro guarda «Actualizado» y gana el cambio más reciente. Los borrados se marcan y se limpian a los 30 días. Sincroniza al abrir, al volver a la app, al recuperar la conexión y cada 20 s.

## Archivos

| Archivo | Qué es |
| --- | --- |
| `index.html` | La página: solo el esqueleto y la carga de estilos y código |
| `css/app.css` | Estilos (móvil y, desde 760 px, tablet) |
| `js/` | El código, en módulos (ver «Desarrollo») |
| `tests/` | Tests de la lógica y de la app completa |
| `config.js` | ID de cliente de Google y clave del selector de Drive (nada secreto) |
| `manifest.webmanifest`, `icon-*.png` | Para añadirla a la pantalla de inicio |
| `vendor/qrcode.js` | Generador de códigos QR ([qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator), MIT), guardado aquí para no cargar código de terceros |

## Puesta en marcha (una vez)

Medikuak tiene su propio proyecto de Google Cloud, **medikuak** (número 163541765712), separado del de la lista de la compra. Es gratis y no necesita facturación.

1. **GitHub Pages.** En el repositorio: Settings → Pages → *Deploy from a branch* → rama `main`, carpeta `/ (root)`. La app queda en `https://bsanchezlarrouy.github.io/medikuak/`.
2. **APIs activadas** en el proyecto: Google Sheets API, Google Picker API y Google Drive API (esta última solo para que un dispositivo nuevo encuentre solo la hoja).
3. **Google Auth Platform** (pantalla de permiso): app «Medikuak», audiencia *External*, en modo prueba.
   - *Test users:* el correo de cada cuenta que vaya a entrar.
   - *Data access:* `openid`, `userinfo.email`, `userinfo.profile` y `drive.file`.
4. **Cliente OAuth «Medikuak»** (tipo *Web application*):
   - *Orígenes de JavaScript autorizados:* `https://bsanchezlarrouy.github.io`
   - *URI de redirección autorizados:* `https://bsanchezlarrouy.github.io/medikuak/` (con la barra final)
5. **Clave de API «Medikuak Picker»** para el selector de Google Drive:
   - *Restricciones de aplicación:* Sitios web → `https://bsanchezlarrouy.github.io/*` (sin `/medikuak/`: el navegador solo envía el dominio al selector)
   - *Restricciones de API:* solo Google Picker API.
6. El ID de cliente y la clave van en `config.js`. Ninguno es secreto: la clave solo funciona desde esta web y solo para el selector.

Si alguien nuevo tiene que entrar, añade su correo en *Test users* y comparte con él la hoja.

## Primer uso

1. En tu móvil, abre la app → **Entrar con Google** → **Crear la hoja de la familia** → pon nombre al móvil.
2. Abre la hoja (Más → Abrir en Google Sheets) → **Compartir** → añade el correo de la otra persona como **Editor**.
3. En su móvil: Más → **Conectar otro móvil** en el tuyo, y que escanee el QR. Entra con su cuenta y, cuando la app lo pida, elige la hoja «Medikuak» en su Drive (solo la primera vez).
4. En cada móvil: menú del navegador → **Añadir a pantalla de inicio**.

## Personas y episodios privados

- Desde la ficha de una persona o de un episodio: **Marcar como privado**. Si la persona es privada, también lo son todos sus episodios, citas, pruebas, medicación, tareas e informes.
- El PIN (de 4 a 8 números) se crea en Más y es el mismo en todos los dispositivos. Se guarda en la pestaña Ajustes como huella PBKDF2, nunca el PIN en claro.
- En cada dispositivo, «Ocultar lo privado en este dispositivo» está activado por defecto. En vuestros móviles se puede desactivar metiendo el PIN; en la tablet familiar, déjalo activado.
- «Ver lo privado» lo muestra durante 5 minutos o hasta salir de la app.
- **Límite:** el PIN oculta lo privado en la app, no en la hoja. Quien abra la hoja en Google Sheets con una cuenta que tenga acceso puede verlo. Por eso conviene compartir la hoja con la cuenta de la tablet (haudaguretablet@gmail.com) como **Lector**.

## Notas

- La app solo se conecta a servicios de Google. Todo su código está en este repositorio; lo único que carga de fuera es el selector de Google Drive, que es de Google.

- El enlace del QR lleva el id de la hoja después de `#`, así que el navegador no lo envía a GitHub. El enlace no da acceso por sí solo.
- **Cerrar sesión** (en Más) revoca el permiso de Google y borra la copia de ese móvil. La hoja no se toca.
- Cada sesión de Google dura una hora. Al caducar, la app intenta renovarla sola; si no puede, el aviso de arriba dice «toca para entrar».
- Las columnas «(id)» de la hoja enlazan con otras pestañas. Se puede leer y corregir texto en la hoja, pero no cambies los ids ni la columna «Logo (no tocar)».
- **Ingresos hospitalarios:** son un tipo de visita dentro del episodio (el episodio es el problema de salud: «Neumonía»; el ingreso, lo que pasa en él). Tienen fecha de ingreso y de alta; mientras no hay alta salen arriba en Inicio con «Dar el alta y adjuntar el informe». También se pueden apuntar ingresos programados.
- **Informes de alta:** en urgencias y al dar el alta de un ingreso se puede adjuntar el informe en el mismo formulario, o después desde la visita («Adjuntar el informe de alta»). Se nombra «fecha episodio - Informe de alta» o «- Alta de urgencias».
- **Informes:** desde una prueba («Subir informe») o desde «Añadir → Informe» se hace una foto o se elige un PDF (hasta 50 MB) y la app lo sube a la carpeta «Medikuak · Informes» del Drive de quien lo sube. Propone el nombre «fecha episodio - prueba» (por ejemplo «2026-12-07 Dolor de rodilla - Resonancia.pdf»), que se puede cambiar. La carpeta se comparte, solo para ver y sin enviar correos, con quien tenga la hoja; quien se una después recibe acceso a la carpeta la próxima vez que alguien suba un informe. La hoja guarda solo el enlace. Hace falta conexión para subir; si el archivo ya está en Drive, se puede pegar su enlace.
- Como con la hoja, el PIN no oculta los informes en Drive: quien tenga la hoja compartida puede abrir la carpeta de informes desde Google Drive.

## Desarrollo

La app no necesita compilar: los navegadores cargan los módulos de `js/` tal cual. Para probarla en local, sirve la carpeta con cualquier servidor estático (por ejemplo `python3 -m http.server`); para entrar con Google en local hay que añadir esa dirección a los orígenes del cliente OAuth.

### Cómo está organizado el código

Va de lo que no depende de nada a lo que pinta la pantalla. Las capas de abajo no importan nada de las de arriba.

| Capa | Archivos | Qué hace |
| --- | --- | --- |
| Lógica pura | `util.js`, `fechas.js`, `esquema.js`, `fusion.js`, `pin.js`, `enlaces.js`, `validacion.js` | Fechas, columnas de la hoja y conversión fila ↔ registro, cómo se juntan los cambios (gana el más reciente), PIN, enlace de Google Calendar, reglas de los formularios. Sin pantalla ni red: se prueba en Node. |
| Estado y datos | `configuracion.js`, `almacen.js`, `estado.js`, `datos.js` | `config.js` y localStorage, copia en IndexedDB, el estado compartido (`D` datos, `C` ajustes del dispositivo, `auth` sesión, `S` pantalla) y las consultas: qué se ve, qué es privado, lista de citas. |
| Google | `google/auth.js`, `google/api.js`, `google/hoja.js`, `google/picker.js` | Entrar con OAuth, llamadas a la API con sus errores, leer y escribir la hoja, selector de Drive. |
| Cambios | `sync.js`, `acciones.js`, `guardar.js` | Sincronizar y conectar la hoja; `write()` (todo cambio pasa por aquí: guarda, pinta, «Deshacer» y sincroniza); guardar cada formulario. |
| Pantalla | `ui/…`, `eventos.js`, `main.js` | Piezas, pestañas (`ui/vistas/`), fichas, formularios, pantalla de bienvenida; qué hace cada botón (`data-a` → `ACCIONES`); arranque. |

Para que la lógica no dependa de las vistas, `estado.js` exporta `ui` (render, toast…) y `main.js` lo rellena con las funciones de pintar.

Para añadir un campo: añádelo al final de su tabla en `esquema.js` (las columnas se buscan por título, así que las hojas existentes siguen funcionando), y luego a su formulario (`ui/formularios.js`), a `guardar.js` y, si tiene reglas, a `validacion.js`.

### Compatibilidad con versiones anteriores

- Las columnas de la hoja se buscan por su título: una hoja creada con una versión anterior se lee aunque le falten columnas, y las gana la primera vez que se escribe en esa pestaña. Las pestañas que falten se crean solas.
- Los cambios de datos entre versiones están en `js/migraciones.js` y se aplican al sincronizar (por ejemplo, las citas de antes del 27/11/2026 toman el lugar de su médico).
- `tests/e2e/test_actualizar.py` abre la app con versiones antiguas (copiadas en `tests/e2e/versiones/`), publica la actual en la misma dirección y comprueba que no se pierde nada: hoja, datos, nombre del móvil, sesión y móviles unidos con el selector. Al cambiar algo que afecte a lo guardado, añade ahí una copia de la versión anterior.

### Tests

```sh
npm test               # lógica, con el runner de Node (sin instalar nada)
python3 -m pytest      # app completa en Chromium, con Google simulado
```

- `tests/unit/`: tests rápidos de la lógica: fechas, filas de la hoja y hojas de versiones anteriores, juntar cambios y deshacer, privado y PIN, citas y Google Calendar, validación y guardado de formularios.
- `tests/e2e/`: la app abierta en uno o varios «móviles» a la vez, cada uno con su cuenta. `google_falso.py` hace de Google (OAuth, Sheets, Drive y selector) en memoria, con las mismas reglas de acceso que el permiso `drive.file`: los tests nunca tocan Google de verdad. `conftest.py` tiene los pasos de una persona (`crear_familia`, `apuntar_cita`, `elegir_en_drive`, `cortar_red`…), para que cada test se lea como lo que hace.
- Para los tests de navegador: `pip install pytest playwright` y `python3 -m playwright install chromium`.
- GitHub los ejecuta en cada cambio (`.github/workflows/tests.yml`).
