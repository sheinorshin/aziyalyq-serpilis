/* Мұғалімнің нәтижелер беті: құпия сөзбен кез келген құрылғыда ашылады. Сабақтар күні мен уақыты бойынша бөлек. Бір оқушының, бір сабақтың немесе бәрінің жауабын өшіруге болады. */
{
const app = document.getElementById('app'), db = PF.make('panel'), L = 'lessons/serpilis/', K = ['b', 'k', 'j'], no = e => e && (e.status === 401 || e.status === 403);
const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x !== undefined) e.textContent = x; return e; };
const btn = (c, x, f) => { const b = el('button', c, x); b.type = 'button'; b.onclick = f; return b; };
const MON = ['қаңтар', 'ақпан', 'наурыз', 'сәуір', 'мамыр', 'маусым', 'шілде', 'тамыз', 'қыркүйек', 'қазан', 'қараша', 'желтоқсан'], two = n => String(n).padStart(2, '0');
const day = t => { const d = new Date(+t); return `${d.getDate()} ${MON[d.getMonth()]}${d.getFullYear() === new Date().getFullYear() ? '' : ' ' + d.getFullYear()}`; }, hour = t => { const d = new Date(+t); return `${two(d.getHours())}:${two(d.getMinutes())}`; };
let names = {}, ans = {}, now = null, pick = '', ears = [], uid = '';

