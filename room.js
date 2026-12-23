/* Телефон бөлмесі. QR әрқашан біреу: p/ беті. Әр сабақтың жауабы бөлек сақталады (басталған уақыты бойынша). Аты-жөні тек panel/ бетінде, құпия сөзбен көрінеді, тақтада аты шықпайды.
   Сабақ өтетін компьютерге құпия сөз бір рет енгізіледі. Құпия сөз болмаса немесе дерекқордың жаңа ережесі әлі қойылмаса, бір сабаққа арналған кодпен істейді (rooms). */
const ROOM = (() => {
  const G = {jp: 'naryn', kr: 'tastobe', sg: 'akbulak'}, back = Object.fromEntries(Object.entries(G).map(([a, b]) => [b, a]));      /* the ready-made rules know three group ids */
  const PRE = 'serpilis:' + (PF.DEMO ? 'demo-' : 'live-');      /* rehearsal rooms never mix with real ones */
  const get = (k, d) => { try { return JSON.parse(localStorage.getItem(PRE + k)) ?? d; } catch (e) { return d; } }, set = (k, v) => { try { localStorage.setItem(PRE + k, JSON.stringify(v)); } catch (e) {} };
  const db = PF.make('host'), R = {state: 'off', code: '', list: [], onchange: null, cur: '-', G, back, one: null}; let ear = null, tries = 0, uid = '', now = null, last = '-', noPass = false;      /* one: true = the QR that never changes, false = a code for one lesson, null = not known yet */
  const L = 'lessons/serpilis/', HOUR = 36e5, no = e => e && (e.status === 401 || e.status === 403);
  const say = () => R.onchange && R.onchange();
  const parse = v => { try { const o = JSON.parse(v); return o && typeof o === 'object' ? o : {}; } catch (e) { return {}; } };
  function read(t) {
    const s = t && t.students || {}, a = t && t.answers || {};
    R.list = Object.keys(s).map(id => { const x = parse(a[id] && a[id].t3 && a[id].t3.sym); return {id, name: String(s[id].name || ''), g: back[s[id].group] || 'jp', b: String(x.b || ''), k: String(x.k || ''), j: String(x.j || '')}; }).sort((p, q) => hash(p.id) - hash(q.id)); say();
  }
  const hash = s => { let h = 7; for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };      /* an order that says nothing about who was first */
  const wait = (p, ms) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error('late')), ms))]);
  R.url = () => new URL((window.PHONE || 'p/') + (R.one ? '' : '#' + R.code), document.baseURI).href;
  /* ── the QR that never changes ── */
  const readOne = t => { t = t || {}; R.list = Object.keys(t).map(id => { const x = t[id] || {}; return {id, name: '', g: GROUPS[x.g] ? x.g : 'jp', b: String(x.b || ''), k: String(x.k || ''), j: String(x.j || '')}; }).sort((p, q) => hash(p.id) - hash(q.id)); say(); };
  const hear = s => { R.code = s; if (ear) ear.close(); ear = db.listen(L + 'ans/' + s, readOne, st => { if (st === 'denied') { R.state = 'login'; say(); } }); };
  const mine = () => { const m = get('one', null); return m && Date.now() - m.seen < 3 * HOUR ? m : null; };
  const start = () => { const s = String(Date.now()); set('one', {s, t: Date.now(), seen: Date.now()}); R.list = []; hear(s); return s; };
  async function openOne() {          /* -> false when the data base has no rules for it yet */
    try { now = await wait(db.get(L + 'now'), 9000); } catch (e) { if (no(e)) return false; throw e; }
    R.one = true; try { await wait(db.get(L + 'ans/0'), 9000); } catch (e) { if (!no(e)) throw e; R.state = 'login'; say(); return true; }
    const m = mine(), busy = now && now.u !== uid && !now.fin && Date.now() - now.t < HOUR / 2; R.state = 'live'; tries = 0;
    if (m) hear(m.s); else if (busy) { R.state = 'busy'; say(); return true; }
    say(); const c = R.cur; R.cur = null; R.show(c || '-'); return true;
  }
  R.login = async pw => { const h = await PF.hash(pw); await db.put(L + 'board/' + uid, h); R.state = 'off'; await R.open(); };      /* throws 401 when the password is wrong. The password itself is not kept */
  R.logout = async () => { await db.put(L + 'board/' + uid, null).catch(() => {}); if (ear) ear.close(); ear = null; set('one', null); R.list = []; R.code = ''; R.state = 'login'; say(); };
  R.join = same => { if (same) { set('one', {s: now.s, t: +now.s, seen: Date.now()}); hear(now.s); } else set('one', null); R.state = 'live'; const c = R.cur; R.cur = null; R.show(c || '-'); say(); };      /* another computer is in the middle of a lesson */
  R.fresh = () => { set('one', null); const c = R.cur; R.cur = null; R.list = []; R.show(c); say(); };
  R.done = () => { const m = get('one', null); if (R.one && m && !m.fin) { m.fin = true; set('one', m); const c = R.cur; R.cur = null; R.show(c); } };
  R.age = () => { const m = get('one', null); return R.one && m ? (Date.now() - m.t) / 6e4 : 0; };
  R.byCode = () => { noPass = true; R.one = false; R.state = 'off'; return R.open(); };
  setInterval(() => { const m = R.one && R.state === 'live' && mine(); if (m) { m.seen = Date.now(); set('one', m); } }, 60000);
  R.open = async () => {              /* the room of this lesson: made once, found again after a reload */
    if (R.state === 'live' || R.state === 'wait') return; R.state = 'wait'; say();
    try {
      const u = await wait(db.signIn(), 9000); uid = u.uid; if (R.one !== false && !noPass && await openOne()) return; R.one = false; let k = get('room', null);
      if (k && Date.now() - k.t < 8 * 36e5 && k.uid === u.uid) { const o = await wait(db.get(`rooms/${k.code}/owner`), 9000).catch(e => { if (e.message === 'late') throw e; return null; }); if (o !== u.uid) k = null; } else k = null;
      if (!k) {
        k = {code: PF.rid(6).toUpperCase(), t: Date.now(), uid: u.uid};
        await wait(db.put('rooms/' + k.code, {owner: u.uid, created: PF.TS, title: 'Азиялық серпіліс', state: {open: {t3: false}, cur: '-'}}), 9000); set('room', k); set('rooms', [...get('rooms', []), k].slice(-12)); R.cur = '-';
      }
      R.code = k.code; R.state = 'live'; tries = 0; if (ear) ear.close(); ear = db.listen('rooms/' + k.code, read, st => { if (st === 'denied') { R.state = 'fail'; say(); } }); say(); const c = R.cur; R.cur = null; R.show(c || '-');
      for (const o of get('rooms', [])) if (Date.now() - o.t > 14 * 864e5) R.drop(o.code).catch(() => {});      /* two weeks later nothing is left */
    } catch (e) { R.state = 'fail'; say(); if (tries++ < 30) setTimeout(() => { if (R.state === 'fail') R.open(); }, Math.min(60000, 6000 * tries)); }
  };
  R.show = c => {                     /* tells the phones what is going on: b k j = write, jp kr sg = work with the text, - = nothing */
    if (c === R.cur) return; R.cur = c; if (R.state !== 'live') return;
    if (R.one) {
      let m = mine(); if (c === '-' && !m) return;      /* a lesson begins with its first task, not when the page is opened */
      if (!m || ((c === 'b' || GROUPS[c]) && (m.fin || (c === 'b' && Date.now() - m.t > 50 * 6e4)))) { start(); m = mine(); }
      const v = {s: m.s, cur: c, t: PF.TS, u: uid, fin: !!m.fin}, send = n => db.put(L + 'now', v).catch(e => { if (no(e)) { R.state = 'login'; say(); } else if (n < 8 && R.cur === c) setTimeout(() => send(n + 1), 1200 * (n + 1)); }); send(0); return;
    }
    const go = n => db.put(`rooms/${R.code}/state`, {open: {t3: 'bkj'.includes(c)}, cur: c, t: PF.TS}).catch(() => { if (n < 5 && R.cur === c) setTimeout(() => go(n + 1), 1500 * (n + 1)); }); go(0);
  };
  R.drop = async code => { await db.del('rooms/' + code); set('rooms', get('rooms', []).filter(x => x.code !== code)); if (code === R.code) { if (ear) ear.close(); ear = null; set('room', null); R.code = ''; R.list = []; R.state = 'off'; say(); } };
  R.leave = () => { if (R.one) { R.show('-'); if (ear) ear.close(); ear = null; set('one', null); R.code = ''; R.list = []; R.cur = '-'; return; } R.show('-'); if (ear) ear.close(); ear = null; set('room', null); R.code = ''; R.list = []; R.state = 'off'; noPass = false; R.one = null; };      /* the next class gets a room of its own; the answers of this one stay for the teacher */
  R.old = () => get('rooms', []).slice().reverse(); R.peek = async code => { const t = await db.get('rooms/' + code), keep = R.list, on = R.onchange; R.onchange = null; read(t); const l = R.list; R.list = keep; R.onchange = on; return l; };
  R.mem = (k, d) => get(`${R.code || 'x'}:${k}`, d); R.keep = (k, v) => set(`${R.code || 'x'}:${k}`, v);
  R.qr = () => { const q = qrcode(0, 'M'); q.addData(R.url()); q.make(); const n = q.getModuleCount(); let d = ''; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) d += `M${x} ${y}h1v1h-1z`; return `<svg class="qr" viewBox="-2 -2 ${n + 4} ${n + 4}" shape-rendering="crispEdges"><rect x="-2" y="-2" width="${n + 4}" height="${n + 4}" fill="#fff" stroke="none"/><path d="${d}" fill="#0b0e14" stroke="none"/></svg>`; };
  return R;
})();
