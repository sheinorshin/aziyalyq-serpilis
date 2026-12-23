/* Сабақтың бөлшектері: тулар, қалалар, рөлдер, топ жауабы, телефон бөлмесі, тақта, ұпай. Мәтіннің бәрі lesson.js файлында. */
const PARTS = (() => {
  const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html !== undefined) e.innerHTML = html; return e; };
  const txt = (tag, cls, t) => { const e = el(tag, cls); e.textContent = t; return e; };
  const btn = (cls, t, f) => { const b = txt('button', cls, t); b.type = 'button'; b.onclick = f; return b; };
  let uid = 0;

  /* ── flags, 3:2, drawn by their official construction ── */
  const FLAG = {
    jp: () => '<path fill="#fff" d="M0 0h72v48H0z"/><circle cx="36" cy="24" r="14.4" fill="#bc002d"/>',
    kr: () => { const k = 'f' + ++uid; return `<path fill="#fff" d="M0 0h72v48H0z"/><g transform="translate(36 24)"><g transform="rotate(-56.31)"><g id="${k}b"><path id="${k}a" d="M-6-26H6M-6-22H6M-6-18H6" stroke="#000" stroke-width="2" stroke-linecap="butt"/><use href="#${k}a" y="44"/></g><path stroke="#fff" stroke-width="1" d="M0 17v10"/><circle r="12" fill="#cd2e3a"/><path fill="#0047a0" d="M0-12A6 6 0 0 0 0 0A6 6 0 0 1 0 12A12 12 0 0 1 0-12Z"/></g><g transform="rotate(-123.69)"><use href="#${k}b"/><path stroke="#fff" stroke-width="1" d="M0-23.5v3M0 17v3.5M0 23.5v3"/></g></g>`; },
    sg: () => { const star = (x, y, r) => { let d = ''; for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * .382 : r; d += (i ? 'L' : 'M') + (x + q * Math.cos(a)).toFixed(2) + ' ' + (y + q * Math.sin(a)).toFixed(2); } return d + 'Z'; }; let s = ''; for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + i * 2 * Math.PI / 5; s += star(20.4 + 4.45 * Math.cos(a), 12 + 4.45 * Math.sin(a), 1.75); } return `<path fill="#fff" d="M0 0h72v48H0z"/><path fill="#ef3340" d="M0 0h72v24H0z"/><circle cx="14.6" cy="12" r="8.75" fill="#fff"/><circle cx="18.4" cy="12" r="8.75" fill="#ef3340"/><path fill="#fff" d="${s}"/>`; }
  };
  const flag = g => `<svg class="flag" viewBox="0 0 72 48" stroke="none">${FLAG[g]()}</svg>`;
  const CUT5 = ['0,0 30,0 24,22 0,28', '30,0 72,0 72,18 46,26 24,22', '0,28 24,22 32,48 0,48', '24,22 46,26 52,48 32,48', '46,26 72,18 72,48 52,48'], CUT4 = ['0,0 38,0 34,24 0,30', '38,0 72,0 72,22 34,24', '0,30 34,24 30,48 0,48', '34,24 72,22 72,48 30,48'];
  const AWAY = [[-9, -7, -14], [10, -9, 11], [-11, 8, 17], [1, 13, -9], [12, 7, -18]];
  function puzzle(g) {                /* the flag in as many pieces as the group has pupils */
    const c = g === 'sg' ? CUT4 : CUT5, k = 'p' + ++uid, a = c.length === 4 ? [AWAY[0], AWAY[1], AWAY[2], AWAY[4]] : AWAY;
    return `<svg class="puz" viewBox="-14 -14 100 76" stroke="none"><defs>${c.map((p, i) => `<clipPath id="${k}${i}"><polygon points="${p}"/></clipPath>`).join('')}</defs>${c.map((p, i) => `<g class="pc" style="--x:${a[i][0]}px;--y:${a[i][1]}px;--r:${a[i][2]}deg;--i:${i}"><g clip-path="url(#${k}${i})">${FLAG[g]()}</g><polygon points="${p}" fill="none" stroke="rgba(20,16,8,.45)" stroke-width=".5"/></g>`).join('')}</svg>`;
  }
  function face(g) {
    const f = FACES[g], e = el('figure', 'face'), i = new Image(); i.alt = GROUPS[g].who; i.referrerPolicy = 'no-referrer'; i.style.cssText = `object-position:${f.pos};transform:scale(${f.zoom});transform-origin:${f.pos}`; i.onerror = () => e.classList.add('none'); i.src = f.src; e.append(i); e.title = 'Сурет: ' + f.by; return e;
  }
  const chip = g => `<span class="chip" data-g="${g}">${flag(g)}<b>${GROUPS[g].name}</b></span>`;

  /* ── start ── */
  function flags(box, acts) {
    const t = el('button', 'timer'); t.dataset.sec = 90; t.dataset.say = 'Топқа бірігу'; box.append(t);
    const w = el('div', 'three flags'); box.append(w);
    for (const g of Object.keys(GROUPS)) {
      const o = GROUPS[g], c = el('div', 'fl', puzzle(g)), m = el('div', 'me'); m.append(face(g), el('p', '', `<b></b><span></span>`)); m.querySelector('b').textContent = o.who; m.querySelector('span').textContent = o.years;
      c.dataset.g = g; c.append(txt('p', 'gn', o.name), txt('p', 'hi', `«${o.hi}»`), m); w.append(c); acts.push({on: () => c.classList.add('in'), off: () => c.classList.remove('in'), snd: g}); c.onclick = () => { if (c.classList.toggle('in')) SOUND.ui(g); };
    }
  }
  function cities(box, acts) {
    const w = el('div', 'three cities'); box.append(w);
    CITIES.forEach((o, n) => {
      const c = el('figure', 'city'), pic = (q, cls) => { const i = new Image(); i.className = cls; i.alt = `${o.name}, ${q[0]}`; i.referrerPolicy = 'no-referrer'; i.style.objectPosition = o.pos[cls === 'now' ? 1 : 0]; i.onerror = () => i.remove(); i.src = q[1]; return i; };
      const f = el('div', 'fr'); f.append(pic(o.then, 'then'), pic(o.now, 'now'), el('i')); const y = el('b', 'yr', `<span></span><span></span>`); y.children[0].textContent = o.then[0]; y.children[1].textContent = o.now[0]; f.append(y);
      c.append(f, txt('figcaption', '', o.name), txt('small', '', `${o.then[2]} · ${o.now[2]}`)); w.append(c); const a = {on: () => c.classList.add('in'), off: () => c.classList.remove('in'), snd: 'city'}; acts.push(a); c.onclick = () => { if (c.classList.toggle('in')) SOUND.ui('city'); };
    });
  }
  const ahead = () => { [...Object.values(FACES).map(f => f.src), ...CITIES.flatMap(c => [c.then[1], c.now[1]])].forEach((s, k) => setTimeout(() => { const i = new Image(); i.referrerPolicy = 'no-referrer'; i.src = s; }, 700 * k)); };      /* one by one, long before they are needed */

  /* ── research and answers ── */
  function roles(box, c) {
    const S = STUDY[c], h = el('div', 'rh'); h.append(txt('h2', '', `${S.name}: топтардың зерттеуі`)); const t = el('button', 'timer big'); t.dataset.sec = 240; t.dataset.say = 'Зерттеу'; h.append(t); box.append(h);
    const w = el('div', 'three roles');
    for (const g of Object.keys(GROUPS)) { const r = ['s', 'e', 'b'].find(k => S[k].who === g), d = S[r], q = el('div', 'role', chip(g)); q.dataset.g = g; q.append(txt('h3', '', ROLES[r].name), txt('p', 'q', d.ask)); const o = el('div', 'out', '<b>Нәтиже</b>'); o.append(txt('span', '', ROLES[r].out)); q.append(o); const l = el('ul', 'des'); d.d.forEach(x => l.append(txt('li', '', x))); q.append(l); w.append(q); }
    box.append(w, txt('p', 's read', S.read + ' Әр оқушы бір абзацқа жауап береді, дәлелдің астын сызады.'));
  }
  const pts = {};
  function say(box, c, r) {
    const S = STUDY[c], d = S[r]; box.append(el('div', 'whor', chip(d.who)), txt('h2', '', ROLES[r].name), txt('p', 'ask', d.ask)); const t = el('button', 'timer'); t.dataset.sec = 60; t.dataset.say = 'Топ сөйлейді'; box.append(t);
    const k = c + r, v = pts[k] = pts[k] || [0, 0], l = el('div', 'pts'); d.d.forEach((x, i) => { const b = btn('pt', x, () => { v[i] = v[i] ? 0 : 1; b.setAttribute('aria-pressed', !!v[i]); }); b.prepend(el('i')); b.setAttribute('aria-pressed', !!v[i]); b.title = '1 балл'; l.append(b); }); l.append(txt('p', 's', 'Дескриптор: әрқайсысы 1 балл')); box.append(l);
  }
  function score(box) {
    box.append(txt('h2', '', 'Балыңды қос')); const T = el('div', 'score'), row = (cls, cells) => { const r = el('div', 'rw ' + cls); cells.forEach(x => r.append(x instanceof Node ? x : txt('span', '', x))); T.append(r); return r; };
    row('hd', ['', 'Жапония', 'Корея', 'Сингапур', 'Ортақ кілт', 'Жауап', 'Барлығы']);
    for (const g of Object.keys(GROUPS)) { const v = ['jp', 'kr', 'sg'].map(c => { const r = ['s', 'e', 'b'].find(k => STUDY[c][k].who === g), p = pts[c + r]; return p ? p[0] + p[1] : 0; }), sum = v[0] + v[1] + v[2], r = row('', [el('span', '', chip(g)), ...v.map(x => txt('b', '', sum ? String(x) : '2')), txt('i', '', '2'), txt('i', '', '2'), txt('b', 'al', sum ? `${sum} + 4` : '10')]); r.dataset.g = g; }
    box.append(T, txt('p', 's', 'Алғашқы үш тапсырмада топтың балы, соңғы екеуінде өз балың. Дескрипторға қарап, парағыңа қой.')); const L = el('div', 'lvl'); [['9–10', 'Өте жақсы'], ['7–8', 'Жақсы'], ['5–6', 'Талпын']].forEach(x => { const d = el('div'); d.append(txt('b', '', x[0]), txt('span', '', x[1])); L.append(d); }); box.append(L);
  }

  /* the teacher's password, once for a computer: opens the room with the QR that never changes */
  function gate(box, code) {
    const f = el('form', 'pass'), i = el('input'), m = txt('p', 's', ''), b = btn('mini gold', 'Ашу', () => {}); b.type = 'submit'; i.type = 'password'; i.autocomplete = 'current-password'; i.required = true; i.placeholder = 'Құпия сөз'; i.setAttribute('aria-label', 'Мұғалімнің құпия сөзі');
    f.append(txt('p', '', 'Телефон бөлмесін ашу үшін мұғалімнің құпия сөзін енгізіңіз. Бұл компьютерде бір рет сұралады.'), i, b, m); if (code) f.append(btn('link', 'Құпия сөзсіз, бір реттік кодпен ашу', () => ROOM.byCode()));
    f.onsubmit = async e => { e.preventDefault(); if (!i.value) return; b.disabled = true; m.textContent = 'Тексерілуде…'; try { await ROOM.login(i.value); i.value = ''; } catch (x) { b.disabled = false; m.textContent = x && (x.status === 401 || x.status === 403) ? 'Құпия сөз қате.' : 'Байланыс жоқ. Интернетті тексеріп, қайта көріңіз.'; } }; f.onkeydown = e => e.stopPropagation(); box.append(f);
  }

  /* ── writing by phone ── */
  function room(box, k) {
    const T = TASKS[k], w = el('div', 'join'), a = el('div'), q = el('div', 'qrb'); a.append(txt('p', 'kick', T.name), txt('p', 'ask', T.ask), txt('p', '', T.how)); const t = el('button', 'timer'); t.dataset.sec = T.sec; t.dataset.say = 'Жазу уақыты'; a.append(t);
    if (T.d) { const l = el('ul', 'des'); T.d.forEach(x => l.append(txt('li', '', x))); a.append(l); } w.append(a, q); box.append(w); let shown = '';
    const draw = () => {
      if (!q.isConnected && shown) return; const s = ROOM.state === 'live' && !ROOM.code ? 'wait' : ROOM.state;
      if (s === 'live') { if (shown !== ROOM.code) { shown = ROOM.code; q.innerHTML = ROOM.qr(); q.append(txt('p', 'ur', ROOM.url().replace(/^https?:\/\//, '').replace(/#.*/, '')), ...(ROOM.one ? [] : [el('p', 'cd', `код <b>${ROOM.code}</b>`)]), el('div', 'dots'), txt('p', 'n', '')); } const l = ROOM.list, d = q.querySelector('.dots'); d.innerHTML = ''; l.slice().sort((x, y) => x.g < y.g ? -1 : x.g > y.g ? 1 : 0).forEach(p => { const i = el('i', p[k] ? 'ok' : ''); i.dataset.g = p.g; d.append(i); }); q.querySelector('.n').textContent = l.length ? `${l.filter(p => p[k]).length} / ${l.length} жазды` : 'Камерамен QR-кодты ашыңдар';
        if (ROOM.one && k === 'b' && ROOM.list.length && ROOM.age() > 10 && !q.querySelector('.link')) q.append(btn('link', 'Басқа сынып па? Жаңа сабақ бастау', () => { shown = ''; ROOM.fresh(); draw(); }));
      } else if (s === 'login' || s === 'busy') { if (shown !== s) { shown = s; q.innerHTML = ''; if (s === 'login') gate(q, true); else q.append(txt('p', 'off', 'Қазір басқа компьютерде сабақ жүріп жатыр.'), btn('mini gold', 'Осы компьютерде жалғастыру', () => ROOM.join(true)), btn('mini', 'Жаңа сабақ бастау', () => ROOM.join(false))); } }
      else { const f = s === 'fail' ? 'f' : 'w'; if (shown !== f) { shown = f; q.innerHTML = ''; q.append(s === 'fail' ? txt('p', 'off', 'Интернет жоқ. Жауапты стикерге жазып, тақтаға іліңдер.') : txt('p', 'off', 'Бөлме ашылуда…')); } }
    }; draw(); ROOM.onchange = draw; ROOM.show(k); ROOM.open();
  }

  /* ── answers on the board: no names, closed until the teacher opens them, any card can be taken off ── */
  let top = -1, turn = null;
  function board(box, k) {
    const per = k === 'j' ? 8 : 15, more = {}; let pg = 0; turn = () => { const n = Math.ceil(live().length / per); if (!area.isConnected || (k === 'k' && st.sorted) || pg >= n - 1) return false; pg++; draw(); return true; };      /* a big class: the answers come in pages, so the letters stay big; Next turns the page first */
    const T = TASKS[k], st = ROOM.mem('board-' + k, {open: {}, hid: {}, col: {}, sorted: false}), keep = () => ROOM.keep('board-' + k, st); ROOM.show('-'); if (k === 'j') ROOM.done();
    const h = el('div', 'rh'); h.append(txt('h2', '', k === 'b' ? 'Біздің болжамдарымыз' : k === 'k' ? 'Үш елге ортақ не бар?' : 'Болжам және жауап')); const bar = el('div', 'bar'); h.append(bar); box.append(h);
    const note = txt('p', 's', k === 'b' ? 'Дұрыс-бұрысын қазір айтпаймыз. Сабақ соңында осы болжамдарға қайта ораламыз.' : k === 'k' ? 'Ұқсас жауаптарды топтастырып, ең мықты дәлелді таңдаймыз.' : 'Сабақ басындағы болжам мен соңындағы жауап қатар тұр. Ойың қалай өзгерді?'), area = el('div', 'cards k-' + k), foot = el('p', 's foot'); box.append(note, area, foot);
    const has = p => k === 'j' ? p.j || p.b : p[k], all = () => ROOM.list.filter(p => has(p)), live = () => all().filter(p => !st.hid[p.id]);
    const guess = s => { s = ' ' + s.toLowerCase(); let b = -1, m = 0; FACTORS.forEach((f, i) => { const n = f.key.split('|').filter(w => s.includes(w)).length * (i === 2 ? .9 : 1); if (n > m) { m = n; b = i; } }); return b; };
    const colOf = p => p.id in st.col ? st.col[p.id] : guess(p.k);
    function card(p) {
      const c = el('button', 'cd1'); c.type = 'button'; c.dataset.g = p.g; c.dataset.id = p.id; const o = !!st.open[p.id]; c.classList.toggle('shut', !o); c.setAttribute('aria-label', o ? 'Жауапты үлкейту' : 'Жауапты ашу');
      if (!o) c.append(el('span', 'bk', flag(p.g))); else if (k === 'j') { const a = el('span', 'was'), b = el('span', 'is'); a.append(txt('small', '', 'Болжам'), txt('span', '', p.b || 'жазылмаған')); b.append(txt('small', '', 'Жауап'), txt('span', '', p.j || 'жазылмаған')); c.append(a, b); } else c.append(txt('span', 'tx', p[k]));
      c.onclick = () => { if (c.dataset.moved) { delete c.dataset.moved; return; } if (!st.open[p.id]) { st.open[p.id] = 1; keep(); draw(); } else zoom(p); }; return c;
    }
    function zoom(p) {
      const z = el('div', 'zoom'), s = el('div', 'zs'); s.dataset.g = p.g; s.innerHTML = chip(p.g); if (k === 'j') { s.append(txt('small', '', 'Сабақ басындағы болжам'), txt('p', 'dim', p.b || 'жазылмаған'), txt('small', '', 'Сабақ соңындағы жауап')); } s.append(txt('p', '', p[k] || 'жазылмаған')); const r = el('div', 'bar'); const shut = () => z.remove();
      if (k === 'k' && st.sorted) FACTORS.concat({name: 'Басқа'}).forEach((f, i) => { const n = i === FACTORS.length ? -1 : i, b = btn('mini', f.name, () => { st.col[p.id] = n; keep(); shut(); draw(); }); b.setAttribute('aria-pressed', colOf(p) === n); r.append(b); });
      r.append(btn('mini', 'Тақтадан алу', () => { st.hid[p.id] = 1; keep(); shut(); draw(); }), btn('mini gold', 'Жабу', shut)); s.append(r); z.append(s); z.onclick = e => { if (e.target === z) shut(); }; document.querySelector('#stage').append(z); r.lastChild.focus();
    }
    function draw() {
      if (!area.isConnected && area.dataset.on) return; area.dataset.on = 1; const l = live(); area.innerHTML = ''; area.classList.toggle('cols', k === 'k' && st.sorted); bar.innerHTML = '';
      const many = !(k === 'k' && st.sorted) && l.length > per, pages = Math.ceil(l.length / per); pg = Math.min(pg, Math.max(0, pages - 1));
      if (l.length) { const o = l.every(p => st.open[p.id]); bar.append(btn('mini', o ? 'Бәрін жабу' : 'Бәрін ашу', () => { l.forEach(p => { if (o) delete st.open[p.id]; else st.open[p.id] = 1; }); keep(); draw(); })); if (k === 'k') bar.append(btn('mini gold', st.sorted ? 'Топтамай көрсету' : 'Ұқсасын топтау', () => { st.sorted = !st.sorted; if (st.sorted) l.forEach(p => { st.open[p.id] = 1; }); keep(); draw(); })); }
      if (many) { const f = d => { const b = btn('mini', d < 0 ? '‹' : '›', () => { pg = (pg + d + pages) % pages; draw(); }); b.setAttribute('aria-label', d < 0 ? 'Алдыңғы жауаптар' : 'Келесі жауаптар'); return b; }; bar.append(f(-1), txt('span', 'pg', `${pg + 1} / ${pages}`), f(1)); }
      const n = Object.keys(st.hid).filter(i => ROOM.list.some(p => p.id === i)).length; foot.innerHTML = ''; if (n) foot.append(btn('link', `Тақтадан алынғаны: ${n}. Қайтару`, () => { st.hid = {}; keep(); draw(); }));
      if (!l.length) { area.append(txt('p', 'off', ROOM.state === 'fail' ? 'Интернет жоқ. Стикерлерді тақтаға іліп, бірге топтастырыңдар.' : 'Жауап әзірге жоқ.')); return; }
      if (k === 'k' && st.sorted) {
        const m = {}; l.forEach(p => { const c = colOf(p); (m[c] = m[c] || []).push(p); }); const best = Object.keys(m).filter(c => c >= 0).sort((a, b) => m[b].length - m[a].length)[0]; top = best === undefined ? -1 : +best;
        FACTORS.concat({name: 'Басқа'}).forEach((f, i) => { const n = i === FACTORS.length ? -1 : i; if (n < 0 && !m[n]) return; const c = el('div', 'col'); c.dataset.c = n; if (n === top) c.classList.add('top'); c.append(el('p', 'ch', `<span></span><b>${(m[n] || []).length}</b>`)); c.querySelector('.ch span').textContent = f.name; const g = m[n] || [], at = (more[n] || 0) % Math.max(1, g.length); g.slice(at, at + 5).forEach(p => c.append(drag(card(p), p))); if (g.length > 5) c.append(btn('mini', `Тағы ${g.length - Math.min(5, g.length - at)}`, () => { more[n] = at + 5 >= g.length ? 0 : at + 5; draw(); })); area.append(c); });
      } else (many ? l.slice(pg * per, pg * per + per) : l).forEach(p => area.append(card(p)));
      area.style.setProperty('--n', l.length); area.dispatchEvent(new Event('grown', {bubbles: true}));
    }
    function drag(c, p) {
      c.onpointerdown = e => { if (e.button) return; const x = e.clientX, y = e.clientY; let on = false; const mv = q => { const dx = q.clientX - x, dy = q.clientY - y; if (!on && Math.hypot(dx, dy) > 9) { on = true; c.classList.add('drag'); } if (on) { c.style.transform = `translate(${dx}px,${dy}px)`; const t = under(q); area.querySelectorAll('.col').forEach(o => o.classList.toggle('to', o === t)); } }, under = q => { c.style.pointerEvents = 'none'; const t = document.elementFromPoint(q.clientX, q.clientY); c.style.pointerEvents = ''; return t && t.closest('.col'); }, up = q => { removeEventListener('pointermove', mv); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); c.classList.remove('drag'); c.style.transform = ''; if (on) { c.dataset.moved = 1; setTimeout(() => delete c.dataset.moved, 60); const t = q.type === 'pointerup' && under(q); if (t) { st.col[p.id] = +t.dataset.c; keep(); } draw(); } }; addEventListener('pointermove', mv); addEventListener('pointerup', up); addEventListener('pointercancel', up); }; return c;
    }
    draw(); ROOM.onchange = draw; if (ROOM.state === 'off') ROOM.open();
  }
  const phase = s => ROOM.show(s.room || (s.roles ? s.roles : s.say ? s.say[0] : '-'));

  /* ── for the teacher, after the lesson: names and answers, a file, delete ── */
  async function teacher(box) {
    box.innerHTML = ''; box.append(txt('h2', '', 'Оқушылардың жауаптары')); const top = el('div', 'one'); box.append(top); const keepOn = ROOM.onchange;
    const head = () => {
      if (!top.isConnected) return; const s = ROOM.state; top.innerHTML = ''; if (s === 'wait' || s === 'off') return top.append(txt('p', 's', 'Ашылуда…')); if (!ROOM.one) return;
      top.append(txt('p', 's', 'Аты-жөні мен жауаптар бөлек бетте, құпия сөзбен ашылады. Ол бетті кез келген телефонда не компьютерде көруге, жауаптарды сол жерде өшіруге болады.')); const b = el('div', 'bar'), a = el('a', 'mini gold', 'Нәтижелер беті'); a.href = 'panel/'; a.target = '_blank'; a.rel = 'noopener'; const c = el('a', 'mini', 'QR-кодты басып шығару'); c.href = 'p/qr.html'; c.target = '_blank'; c.rel = 'noopener'; b.append(a, c); if (s === 'live' || s === 'busy') b.append(btn('mini', 'Бұл компьютерден шығу', () => ROOM.logout())); top.append(b);
      top.append(txt('h3', '', 'Осы компьютер')); if (s === 'login') gate(top); else top.append(txt('p', 's', 'Дайын: телефон бөлмесі құпия сөзсіз ашылады.'));
    }; head(); ROOM.onchange = () => { head(); keepOn && keepOn(); }; await ROOM.open(); head(); list(box);
  }
  function list(box) {
    const old = ROOM.old(); if (!old.length) { if (!ROOM.one) box.append(txt('p', '', 'Әзірге жауап жоқ.')); return; } box.append(txt('p', 's', (ROOM.one ? 'Бір реттік кодпен өткен сабақтар. ' : '') + 'Мұнда аты-жөні көрінеді, сондықтан сыныпта тақтаға шығармаңыз. Жауаптар тек осы компьютерде ашылады және екі аптадан соң өздігінен өшеді.'));
    const pick = el('div', 'bar'), out = el('div', 'tt'); box.append(pick, out); let cur = null;
    const show = async o => {
      cur = o; [...pick.children].forEach(b => b.setAttribute('aria-pressed', b.dataset.c === o.code)); out.innerHTML = ''; out.append(txt('p', 's', 'Ашылуда…')); let l; try { l = await ROOM.peek(o.code); } catch (e) { out.innerHTML = ''; out.append(txt('p', '', 'Ашылмады. Интернетті тексеріңіз.')); return; } if (cur !== o) return; out.innerHTML = '';
      if (!l.length) out.append(txt('p', '', 'Бұл сабақта ешкім кірмеген.')); const t = el('div', 'ta'); l.sort((a, b) => a.g + a.name < b.g + b.name ? -1 : 1).forEach(p => { const r = el('div', 'tr'); r.dataset.g = p.g; r.append(txt('b', '', p.name), txt('span', 'gr', GROUPS[p.g].name)); ['b', 'k', 'j'].forEach(k => { const c = el('p'); c.append(txt('small', '', TASKS[k].name), document.createTextNode(p[k] || 'жазылмаған')); r.append(c); }); t.append(r); }); out.append(t);
      const b = el('div', 'bar'); if (l.length) b.append(btn('mini gold', 'Excel файлына сақтау', () => { const q = s => '"' + String(s).replace(/^([=+\-@])/, "'$1").replace(/"/g, '""') + '"', c = '\ufeff' + [['Аты-жөні', 'Тобы', 'Болжам', 'Ортақ кілт', 'Жауап'], ...l.map(p => [p.name, GROUPS[p.g].name, p.b, p.k, p.j])].map(r => r.map(q).join(';')).join('\r\n'), a = el('a'); a.href = URL.createObjectURL(new Blob([c], {type: 'text/csv'})); a.download = 'jauaptar.csv'; a.click(); }));
      let sure = 0; const d = btn('mini', 'Осы сабақтың жауаптарын өшіру', async () => { if (!sure) { sure = 1; d.textContent = 'Расымен өшірілсін бе? Тағы бір рет басыңыз'; setTimeout(() => { sure = 0; d.textContent = 'Осы сабақтың жауаптарын өшіру'; }, 8000); return; } try { await ROOM.drop(o.code); teacher(box); } catch (e) { d.textContent = 'Өшірілмеді, интернетті тексеріңіз'; } }); b.append(d); out.append(b);
    };
    old.forEach(o => { const b = btn('mini', when(o.t), () => show(o)); b.dataset.c = o.code; pick.append(b); }); show(old[0]);
  }
  return {el, txt, btn, flag, chip, flags, cities, roles, say, score, room, board, phase, teacher, ahead, turn: () => !!turn && turn(), top: () => top, clear: () => { for (const k in pts) delete pts[k]; top = -1; }};
})();
function when(t) { const d = new Date(t), z = n => String(n).padStart(2, '0'); return `${d.getDate()} ${['қаңтар', 'ақпан', 'наурыз', 'сәуір', 'мамыр', 'маусым', 'шілде', 'тамыз', 'қыркүйек', 'қазан', 'қараша', 'желтоқсан'][d.getMonth()]}, ${z(d.getHours())}:${z(d.getMinutes())}`; }      /* not every PC knows the Kazakh month names */