function gate(msg) {
  app.innerHTML = ''; const f = el('form', 'gate'), i = el('input'), b = el('button', 'go', 'Кіру'), m = el('p', 'err', msg || ''); i.type = 'password'; i.autocomplete = 'current-password'; i.placeholder = 'Құпия сөз'; i.required = true; i.setAttribute('aria-label', 'Құпия сөз');
  const u = el('input'); u.type = 'text'; u.name = 'username'; u.autocomplete = 'username'; u.value = 'tagdyr-natizhe'; u.hidden = true;
  f.append(el('h1', '', 'Оқушылардың жауаптары'), el('p', 'dim', 'Құпия сөзбен кез келген құрылғыда ашылады.'), u, i, b, m);
  f.onsubmit = async e => { e.preventDefault(); if (!i.value) return; b.disabled = true; m.textContent = ''; b.textContent = 'Тексерілуде…'; try { const h = await PF.hash(i.value); await db.put(L + 'panel/' + uid, h); i.value = ''; open(); } catch (x) { b.disabled = false; b.textContent = 'Кіру'; m.textContent = no(x) ? 'Құпия сөз қате.' : 'Байланыс жоқ. Интернетті тексеріп, қайта көріңіз.'; } };
  app.append(f); i.focus();
}
function open() {
  ears.forEach(e => e.close()); let left = 2; const got = f => v => { f(v || {}); if (left) left--; if (!left) draw(); }, out = s => { if (s === 'denied') { ears.forEach(e => e.close()); ears = []; gate(); } };
  app.innerHTML = ''; app.append(el('p', 'dim', 'Ашылуда…')); let a = 0, b = 0; ears = [db.listen(L + 'names', v => { names = v || {}; if (!a) { a = 1; left--; } if (!left) draw(); }, out), db.listen(L + 'ans', v => { ans = v || {}; if (!b) { b = 1; left--; } if (!left) draw(); }, out), db.listen(L + 'now', v => { now = v; if (!left) draw(); })];
}
const rows = s => [...new Set([...Object.keys(names[s] || {}), ...Object.keys(ans[s] || {})])].map(id => { const n = (names[s] || {})[id] || {}, a = (ans[s] || {})[id] || {}, g = GROUPS[a.g] ? a.g : GROUPS[n.g] ? n.g : 'jp'; return {id, name: n.n || 'Аты жоқ', g, b: a.b || '', k: a.k || '', j: a.j || ''}; }).sort((p, q) => p.g + p.name.toLowerCase() < q.g + q.name.toLowerCase() ? -1 : 1);
/* a delete button asks once more, on the same place */
function del(text, ask, job) {
  let t = 0; const b = btn('b red', text, async () => { if (!t) { b.classList.add('sure'); b.textContent = ask; t = setTimeout(() => { t = 0; b.classList.remove('sure'); b.textContent = text; }, 6000); return; } clearTimeout(t); t = 0; b.disabled = true; b.textContent = 'Өшірілуде…'; try { await job(); } catch (e) { b.disabled = false; b.classList.remove('sure'); b.textContent = 'Өшірілмеді, қайта басыңыз'; } }); b.dataset.ask = 1; return b;
}
const gone = async path => { await db.del(L + 'names' + path); await db.del(L + 'ans' + path); const p = path.split('/').filter(Boolean); for (const o of [names, ans]) { if (!p.length) Object.keys(o).forEach(k => delete o[k]); else if (p.length === 1) delete o[p[0]]; else if (o[p[0]]) { delete o[p[0]][p[1]]; if (!Object.keys(o[p[0]]).length) delete o[p[0]]; } } draw(true); };
function file(s, l) { const q = v => '"' + String(v).replace(/^([=+\-@\t\r])/, "'$1").replace(/"/g, '""') + '"', c = '\ufeff' + [['Аты-жөні', 'Тобы', 'Болжам', 'Ортақ кілт', 'Жауап'], ...l.map(p => [p.name, GROUPS[p.g].name, p.b, p.k, p.j])].map(r => r.map(q).join(';')).join('\r\n'), a = el('a'), d = new Date(+s); a.href = URL.createObjectURL(new Blob([c], {type: 'text/csv'})); a.download = `jauaptar-${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}-${two(d.getHours())}${two(d.getMinutes())}.csv`; a.click(); }
function draw(force) {
  if (!force && app.querySelector('.sure')) return setTimeout(draw, 1500);      /* never pull a button away from under the finger */
  const days = [...new Set([...Object.keys(names), ...Object.keys(ans)])].sort().reverse(); if (!days.includes(pick)) pick = days[0] || ''; const y = scrollY; app.innerHTML = '';
  const h = el('div', 'hd'), b = el('div', 'bar'), q = el('a', 'b', 'QR-код'); q.href = '../p/qr.html'; b.append(q, btn('b', 'Шығу', async () => { ears.forEach(e => e.close()); ears = []; names = {}; ans = {}; try { await db.put(L + 'panel/' + uid, null); } catch (e) {} gate(); })); h.append(el('h1', '', 'Оқушылардың жауаптары'), b); app.append(h);
  if (!days.length) { app.append(el('p', 'empty', 'Әзірге жауап жоқ. Сабақ өткен соң, жауаптар осында шығады.')); return; }
  const ds = el('div', 'days'); days.forEach(s => { const l = rows(s), x = btn('day', undefined, () => { pick = s; draw(true); }), on = now && now.s === s && !now.fin && Date.now() - now.t < 36e5; x.setAttribute('aria-pressed', s === pick); x.append(el('b', '', `${day(s)}, ${hour(s)}`), el('span', on ? 'on' : '', on ? `Қазір жүріп жатыр, ${l.length} оқушы` : `${l.length} оқушы`)); ds.append(x); }); app.append(ds);
  const l = rows(pick), n = k => l.filter(p => p[k]).length; app.append(el('h2', '', `${day(pick)}, сағат ${hour(pick)}`), el('p', 'dim', K.map(k => `${TASKS[k].name}: ${n(k)}`).join(' · ')));
  const t = el('div', 'tb'); l.forEach(p => { const r = el('div', 'rw'), m = el('div', 'nm'); r.dataset.g = p.g; m.append(el('b', '', p.name), el('span', '', GROUPS[p.g].name)); r.append(m); K.forEach(k => { const c = el('div', 'a'); c.append(el('small', '', TASKS[k].name), el('span', p[k] ? '' : 'no', p[k] || 'жазылмаған')); r.append(c); }); const d = el('div', 'del'); d.append(del('Өшіру', 'Иә, өшіру', () => gone(`/${pick}/${p.id}`))); r.append(d); t.append(r); }); app.append(t);
  const e = el('div', 'bar'); e.append(btn('b', 'Excel файлына сақтау', () => file(pick, l)), del('Осы сабақтың жауаптарын өшіру', 'Иә, осы сабақты біржола өшіру', () => gone('/' + pick))); if (days.length > 1) e.append(del('Барлық сабақты өшіру', `Иә, ${days.length} сабақтың бәрін біржола өшіру`, () => gone(''))); app.append(e); scrollTo(0, y);
}
async function boot() {
  app.innerHTML = ''; app.append(el('p', 'dim', 'Ашылуда…'));
  try { const u = await db.signIn(); uid = u.uid; try { await db.get(L + 'now'); } catch (e) { if (!no(e)) throw e; app.innerHTML = ''; app.append(el('h1', '', 'Оқушылардың жауаптары'), el('p', 'dim', 'Бұл бет әлі қосылмаған. Қазір жауаптар сабақ өткен компьютерде: «Сабақ жоспары», одан кейін «Оқушылардың жауаптары».')); return; } try { await db.get(L + 'names/0'); await db.get(L + 'names'); open(); } catch (e) { if (!no(e)) throw e; gate(); } }
  catch (e) { app.innerHTML = ''; app.append(el('h1', '', 'Байланыс жоқ'), btn('go', 'Қайта көру', boot)); }
}
boot();
}
