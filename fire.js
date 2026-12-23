/* Minimal Firebase client (no SDK): anonymous sign-in + Realtime Database REST and streaming.
   Same approach as the Бөкей Ордасы site. In demo mode (preview, ?demo) answers stay in this browser. */
(function () {
  'use strict';
  var CFG = {
    apiKey: 'AIzaSyA1MrLwT-vuujAW0ZbMHa8xLPvji3_ijpA',
    db: 'https://bokey-ordasy-default-rtdb.europe-west1.firebasedatabase.app'
  };
  var DEMO = /[?&]demo\b/.test(location.search) || !/\.github\.io$/.test(location.hostname);
  function lsGet(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }
  function lsSet(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function rid(n) { var s = '', a = 'abcdefghijkmnpqrstuvwxyz23456789', r = new Uint32Array(n); crypto.getRandomValues(r); for (var i = 0; i < n; i++) s += a[r[i] % a.length]; return s; }

  function Fire(role) { this.key = 'serpilis:fb-' + role; this.user = null; this._p = null; }
  Fire.prototype._set = function (uid, id, rt, exp) {
    this.user = { uid: uid, idToken: id, refreshToken: rt, exp: Date.now() + (Number(exp || 3600) - 180) * 1000 };
    lsSet(this.key, { uid: uid, refreshToken: rt });
  };
  Fire.prototype._refresh = function (rt) {
    var s = this;
    return fetch('https://securetoken.googleapis.com/v1/token?key=' + CFG.apiKey, {
      method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: 'grant_type=refresh_token&refresh_token=' + encodeURIComponent(rt)
    }).then(function (r) { if (!r.ok) throw new Error('token ' + r.status); return r.json(); })
      .then(function (j) { s._set(j.user_id, j.id_token, j.refresh_token, j.expires_in); return s.user; });
  };
  Fire.prototype.signIn = function () {
    var s = this;
    if (this.user) return Promise.resolve(this.user);
    if (this._p) return this._p;
    var saved = lsGet(this.key);
    var fresh = function () {
      return fetch('https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=' + CFG.apiKey, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{"returnSecureToken":true}'
      }).then(function (r) { if (!r.ok) throw new Error('auth ' + r.status); return r.json(); })
        .then(function (j) { s._set(j.localId, j.idToken, j.refreshToken, j.expiresIn); return s.user; });
    };
    this._p = (saved && saved.refreshToken ? this._refresh(saved.refreshToken).catch(fresh) : fresh())
      .then(function (u) { s._p = null; return u; }, function (e) { s._p = null; throw e; });
    return this._p;
  };
  Fire.prototype.url = function (path) {
    var s = this;
    return this.signIn().then(function (u) { return Date.now() < u.exp ? u : s._refresh(u.refreshToken); })
      .then(function (u) { return CFG.db + '/' + path + '.json?auth=' + encodeURIComponent(u.idToken); });
  };
  Fire.prototype.req = function (m, path, body) {
    return this.url(path).then(function (u) { return fetch(u, { method: m, body: body === undefined ? undefined : JSON.stringify(body) }); })
      .then(function (r) { return r.text().then(function (t) { if (!r.ok) { var e = new Error(m + ' ' + r.status); e.status = r.status; throw e; } return t ? JSON.parse(t) : null; }); });
  };
  Fire.prototype.get = function (p) { return this.req('GET', p); };
  Fire.prototype.put = function (p, v) { return this.req('PUT', p, v); };
  Fire.prototype.del = function (p) { return this.req('DELETE', p); };
  function setAt(tree, path, data) {
    var parts = path.split('/').filter(Boolean);
    if (!parts.length) return data;
    var root = tree && typeof tree === 'object' ? tree : {}, cur = root;
    for (var i = 0; i < parts.length - 1; i++) { if (!cur[parts[i]] || typeof cur[parts[i]] !== 'object') cur[parts[i]] = {}; cur = cur[parts[i]]; }
    if (data === null) delete cur[parts[parts.length - 1]]; else cur[parts[parts.length - 1]] = data;
    return root;
  }
  Fire.prototype.listen = function (path, cb, st) {
    var s = this, es = null, tree = null, closed = false, retry = 1000; st = st || function () {};
    function open() {
      if (closed) return;
      s.url(path).then(function (u) {
        es = new EventSource(u);
        es.addEventListener('put', function (ev) { var m = JSON.parse(ev.data); tree = setAt(tree, m.path, m.data); retry = 1000; st('live'); cb(tree); });
        es.addEventListener('patch', function (ev) { var m = JSON.parse(ev.data); for (var k in m.data) tree = setAt(tree, m.path.replace(/\/$/, '') + '/' + k, m.data[k]); cb(tree); });
        es.addEventListener('auth_revoked', function () { if (s.user) s.user.exp = 0; es.close(); setTimeout(open, 100); });
        es.addEventListener('cancel', function () { st('denied'); es.close(); });
        es.onerror = function () { if (es.readyState === 2) { es.close(); st('reconnecting'); setTimeout(open, retry); retry = Math.min(retry * 2, 15000); } };
      }, function (e) { st('error', e); setTimeout(open, retry); retry = Math.min(retry * 2, 15000); });
    }
    open();
    return { close: function () { closed = true; if (es) es.close(); } };
  };
  Fire.TS = { '.sv': 'timestamp' };

  /* demo store: same interface, data in localStorage */
  function Local(role) { this.role = role; var k = 'serpilis:demo-uid-' + role, u = lsGet(k); if (!u) { u = 'demo-' + rid(8); lsSet(k, u); } this.user = { uid: u }; }
  Local.prototype.signIn = function () { return Promise.resolve(this.user); };
  Local.prototype._all = function () { return lsGet('serpilis:demo-db') || {}; };
  Local.prototype._no = function (p) {              /* the preview behaves like the real rules: demo-old = no new rules yet, demo-lock = a password is asked */
    if (!/^lessons\//.test(p)) return null; var bad = Object.assign(new Error('401'), { status: 401 }), t = this._all().lessons, me = this.user.uid, L = t && t.serpilis || {}, is = function (k) { return L[k] && L[k][me]; };
    if (lsGet('serpilis:demo-old')) return bad; if (!lsGet('serpilis:demo-lock')) return null;
    if (/\/names$/.test(p) && !is('panel')) return bad; if (/\/ans(\/[^/]*)?$/.test(p) && !is('board') && !is('panel')) return bad; return null;
  };
  Local.prototype.get = function (p) { var x = this._no(p); if (x) return Promise.reject(x); var t = this._all(); p.split('/').forEach(function (k) { t = t == null ? null : t[k]; }); return Promise.resolve(t === undefined ? null : t); };
  Local.prototype.put = function (p, v) {
    if (/^lessons\/serpilis\/(board|panel)\//.test(p) && v && lsGet('serpilis:demo-lock') && v !== lsGet('serpilis:demo-lock')) return Promise.reject(Object.assign(new Error('401'), { status: 401 }));
    var t = this._all(); v = JSON.parse(JSON.stringify(v), function (k, x) { return x && x['.sv'] ? Date.now() : x; });
    lsSet('serpilis:demo-db', setAt(t, p, v)); return new Promise(function (r) { setTimeout(function () { r(v); }, 450); });
  };
  Local.prototype.del = function (p) { return this.put(p, null); };
  Local.prototype.listen = function (p, cb, st) { var s = this; function f() { s.get(p).then(cb); } st && st('live'); f(); var h = function (e) { if (e.key === 'serpilis:demo-db') f(); }; addEventListener('storage', h); return { close: function () { removeEventListener('storage', h); } }; };

  /* the same password as on the panel of the Тағдыр survey: only its fingerprint ever leaves the page */
  function hash(pw) { return crypto.subtle.digest('SHA-256', new TextEncoder().encode('tagdyr-pikir:' + pw)).then(function (h) { return Array.prototype.map.call(new Uint8Array(h), function (x) { return ('0' + x.toString(16)).slice(-2); }).join(''); }); }
  window.PF = { DEMO: DEMO, hash: hash, make: function (role) { return DEMO ? new Local(role) : new Fire(role); }, TS: Fire.TS, rid: rid,
    page: 'https://sheinorshin.github.io/aziyalyq-serpilis/p/' };
})();
