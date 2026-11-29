"""Google simulado para los tests de navegador.

Hace de OAuth, Sheets, Drive y el selector de Drive en memoria, con las mismas reglas de
acceso que Google con el permiso drive.file:

- una cuenta solo puede abrir una hoja si la creó con la app o la eligió en el selector (grants)
- además tiene que tenerla compartida: 'owner', 'writer' o 'reader' (roles)
- un Lector recibe 403 al escribir

Nada sale a internet: todas las peticiones a Google las responde esta clase.
"""
import json
import re
import urllib.parse as up

# El selector de Drive falso «elige» la hoja que el test haya puesto en window.__pickId,
# y avisa a Google (falso) para que la cuenta quede con permiso sobre ese archivo.
PICKER_JS = '''window.gapi={load:(n,o)=>setTimeout(o.callback,10)};window.google=window.google||{};
google.picker={ViewId:{SPREADSHEETS:'s'},DocsViewMode:{LIST:'l'},Action:{PICKED:'picked'},
DocsView:function(){this.setMode=()=>this;this.setOwnedByMe=()=>this},
PickerBuilder:function(){let cb,tok;const b={addView:()=>b,setOAuthToken:t=>{tok=t;return b},setDeveloperKey:()=>b,setAppId:()=>b,setLocale:()=>b,setTitle:()=>b,
 setCallback:f=>{cb=f;return b},build:()=>({setVisible:()=>{fetch('https://sheets.googleapis.com/__grant/'+window.__pickId,{headers:{Authorization:'Bearer '+tok}}).then(()=>cb({action:'picked',docs:[{id:window.__pickId}]}))}})};return b}};'''


def _json(route, obj, status=200):
    route.fulfill(status=status, content_type='application/json', body=json.dumps(obj))


def _email(req):
    m = re.match(r'Bearer tok-(.+)', req.headers.get('authorization', ''))
    return up.unquote(m.group(1)) if m else None


def _pestana(rango):
    return up.unquote(rango).split('!')[0]


