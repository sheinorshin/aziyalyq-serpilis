/* Оқушының телефон беті: топ пен аты, содан соң мұғалім ашқан тапсырма. Жазғаны телефонда сақталып тұрады, байланыс үзілсе де жоғалмайды.
   Мекенжайы әрқашан біреу (QR өзгермейді), қай сабақ жүріп жатқанын дерекқор айтады. Мекенжайда #код болса, сол бір сабақтың бөлмесі ашылады. */
{
const app = document.getElementById('app'), db = PF.make('student'), G = {jp: 'naryn', kr: 'tastobe', sg: 'akbulak'};
const get = (k, d) => { try { return JSON.parse(localStorage.getItem('serpilis:p:' + k)) ?? d; } catch (e) { return d; } }, set = (k, v) => { try { localStorage.setItem('serpilis:p:' + k, JSON.stringify(v)); } catch (e) {} };
const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x !== undefined) e.textContent = x; return e; };
let code = (location.hash.slice(1) || get('code', '')).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6), me = null, cur = null, uid = '', ans = {}, sent = {}, edit = false, ear = null, seen = '', one = false, pid = '', now = null;
const L = 'lessons/serpilis/', no = e => e && (e.status === 401 || e.status === 403);
const draft = k => get(`${own()}:d:${k}`, ''), page = (...n) => { app.innerHTML = ''; app.append(...n); };
const head = () => { const t = el('div', 'top', GROUPS[me.g].name); t.dataset.g = me.g; t.append(el('span', '', me.name)); if (one && pick() < 9) { const b = el('button', 'not', 'Мен емеспін'); b.onclick = () => { set(code + ':n', pick() + 1); who(); seen = ''; join(true); }; t.append(b); } return t; };
const pick = () => get(code + ':n', 0), own = () => code + (pick() ? '.' + pick() : ''), who = () => { pid = `${uid}-${pick()}`; ans = get(own() + ':ans', {}); me = get(own() + ':me', null); edit = false; };      /* several pupils can use one phone, each with a line of their own */
const mid = (...n) => { const m = el('div', 'mid'); m.append(...n); return m; };
const tick = () => { const o = el('div', 'ok'); o.innerHTML = '<svg viewBox="0 0 24 24"><path d="M5 13l5 5L20 7"/></svg>'; return o; };

