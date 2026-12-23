/* Телефон бөлмесі. Бір сабаққа бір бөлме, бір QR. Оқушының аты-жөні тек бөлмені ашқан компьютерге (мұғалімге) көрінеді, тақтада аты шықпайды.
   Дерекқордың дайын «rooms» ережесі пайдаланылады: бөлмені тек иесі оқиды, оқушы тек өз жауабын жазады. */
const ROOM = (() => {
  const G = {jp: 'naryn', kr: 'tastobe', sg: 'akbulak'}, back = Object.fromEntries(Object.entries(G).map(([a, b]) => [b, a]));      /* the ready-made rules know three group ids */
  const PRE = 'serpilis:' + (PF.DEMO ? 'demo-' : 'live-');      /* rehearsal rooms never mix with real ones */
  const get = (k, d) => { try { return JSON.parse(localStorage.getItem(PRE + k)) ?? d; } catch (e) { return d; } }, set = (k, v) => { try { localStorage.setItem(PRE + k, JSON.stringify(v)); } catch (e) {} };
  const db = PF.make('host'), R = {state: 'off', code: '', list: [], onchange: null, cur: '-', G, back}; let ear = null, tries = 0;
  const say = () => R.onchange && R.onchange();
  const parse = v => { try { const o = JSON.parse(v); return o && typeof o === 'object' ? o : {}; } catch (e) { return {}; } };
  function read(t) {
    const s = t && t.students || {}, a = t && t.answers || {};
    R.list = Object.keys(s).map(id => { const x = parse(a[id] && a[id].t3 && a[id].t3.sym); return {id, name: String(s[id].name || ''), g: back[s[id].group] || 'jp', b: String(x.b || ''), k: String(x.k || ''), j: String(x.j || '')}; }).sort((p, q) => hash(p.id) - hash(q.id)); say();
  }
  const hash = s => { let h = 7; for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };      /* an order that says nothing about who was first */
  const wait = (p, ms) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error('late')), ms))]);
  R.url = () => new URL((window.PHONE || 'p/') + '#' + R.code, document.baseURI).href;
  R.open = async () => {              /* the room of this lesson: made once, found again after a reload */
    if (R.state === 'live' || R.state === 'wait') return; R.state = 'wait'; say();
    try {
      const u = await wait(db.signIn(), 9000); let k = get('room', null);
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
    if (c === R.cur) return; R.cur = c; if (R.state !== 'live') return; const go = n => db.put(`rooms/${R.code}/state`, {open: {t3: 'bkj'.includes(c)}, cur: c, t: PF.TS}).catch(() => { if (n < 5 && R.cur === c) setTimeout(() => go(n + 1), 1500 * (n + 1)); }); go(0);
  };
  R.drop = async code => { await db.del('rooms/' + code); set('rooms', get('rooms', []).filter(x => x.code !== code)); if (code === R.code) { if (ear) ear.close(); ear = null; set('room', null); R.code = ''; R.list = []; R.state = 'off'; say(); } };
  R.leave = () => { R.show('-'); if (ear) ear.close(); ear = null; set('room', null); R.code = ''; R.list = []; R.state = 'off'; };      /* the next class gets a room of its own; the answers of this one stay for the teacher */
  R.old = () => get('rooms', []).slice().reverse(); R.peek = async code => { const t = await db.get('rooms/' + code), keep = R.list, on = R.onchange; R.onchange = null; read(t); const l = R.list; R.list = keep; R.onchange = on; return l; };
  R.mem = (k, d) => get(`${R.code || 'x'}:${k}`, d); R.keep = (k, v) => set(`${R.code || 'x'}:${k}`, v);
  R.qr = () => { const q = qrcode(0, 'M'); q.addData(R.url()); q.make(); const n = q.getModuleCount(); let d = ''; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) d += `M${x} ${y}h1v1h-1z`; return `<svg class="qr" viewBox="-2 -2 ${n + 4} ${n + 4}" shape-rendering="crispEdges"><rect x="-2" y="-2" width="${n + 4}" height="${n + 4}" fill="#fff" stroke="none"/><path d="${d}" fill="#0b0e14" stroke="none"/></svg>`; };
  return R;
})();