class GoogleFalso:
    def __init__(self):
        self.hojas = {}       # id -> {'title', 'tabs': {pestaña: [filas]}}
        self.permisos = set()  # (email, id): la app puede abrirla con esa cuenta
        self.roles = {}       # (email, id) -> 'owner' | 'writer' | 'reader'
        self.drive_activada = True
        self._n = 0

    # ---------- para los tests ----------
    @property
    def hoja(self):
        """La única hoja (casi todos los tests crean una)."""
        assert len(self.hojas) == 1, f'hay {len(self.hojas)} hojas'
        return next(iter(self.hojas))

    def compartir(self, email, rol='writer', hoja=None):
        self.roles[(email, hoja or self.hoja)] = rol

    def filas(self, pestana, hoja=None):
        """Filas con datos de una pestaña, como diccionarios {título: valor}."""
        tabla = self.hojas[hoja or self.hoja]['tabs'].get(pestana, [])
        if not tabla:
            return []
        cab = tabla[0]
        return [dict(zip(cab, f)) for f in tabla[1:] if any(str(c) for c in f)]

    def vivas(self, pestana, hoja=None):
        return [f for f in self.filas(pestana, hoja) if f.get('Borrado') != 'sí']

    # ---------- rutas para un contexto de navegador ----------
    def conectar(self, ctx, movil):
        """movil: objeto con .email (cuenta que «elige» en Google) y .sin_red (bool)."""
        def oauth(route):
            q = up.parse_qs(up.urlparse(route.request.url).query)
            destino = (q['redirect_uri'][0] + '#access_token=tok-' + up.quote(movil.email)
                       + '&expires_in=3600&token_type=Bearer&state=' + q['state'][0])
            route.fulfill(status=302, headers={'Location': destino})

        def userinfo(route):
            e = _email(route.request)
            _json(route, {'email': e, 'given_name': e.split('@')[0].capitalize()})

        def sheets(route):
            if movil.sin_red:
                return route.abort()
            self._sheets(route)

        def drive(route):
            if movil.sin_red:
                return route.abort()
            e = _email(route.request)
            if not self.drive_activada:
                return _json(route, {'error': {'code': 403}}, 403)
            _json(route, {'files': [{'id': i, 'name': h['title'], 'modifiedTime': '2026-11-25T10:00:00Z',
                                     'ownedByMe': self.roles.get((e, i)) == 'owner', 'owners': [{'displayName': 'Ana'}]}
                                    for i, h in self.hojas.items() if (e, i) in self.permisos]})

        ctx.route('https://accounts.google.com/**', oauth)
        ctx.route('https://openidconnect.googleapis.com/**', userinfo)
        ctx.route('https://sheets.googleapis.com/**', sheets)
        ctx.route('https://www.googleapis.com/drive/**', drive)
        ctx.route('https://apis.google.com/**', lambda r: r.fulfill(content_type='text/javascript', body=PICKER_JS))
        ctx.route('https://oauth2.googleapis.com/**', lambda r: _json(r, {}))
        ctx.route('https://fonts.googleapis.com/**', lambda r: r.abort())

    # ---------- Sheets ----------
    def _acceso(self, route, email, hid, escribir):
        rol = self.roles.get((email, hid))
        if hid not in self.hojas or (email, hid) not in self.permisos or rol is None:
            _json(route, {'error': {'code': 404}}, 404)
            return False
        if escribir and rol == 'reader':
            _json(route, {'error': {'code': 403}}, 403)
            return False
        return True

    def _escribir(self, hid, rango, valores):
        filas = self.hojas[hid]['tabs'].setdefault(_pestana(rango), [])
        for i, f in enumerate(valores):
            while len(filas) <= i:
                filas.append([])
            filas[i] = f

    def _sheets(self, route):
        req = route.request
        email = _email(req)
        if not email:
            return _json(route, {'error': {'code': 401}}, 401)
        url = up.urlparse(req.url)
        body = json.loads(req.post_data) if req.post_data else None

        if url.path.startswith('/__grant/'):          # el selector de Drive da permiso sobre el archivo
            self.permisos.add((email, url.path.split('/__grant/')[1]))
            return _json(route, {})

        if url.path == '/v4/spreadsheets' and req.method == 'POST':
            self._n += 1
            hid = 'HOJA%05dxxxxxxxxxxxxxxxxxxxxxx' % self._n
            self.hojas[hid] = {'title': body['properties']['title'], 'tabs': {s['properties']['title']: [] for s in body['sheets']}}
            self.permisos.add((email, hid))
            self.roles[(email, hid)] = 'owner'
            return _json(route, {'spreadsheetId': hid})

        hid, resto = re.match(r'/v4/spreadsheets/([^/:]+)(.*)$', url.path).groups()
        escribir = req.method != 'GET'
        if not self._acceso(route, email, hid, escribir):
            return
        tabs = self.hojas[hid]['tabs']

        if resto == '':
            return _json(route, {'properties': {'title': self.hojas[hid]['title']}, 'sheets': [{'properties': {'title': t}} for t in tabs]})
        if resto == ':batchUpdate':
            for r in body['requests']:
                tabs.setdefault(r['addSheet']['properties']['title'], [])
            return _json(route, {})
        if resto == '/values:batchGet':
            out = []
            for r in up.parse_qs(url.query)['ranges']:
                if _pestana(r) not in tabs:
                    return _json(route, {'error': {'code': 400}}, 400)   # como Google: pestaña que no existe
                filas = list(tabs[_pestana(r)])
                while filas and not any(str(c) for c in filas[-1]):
                    filas.pop()
                out.append({'range': r, 'values': filas})
            return _json(route, {'valueRanges': out})
        if resto == '/values:batchUpdate':
            for d in body['data']:
                self._escribir(hid, d['range'], d['values'])
            return _json(route, {})
        if resto.startswith('/values/'):
            self._escribir(hid, resto[len('/values/'):], body['values'])
            return _json(route, {})
        _json(route, {'error': {'code': 400}}, 400)