function askCode(err) {
  const i = el('input'); i.maxLength = 6; i.autocapitalize = 'characters'; i.autocomplete = 'off'; i.spellcheck = false; const l = el('label', '', 'Тақтадағы код'); l.append(i); const b = el('button', 'go', 'Кіру'); b.onclick = () => { code = i.value.toUpperCase().replace(/[^A-Z0-9]/g, ''); if (code.length === 6) { history.replaceState(null, '', '#' + code); boot(); } else i.focus(); }; i.onkeydown = e => { if (e.key === 'Enter') b.click(); };
  page(el('h1', '', 'Сабаққа кіру'), el('p', 'dim', err || 'Тақтадағы QR-кодты камерамен ашсаң, код өзі қойылады.'), l, b);
}
function join(other) {
  const old = other ? {} : get('me', {}), i = el('input'); i.maxLength = 40; i.autocomplete = 'name'; i.value = old.name || ''; const l = el('label', '', 'Аты-жөнің'); l.append(i); const f = el('fieldset'), gs = el('div', 'gs'); f.append(el('legend', '', 'Тобың'), gs); let g = '';
  const b = el('button', 'go', 'Кіру'), e = el('p', 'err'), can = () => { b.disabled = i.value.trim().length < 3 || !g; }; Object.keys(GROUPS).forEach(k => { const x = el('button'); x.type = 'button'; x.dataset.g = k; x.append(el('i'), el('span', '', GROUPS[k].name)); x.setAttribute('aria-pressed', false); x.onclick = () => { g = k; [...gs.children].forEach(o => o.setAttribute('aria-pressed', o === x)); can(); }; gs.append(x); }); i.oninput = can; can();
  b.onclick = async () => { b.disabled = true; b.textContent = 'Кіріп жатыр…'; e.textContent = ''; const m = {name: i.value.trim().replace(/\s+/g, ' ').slice(0, 40), g}; try { if (one) { await db.put(`${L}names/${code}/${pid}`, {n: m.name, g}); await db.put(`${L}ans/${code}/${pid}/g`, g); } else await db.put(`rooms/${code}/students/${uid}`, {name: m.name, group: G[g], t: PF.TS}); me = m; set(own() + ':me', m); set('me', m); seen = ''; listen(); draw(); } catch (x) { e.textContent = 'Кіре алмадың. Интернетті тексеріп, тағы бір рет бас.'; b.textContent = 'Кіру'; b.disabled = false; } };
  page(el('h1', '', 'Кім болып кіресің?'), el('p', 'dim', 'Аты-жөніңді тек мұғалім көреді. Тақтада жауабың атыңсыз, тобыңның түсімен шығады.'), l, f, b, e);
}
function task(k) {
  const T = TASKS[k], wrap = []; wrap.push(head(), el('p', 'kick', T.name), el('p', 'ask', T.ask), el('p', 'dim', T.how));
  if (k === 'j' && ans.b) { const m = el('div', 'mine'); m.append(el('small', '', 'Сабақ басындағы болжамың'), document.createTextNode(ans.b)); wrap.push(m); }
  if (T.d) { const u = el('ul', 'des'); T.d.forEach(x => u.append(el('li', '', x))); wrap.push(u); }
  const l = el('label', '', 'Жауабың'), a = el('textarea'); a.maxLength = T.max; a.value = draft(k) || ans[k] || ''; l.append(a); const c = el('div', 'cnt'), n = el('span'), b = el('button', 'go', ans[k] ? 'Қайта жіберу' : 'Жіберу'), e = el('span'); c.append(e, n);
  const can = () => { n.textContent = `${a.value.length} / ${T.max}`; b.disabled = a.value.trim().length < 3; }; a.oninput = () => { set(`${own()}:d:${k}`, a.value); can(); }; can();
  b.onclick = async () => { const v = a.value.trim(); b.disabled = true; b.textContent = 'Жіберіліп жатыр…'; e.textContent = ''; const next = {...ans, [k]: v}; for (let t = 0; t < 3; t++) try { if (one) await db.put(`${L}ans/${code}/${pid}/${k}`, v); else await db.put(`rooms/${code}/answers/${uid}/t3`, {text: '', sym: JSON.stringify(next), t: PF.TS}); ans = next; set(own() + ':ans', ans); edit = false; seen = ''; draw(); return; } catch (x) { if (x.status === 401 || x.status === 403) break; await new Promise(r => setTimeout(r, 900 * (t + 1))); } e.className = 'err'; e.textContent = cur === k ? 'Жіберілмеді. Интернетті тексеріп, қайта бас.' : 'Уақыт бітті, мұғалім тапсырманы жапты.'; b.textContent = 'Жіберу'; b.disabled = false; };
  wrap.push(l, c, b); page(...wrap);
}
function draw() {
  const k = cur && cur.length === 1 && 'bkj'.includes(cur) ? cur : '', key = `${cur}|${k && ans[k] ? 1 : 0}|${edit}`; if (key === seen) return; seen = key;
  if (k && (!ans[k] || edit)) return task(k);
  if (k) { const m = el('div', 'mine'); m.append(el('small', '', TASKS[k].name), document.createTextNode(ans[k])); const b = el('button', 'lk', 'Жауабымды өзгерту'); b.onclick = () => { edit = true; draw(); }; return page(head(), mid(tick(), el('h1', '', 'Жауабың жіберілді'), el('p', 'dim', 'Енді тақтаға қара.'), m, b)); }
  if (STUDY[cur]) { const r = ['s', 'e', 'b'].find(x => STUDY[cur][x].who === me.g), d = STUDY[cur][r], u = el('ul', 'des'); d.d.forEach(x => u.append(el('li', '', x))); return page(head(), mid(el('p', 'kick', `${STUDY[cur].name}. ${ROLES[r].you}`), el('p', 'ask', d.ask), u, el('p', 'dim', 'Телефонды қойып, мәтінмен жұмыс істе. Жазатын кез келгенде тапсырма осы бетте өзі ашылады.'))); }
  page(head(), mid(el('h1', '', ans.j ? 'Рахмет, бәрі жіберілді!' : 'Тақтаға қара'), el('p', 'dim', ans.j ? 'Бұл бетті жаба берсең болады.' : 'Жазатын кез келгенде тапсырма осы бетте өзі ашылады. Бетті жаппа.')));
}
/* ── one address for every lesson ── */
const alive = v => v && v.s && !v.fin && Date.now() - v.t < 3 * 36e5;
function rest() { page(mid(el('h1', '', 'Сабақ әлі басталған жоқ'), el('p', 'dim', 'Мұғалім сабақты бастағанда, осы бет өзі ашылады. Бетті жаппа.'))); }
async function enter(v) {
  code = v.s; cur = v.cur || '-'; seen = ''; who(); if (me) { const x = await db.get(`${L}names/${code}/${pid}`).catch(() => 1); if (code !== v.s) return; if (!x) me = null; } if (me) draw(); else join();
}
function hear() {
  if (ear) ear.close(); ear = db.listen(L + 'now', v => {
    now = v; if (!v) return rest(); if (v.s === code) { const c = v.fin && v.cur === '-' ? '-' : v.cur || '-'; if (c !== cur) { cur = c; edit = false; if (me) draw(); } return; }
    if (!alive(v)) { if (!me) rest(); return; }
    if (!me && app.querySelector('input')) { code = v.s; cur = v.cur || '-'; who(); return; }
    if (code && me) { const b = el('button', 'go', 'Мен осы сабақтамын'); b.onclick = () => enter(now); me = null; code = ''; seen = ''; return page(mid(el('h1', '', 'Жаңа сабақ басталды'), el('p', 'dim', 'Алдыңғы сабақтағы жауаптарың сақталды.'), b)); }
    if (!app.querySelector('.go')) enter(v);
  });
}
function listen() { if (one) return hear(); if (ear) ear.close(); ear = db.listen(`rooms/${code}/state`, s => { if (!s) { if (cur !== null) { cur = '-'; draw(); } return; } const c = s.cur || '-'; if (c !== cur) { cur = c; edit = false; draw(); } }); }
async function boot() {
  page(mid(el('p', 'dim', 'Ашылуда…')));
  try {
    const u = await db.signIn(); uid = u.uid;
    if (!location.hash.slice(1)) { let v; try { v = await db.get(L + 'now'); one = true; } catch (e) { if (!no(e)) throw e; one = false; } if (one) { code = ''; now = v; if (alive(v)) await enter(v); else rest(); return hear(); } }
    one = false; if (code.length !== 6) return askCode(); const s = await db.get(`rooms/${code}/state`); if (!s) return askCode('Мұндай код табылмады. Тақтадағы кодты қайта қара.'); set('code', code); cur = s.cur || '-'; ans = get(own() + ':ans', {}); me = get(own() + ':me', null); if (me) { const x = await db.get(`rooms/${code}/students/${uid}`).catch(() => 1); if (!x) me = null; } if (!me) return join(); listen(); draw(); }
  catch (e) { const b = el('button', 'go', 'Қайта көру'); b.onclick = boot; page(mid(el('h1', '', 'Байланыс жоқ'), el('p', 'dim', 'Интернетті тексеріп, қайта көр. Болмаса, жауабыңды стикерге жаз.'), b)); }
}
addEventListener('hashchange', () => { const c = location.hash.slice(1).toUpperCase(); if (c && c !== code) { code = c; me = null; seen = ''; cur = null; if (ear) ear.close(); boot(); } });
document.addEventListener('visibilitychange', () => { if (!document.hidden && (me || one)) listen(); });
boot();
}
