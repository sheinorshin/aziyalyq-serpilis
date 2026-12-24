{
const $ = s => document.querySelector(s), stage = $('#stage'), text = $('#text'), marks = $('#marks');
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
let cur = -1, step = 0, busy = false, started = 0, front = null, wish = null, MARKS = {}, stageSec = CHAPTERS.map(() => 0);
const FILMS = [...new Set(STOPS.map(s => String(s.film)))], filmOf = n => String(STOPS[n].film), TOTAL = CHAPTERS.reduce((a, c) => a + c.min, 0) * 60;      /* several stops can rest on the same picture: then only the words change */

/* ── files: every film piece is fetched once and kept on the disk by the browser. In memory there is only the film that plays and the one that comes next ── */
const SETS = ['h', 'l'], ALL = window.SIZES || {}, keep = {get: k => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} }};
let level = Math.min(2, Math.max(0, +(keep.get('serpilis-level') || 0))), round = 0;      /* 0 full, 1 light (720p), 2 still pictures */
const still = () => reduced || level === 2, sizes = () => ALL[SETS[level]] || {}, HAS = n => !still() && n in sizes(), url = n => `video/${SETS[level]}/${n}.mp4?${sizes()[n]}`;
const FIRST = ['loop0', 'go1', 'loop1'], jobs = {}, got = {}, mem = {};
const store = (window.caches ? caches.open('serpilis') : Promise.reject()).catch(() => null);
store.then(async c => { if (!c) return; const ok = new Set(SETS.flatMap(k => Object.keys(ALL[k] || {}).map(n => new URL(`video/${k}/${n}.mp4?${ALL[k][n]}`, document.baseURI).href))); for (const r of await c.keys()) if (!ok.has(r.url)) c.delete(r); }).catch(() => {});
function load(name, high) {           /* resolves when the whole piece lies on the disk */
  const u = url(name), size = sizes()[name]; if (jobs[u]) return jobs[u];
  return jobs[u] = (async () => {
    const c = await store, ready = () => { got[u] = 1; progress(); }; try { if (c && await c.match(u)) return ready(); } catch (e) {}
    const pull = async () => { const r = await fetch(u, {priority: high ? 'high' : 'low'}); if (!r.ok) throw new Error(name); let n = 0; const count = new TransformStream({transform(p, q) { n += p.length; got[u] = Math.min(.999, n / size); progress(); q.enqueue(p); }}); return [new Response(r.body.pipeThrough(count), {headers: {'content-type': 'video/mp4'}}), () => n === size]; };
    if (c) { const [r, whole] = await pull(); try { await c.put(u, r); if (whole()) return ready(); await c.delete(u); throw new Error(name); } catch (e) { if (e.name !== 'QuotaExceededError') throw e; } }
    const [r, whole] = await pull(), b = await r.blob(); if (!whole()) throw new Error(name); mem[u] = b; ready();      /* no store in this browser: memory has to do */
  })().catch(e => { delete jobs[u]; delete got[u]; throw e; });
}
async function film(name) { await load(name, true); const u = url(name); if (mem[u]) return URL.createObjectURL(mem[u]); const r = await (await store).match(u); if (!r) { delete jobs[u]; delete got[u]; throw new Error(name); } return URL.createObjectURL(await r.blob()); }
const part = l => { l = l.filter(HAS); const z = sizes(), t = l.reduce((a, k) => a + z[k], 0); return t ? l.reduce((a, k) => a + (got[url(k)] || 0) * z[k], 0) / t : 1; };
const MAIN = [...FIRST, ...FILMS.slice(2).flatMap(f => [`go${f}`, `loop${f}`]), 'gox1', 'gox2', 'gox3', 'gox4', 'gox5'], LATER = ['backx1', 'backx2', 'backx3', 'backx4', 'backx5', ...FILMS.map(f => 'back' + f)];
let need = null;
let due = 0; function progress() { if (!due) due = setTimeout(() => { due = 0; tell(); }, 200); }      /* five times a second is enough */
function tell() {
  const all = Math.floor(part(MAIN) * 100); $('#whole').textContent = all < 100 ? `Бүкіл сабақ жүктелуде: ${all}%` : 'Бүкіл сабақ жүктелді, интернет енді керек емес';
  if (need) { const q = part(need); $('#next').style.setProperty('--p', q); $('#wait span').textContent = `Келесі көрініс жүктелуде: ${Math.floor(q * 100)}%`; }
  const b = $('.go'); if (!b || started) return; const p = still() ? 1 : part(FIRST), w = $('.whole'); if (w) w.textContent = $('#whole').textContent;
  b.style.setProperty('--p', p); if (p < 1) b.querySelector('span').textContent = `Жүктелуде ${Math.floor(p * 100)}%`; else { b.disabled = false; b.querySelector('span').textContent = 'Сабақты бастау'; }
}
const PICS = {}, pics = () => FILMS.forEach(f => { (PICS[f] = PICS[f] || new Image()).src = `img/s${f}.jpg`; }); async function prefetch() { const my = ++round; if (still()) pics(); for (const l of [MAIN, LATER]) for (const n of l) { if (my !== round || !HAS(n)) continue; if (n === 'loop19') pics(); /* what the class needs next always goes first */
    const nf = cur > 0 && FILMS[FILMS.indexOf(filmOf(cur)) + 1], ahead = nf ? [`go${nf}`, `loop${nf}`].find(n => HAS(n) && !jobs[url(n)]) : null; if (ahead) { await load(ahead).catch(() => {}); }
    for (let t = 0; t < 3 && my === round; t++) try { await load(n); if (n === FIRST[2]) setTimeout(SOUND.all, 1500); break; } catch (e) { if (t === 2 && FIRST.includes(n)) unlock(); await new Promise(r => setTimeout(r, 1500 * (t + 1))); } } }
function unlock() { const b = $('.go'); if (b && b.disabled) { b.disabled = false; b.style.setProperty('--p', 1); b.querySelector('span').textContent = 'Сабақты бастау'; } }

/* ── picture: two stacked players that hand over to each other ── */
const va = $('#va'), vb = $('#vb'), poster = $('#poster');
const other = () => front === va ? vb : va;
function show(v) { v.style.zIndex = 2; const o = other() === v ? front : other(); if (o) o.style.zIndex = 1; v.classList.add('on'); const old = front, was = old && old.dataset.n; front = v; if (old && old !== v) setTimeout(() => { if (front !== old && old.dataset.n === was) { old.classList.remove('on'); free(old); } }, 380); }
function free(v) { v.pause(); delete v.dataset.n; v.oncanplay = v.onerror = null; v.removeAttribute('src'); v.load(); if (v.film) URL.revokeObjectURL(v.film); v.film = null; }      /* a film nobody sees gives back its decoder and its memory */
async function cue(v, name, loop) {
  const id = url(name); if (v.dataset.n !== id) { const src = await film(name); free(v); v.src = v.film = src; v.dataset.n = id; } v.loop = !!loop; v.pause(); try { if (v.currentTime) v.currentTime = 0; } catch (e) {}
  await new Promise((ok, no) => { if (v.readyState >= 3) return ok(); const t = setTimeout(ok, 4000); v.oncanplay = () => { clearTimeout(t); ok(); }; v.onerror = () => { clearTimeout(t); no(new Error('video')); }; });
}
async function change(p) {           /* two still pictures: the new one comes up softly over the old one */
  const g = poster.cloneNode(); g.removeAttribute('id'); g.className = 'ghost'; g.src = p; await g.decode().catch(() => {}); poster.after(g);
  await g.animate([{opacity: 0}, {opacity: 1}], {duration: 900, easing: 'ease'}).finished.catch(() => {}); poster.src = p; await poster.decode().catch(() => {}); g.remove();
}
async function hold(n) {            /* resting picture of a stop: it keeps moving. If its film is missing the still stands in and the film follows */
  const f = filmOf(n), p = `img/s${f}.jpg`; if (still()) { const i = new Image(); i.src = p; await i.decode().catch(() => {}); poster.src = p; [va, vb].forEach(v => { v.classList.remove('on'); free(v); }); front = null; return; }
  const v = other(), name = 'loop' + f, my = round; if (HAS(name) || front || !poster.animate || poster.getAttribute('src') === p) poster.src = p; else await change(p); poster.classList.toggle('drift', !HAS(name)); if (!HAS(name)) { if (front) { front.classList.remove('on'); [va, vb].forEach(free); front = null; } return; }
  try { await cue(v, name, true); await v.play(); show(v); }
  catch (e) { if (front && !front.loop) { front.classList.remove('on'); free(front); front = null; } setTimeout(() => { if (cur === n && !busy && my === round && !(front && front.dataset.n === url(name))) hold(n); }, 2500); }
}
async function fly(name, n) {       /* one flight, then straight into the idle picture */
  const v = other(); await Promise.all([cue(v, name), SOUND.ready(name)]); await v.play(); show(v); SOUND.fly(name, v); let said = false, near = false, ready = false; const cs = name.startsWith('go') && CAPS[filmOf(n)] || [];
  await new Promise(ok => {
    const tick = () => { if (front !== v) return ok(); const left = v.duration - v.currentTime; if (!ready && left < 2 && v.currentTime > .45) { ready = true; cue(other(), 'loop' + filmOf(n), true).catch(() => {}); } cap(left < 1 ? '' : (cs.filter(c => c[0] <= v.currentTime).pop() || [])[1]); if (!near && left < 1.1) { near = true; SOUND.place(filmOf(n), 3.4, true); } if (!said && left < .9) { said = true; words(n); } if (v.ended || left < .03 || wish === 'skip') return ok(); requestAnimationFrame(tick); }; tick();
  });
  SOUND.land(wish === 'skip'); cap(''); wish = null; await hold(n); if (!said) words(n);
}

const capEl = $('#cap'); function cap(t) { t = t || ''; if (capEl.dataset.t === t) return; capEl.dataset.t = t; if (t) capEl.textContent = t; capEl.classList.toggle('in', !!t); }

/* ── what if one cause is taken away ── */
let out = 0;
async function cut(i, box) {
  if (busy) return; busy = true; const n = cur, was = out, bs = [...box.querySelectorAll('button')], say = box.querySelector('p'); say.classList.remove('in'); bs.forEach((b, k) => b.classList.toggle('off', k + 1 === i && was !== i));
  try { if (was) { await once('backx' + was); await hold(n); } out = 0; SOUND.broken(was !== i); if (was !== i) { await once('gox' + i); out = i; } } catch (e) { out = was === i ? 0 : i; }
  if (cur === n && out) { say.textContent = box.dataset.say.split('|')[out - 1]; say.classList.add('in'); } busy = false;
}
async function once(name) { if (still()) return; const v = other(); await Promise.all([cue(v, name), SOUND.ready(name)]); await v.play(); show(v); SOUND.fly(name, v); await new Promise(ok => { const t = () => v.ended || v.duration - v.currentTime < .03 || front !== v ? ok() : requestAnimationFrame(t); t(); }); SOUND.land(); }
function cutBox(d) {
  const o = FACTORS.map(f => [f.name, f.say]); d.dataset.say = o.map(x => x[1]).join('|'); out = 0;
  o.forEach((x, i) => { const b = document.createElement('button'); if (i === PARTS.top()) { b.className = 'pick'; b.title = 'Сынып таңдауы'; } b.innerHTML = '<svg viewBox="0 0 24 24"><path d="M6 12h12"/><path class="v" d="M12 6v12"/></svg><span></span>'; b.lastChild.textContent = x[0]; b.onclick = () => cut(i + 1, d); d.append(b); }); d.append(document.createElement('p'));
}

/* ── words ── */
function split(h) { let i = 0; const walk = n => { [...n.childNodes].forEach(c => { if (c.nodeType === 3) { const f = document.createDocumentFragment(); c.textContent.split(/(\s+)/).forEach(w => { if (!w.trim()) return f.append(w); const s = document.createElement('span'), k = document.createElement('i'); s.className = 'w'; k.textContent = w; k.style.setProperty('--i', i++); s.append(k); f.append(s); }); c.replaceWith(f); } else walk(c); }); }; walk(h); }
function words(n, all) {
  const s = STOPS[n]; text.classList.remove('out'); text.style.setProperty('--tw', (s.w || 41) + '%'); text.innerHTML = s.html || ''; text.scrollTop = 0; step = 0; acts = []; ROOM.onchange = null; text.classList.toggle('wide', !!s.wide); stage.classList.toggle('wide', !!s.wide);
  if (s.flags) PARTS.flags(text, acts); if (s.cities) PARTS.cities(text, acts); if (s.roles) PARTS.roles(text, s.roles); if (s.say) PARTS.say(text, ...s.say); if (s.score) PARTS.score(text); if (s.room) PARTS.room(text, s.room); if (s.board) PARTS.board(text, s.board); if (s.cut) { const d = document.createElement('div'); d.className = 'cut'; text.append(d); } if (!s.board && started) PARTS.phase(s);
  text.querySelectorAll('h1,h2').forEach(split); [...text.children].forEach((e, i) => { if (!/^H/.test(e.tagName)) { e.classList.add('r'); e.style.setProperty('--i', i); } });
  [...(s.steps || []), ...(s.last ? [s.last] : [])].forEach(h => { const d = document.createElement('div'); d.className = 'step'; d.innerHTML = h; text.append(d); acts.push({on: () => d.classList.add('in'), off: () => d.classList.remove('in')}); });
  text.classList.toggle('end', !!s.end); if (s.end) { const b = document.createElement('button'); b.className = 'again r'; b.style.setProperty('--i', 6); b.textContent = 'Сабақты басынан бастау'; b.onclick = again; text.append(b); }
  if (s.start) { const b = document.createElement('button'); b.className = 'go r'; b.style.setProperty('--i', 3); b.disabled = true; b.innerHTML = '<u></u><span>Жүктелуде</span>'; b.onclick = begin; const w = document.createElement('p'); w.className = 's whole r'; w.style.setProperty('--i', 4); const q = document.createElement('button'); q.className = 'light r'; q.style.setProperty('--i', 5); q.onclick = () => quality(level ? 0 : 1, true); text.append(b, w, q); marksQ(); tell(); }
  text.querySelectorAll('.timer').forEach(timer); text.querySelectorAll('.vote').forEach(vote); text.querySelectorAll('.cut').forEach(cutBox); stage.classList.add('read'); if (all) while (step < acts.length) { acts[step++].on(); } fit(); pin(n); hud();
}
function fit() {                    /* big letters for the back row; if a step has more to say than the screen is high, its words shrink just enough */
  text.style.fontSize = ''; if (innerWidth / innerHeight < 1) return; text.classList.add('meas'); let k = 1; const S = STOPS[cur] || {}, room = stage.clientHeight * (S.start ? .80 : S.wide ? .735 : .70);
  for (let i = 0; i < 6 && text.offsetHeight > room; i++) { k *= Math.max(.86, Math.sqrt(room / text.offsetHeight)); text.style.fontSize = k.toFixed(3) + 'em'; } text.classList.remove('meas');
}
function hush() { text.classList.add('out'); stage.classList.remove('read'); marks.querySelectorAll('.mk').forEach(m => m.classList.remove('in')); }
let acts = []; function reveal() { if (step >= acts.length) { const t = PARTS.turn(); if (t) SOUND.ui('open', 5); return t; } const a = acts[step++]; a.on(); a.snd ? SOUND.ui(a.snd) : SOUND.ui('open', [0, 3, 5, 7, 10, 12][(step - 1) % 6]); hud(); return true; }
function timer(b) {
  const full = +b.dataset.sec; let left = full, id = 0; const run = on => SOUND.timer(on); const f = t => `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
  b.innerHTML = '<svg viewBox="0 0 36 36"><circle cx="18" cy="18" r="15.9"/><circle cx="18" cy="18" r="15.9"/></svg><span></span>'; const s = b.querySelector('span'), draw = () => { s.textContent = left ? `${b.dataset.say ? b.dataset.say + ' ' : ''}${f(left)}` : 'Уақыт бітті'; b.style.setProperty('--t', left / full * 100); b.classList.toggle('end', !left); }; draw();
  b.onclick = () => { if (!left) { left = full; clearInterval(id); id = 0; } else if (id) { clearInterval(id); id = 0; } else id = setInterval(() => { if (!b.isConnected) return clearInterval(id); left--; if (!left) { clearInterval(id); id = 0; run(false); SOUND.ui('end'); } draw(); }, 1000); run(!!id); draw(); };
}
const votes = {};
function vote(d) {
  const o = d.dataset.vote.split('|'), v = votes[d.dataset.vote] = votes[d.dataset.vote] || o.map(() => 0);
  o.forEach((t, i) => { const b = document.createElement('button'); b.innerHTML = '<u></u><span></span><b></b>'; b.children[1].textContent = t; b.onclick = () => { v[i]++; draw(); }; b.oncontextmenu = e => { e.preventDefault(); v[i] = Math.max(0, v[i] - 1); draw(); }; d.append(b); });
  const draw = () => { const m = Math.max(1, ...v); [...d.children].forEach((b, i) => { b.style.setProperty('--v', v[i] / m); b.children[2].textContent = v[i]; }); }; draw();
}
function pin(n) {
  marks.innerHTML = ''; (MARKS[n] || []).forEach((m, i) => { const e = document.createElement('div'); e.className = 'mk'; e.innerHTML = '<i></i><span></span>'; e.lastChild.textContent = m.t; e.style.setProperty('--h', m.h + 'px'); e.dataset.x = m.x; e.dataset.y = m.y; marks.append(e); setTimeout(() => e.classList.add('in'), 900 + i * 350); }); place();
}
function aim(n) { stage.style.setProperty('--fx', (innerWidth / innerHeight < 1 ? STOPS[n].fx : 50) + '%'); }
function place() { const W = stage.clientWidth, H = stage.clientHeight, k = Math.max(W / 16, H / 9), w = k * 16, h = k * 9, fx = parseFloat(getComputedStyle(stage).getPropertyValue('--fx')) / 100 || .5; marks.querySelectorAll('.mk').forEach(e => { e.style.left = (W - w) * fx + e.dataset.x * w + 'px'; e.style.top = (H - h) / 2 + e.dataset.y * h + 'px'; }); }
text.addEventListener('grown', () => fit()); let sized = 0; addEventListener('resize', () => { clearTimeout(sized); sized = setTimeout(() => { if (cur >= 0) { aim(cur); fit(); place(); } }, 120); });

/* ── moving through the lesson ── */
async function go(n) {
  if (n < 0 || n >= STOPS.length || n === cur || busy) return; busy = true; const from = cur, F = filmOf(n), A = from >= 0 ? filmOf(from) : '', at = FILMS.indexOf(F) - FILMS.indexOf(A), same = A === F, on = from >= 0 && at === 1 && HAS('go' + F), back = from >= 0 && at === -1 && HAS('back' + A);
  if (!still() && from >= 0 && !same) {      /* the class keeps looking at the living picture until the flight AND the picture after it are both here */
    const l = [on ? `go${F}` : back && got[url('back' + A)] === 1 ? `back${A}` : null, `loop${F}`].filter(x => x && HAS(x)), slow = setTimeout(() => { need = l; progress(); $('#wait').hidden = false; $('#next').classList.add('load'); }, 350);
    for (let t = 0; t < 4; t++) try { await Promise.all(l.map(x => load(x, true))); break; } catch (e) { await new Promise(r => setTimeout(r, 900)); }
    clearTimeout(slow); need = null; $('#wait').hidden = true; $('#next').classList.remove('load'); wish = null;
  }
  hush(); SOUND.timer(false); SOUND.broken(false); if (out) { const o = out; out = 0; if (HAS('backx' + o)) try { await once('backx' + o); } catch (e) {} }      /* the removed cause goes back first */
  cur = n; stage.classList.toggle('title', n === 0); stage.classList.toggle('thanks', !!STOPS[n].end); stage.classList.toggle('lift', ['10', '17', '18'].includes(F)); stage.classList.toggle('deep', F === 's4' || F === 's5'); hud();
  aim(n); if (STOPS[n].sc) stage.style.setProperty('--sc', STOPS[n].sc); else stage.style.removeProperty('--sc');
  try {
    if (same) { await new Promise(r => setTimeout(r, 300)); words(n); }
    else if (still()) { await hold(n); words(n); }
    else if (on) await fly(`go${F}`, n);
    else if (back && got[url('back' + A)] === 1) await fly(`back${A}`, n);
    else { await hold(n); words(n); }
  } catch (e) { await hold(n); words(n); }
  if (n > 1 && HAS('back' + F) && part(MAIN) === 1) load(`back${F}`).catch(() => {}); busy = false; hud(); SOUND.arrive(F, STOPS[n], FILMS[FILMS.indexOf(F) + 1]);
}
function next() { if (STOPS[cur].end) return; if (busy) { wish = 'skip'; return; } if (reveal()) return; go(cur + 1); }
function prev() { if (busy) return; if (step) { acts[--step].off(); hud(); return; } go(cur - 1); }
function begin() { SOUND.open(); started = Date.now(); $('#clock').hidden = false; ROOM.open(); go(1); }
function again() {                  /* the next class starts clean: clock, stage times, votes, removed cause */
  if (busy) return; started = 0; stageSec.fill(0); out = 0; for (const k in votes) delete votes[k]; PARTS.clear(); ROOM.leave(); $('#clock').hidden = true; $('#ctime').textContent = TOTAL / 60 + ':00'; $('#cstage').textContent = ''; go(0);
}

/* ── quality: the page watches its own film. If this computer can't keep up it goes one step lighter: 720p first, still pictures last. The teacher can choose it too ── */
const NAMES = ['Толық', 'Жеңіл', 'Қозғалыссыз'];
function quality(n, by) {
  if (n === level) return; level = n; if (by) keep.set('serpilis-level', n); prefetch().catch(() => {}); marksQ(); progress();
  const redo = () => { if (busy) return setTimeout(redo, 300); if (cur >= 0) { const n = cur; busy = true; hold(n).finally(() => { busy = false; }); } }; redo();
}
function marksQ() { document.querySelectorAll('#quality button').forEach((b, i) => { b.setAttribute('aria-pressed', i === level); }); const l = $('.light'); if (l) l.textContent = level ? 'Жеңіл нұсқа қосулы' : 'Баяу компьютерге: жеңіл нұсқа'; }
NAMES.forEach((t, i) => { const b = document.createElement('button'); b.textContent = t; b.onclick = () => quality(i, true); $('#quality').append(b); });
let seen = null, bad = 0, rest = 0, touched = 0; for (const e of ['keydown', 'pointerdown', 'pointermove']) addEventListener(e, () => { touched = performance.now(); }, {passive: true, capture: true});      /* browsers slow a page down by themselves when nobody touches it: that says nothing about the computer */
setInterval(() => {      /* counts only what the eye would call a slide show, for a quarter of a minute, and never while it is still settling after a change */
  const v = front, now = performance.now(); if (!v || v.paused || v.ended || busy || now < rest || now - touched > 25000 || document.hidden || still() || !v.getVideoPlaybackQuality) { seen = null; return; }
  const q = v.getVideoPlaybackQuality(), s = {v, id: v.dataset.n, now, all: q.totalVideoFrames, lost: q.droppedVideoFrames}, p = seen; seen = s; if (!p || p.v !== v || p.id !== s.id) return;
  const sec = (now - p.now) / 1000, seenFps = (s.all - p.all - s.lost + p.lost) / sec, slow = seenFps < 12 || (sec > 5 && sec < 30); bad = slow ? bad + 1 : Math.max(0, bad - 1); if (slow && performance.mark) performance.mark(`slow: ${seenFps.toFixed(1)} fps over ${sec.toFixed(1)} s at step ${cur}, level ${level}, count ${bad}`);
  if (bad >= 5) { bad = 0; seen = null; rest = now + 25000; quality(level + 1); }
}, 2500);
document.addEventListener('visibilitychange', () => { if (!front) return; seen = null; if (document.hidden) front.pause(); else front.play().catch(() => {}); });

/* ── bowl map, plan, clock ── */
function pot(el, act) {
  const id = el.id, NS = BOWL; el.innerHTML = `<svg class="pot" viewBox="-8 -8 116 116"><defs>${NS.shards.map((s, i) => `<clipPath id="${id}${i}"><path d="${s.d}"/></clipPath>`).join('')}</defs>${NS.shards.map((s, i) => `<g class="sh" data-i="${i}" style="transform:translate(${((s.c[0] - 50) * .16).toFixed(1)}px,${((s.c[1] - 50) * .16).toFixed(1)}px)"><image href="img/bowl.jpg" x="2" y="2" width="96" height="96" clip-path="url(#${id}${i})"/><path class="ed" d="${s.d}"/></g>`).join('')}${NS.seams.map(s => `<path class="gold" pathLength="100" data-a="${s.a}" data-b="${s.b}" d="${s.d}"/>`).join('')}</svg>`;
}
function hud() {
  const s = STOPS[cur]; if (!s) return; const F = filmOf(cur), c = CHAPTERS[s.ch], mended = new Set(STOPS.slice(0, cur + 1).flatMap(x => x.mend === 'all' ? BOWL.shards.map((_, i) => i) : x.mend || []));
  document.querySelectorAll('.sh').forEach(e => { const i = +e.dataset.i; const sh = F <= 3 ? (F >= 2 ? 0 : -1) : F <= 7 ? 1 : F <= 9 ? 2 : -1; e.classList.toggle('done', F === '0' || mended.has(i)); e.classList.toggle('now', sh === i && !mended.has(i)); });
  document.querySelectorAll('.gold').forEach(e => e.classList.toggle('on', mended.has(+e.dataset.a) && mended.has(+e.dataset.b)));
  $('#chapter').textContent = cur ? c.name : ''; const last = !!(STOPS[cur + 1] || {}).end && step >= acts.length; $('#next').hidden = !!s.end; $('#clock').style.opacity = s.end ? 0 : ''; $('#next span').textContent = last ? 'Сабақты аяқтау' : 'Алға'; if (s.end) $('#chapter').textContent = ''; $('#prev').disabled = cur <= 0;
  $('#chapters').innerHTML = ''; CHAPTERS.forEach((h, i) => { const li = document.createElement('li'), b = document.createElement('button'); b.innerHTML = '<span></span><span></span>'; b.children[0].textContent = h.name; b.children[1].textContent = h.soon ? 'дайындалуда' : h.min + ' мин'; b.disabled = !!h.soon; if (i === s.ch) b.className = 'here'; b.onclick = () => { plan(false); if (!started) { SOUND.open(); started = Date.now(); $('#clock').hidden = false; ROOM.open(); } go(STOPS.findIndex(x => x.ch === i && (i || cur === 0 || !x.start))); }; li.append(b); $('#chapters').append(li); });
}
function plan(on) { $('#plan').hidden = !on; if (on) $('#pclose').focus(); }
setInterval(() => { if (!started || (STOPS[cur] || {}).end) return; const s = STOPS[cur], t = TOTAL - Math.floor((Date.now() - started) / 1000), f = x => `${x < 0 ? '+' : ''}${Math.floor(Math.abs(x) / 60)}:${String(Math.abs(x) % 60).padStart(2, '0')}`; $('#ctime').textContent = f(t); if (s) { stageSec[s.ch]++; $('#cstage').textContent = 'кезең ' + f(CHAPTERS[s.ch].min * 60 - stageSec[s.ch]); } }, 1000);

$('#next').onclick = next; $('#prev').onclick = prev; $('#bowl').onclick = () => plan(true); $('#pclose').onclick = () => plan(false);
$('#plan').onclick = e => { if (e.target.id === 'plan') plan(false); };
const full = () => { document.fullscreenElement ? document.exitFullscreen() : (document.documentElement.requestFullscreen || (() => Promise.reject())).call(document.documentElement).catch(() => {}); }; $('#full').onclick = full;
addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey) return; const k = e.key; if (k === 'Escape') { const z = $('.zoom'); if (z) return z.remove(); return plan(false); } if ($('.zoom')) return; if (!$('#plan').hidden) return;
  if (k === 'ArrowRight' || k === 'PageDown' || (k === ' ' && document.activeElement.tagName !== 'BUTTON')) { e.preventDefault(); if (cur === 0) { const b = $('.go'); if (b && !b.disabled) begin(); } else next(); }
  else if (k === 'ArrowLeft' || k === 'PageUp') { e.preventDefault(); prev(); } else if (/^[fFаА]$/.test(k)) full(); else if (/^[mMьЬ]$/.test(k)) SOUND.toggle();
});
let sx = null; stage.addEventListener('touchstart', e => sx = e.touches[0].clientX, {passive: true}); stage.addEventListener('touchend', e => { if (sx === null || !started || e.target.closest('.cards,.zoom')) { sx = null; return; } const d = e.changedTouches[0].clientX - sx; sx = null; if (Math.abs(d) > 70) d < 0 ? next() : prev(); });

MARKS = window.PINS || {}; pot($('#bowl')); pot($('#bigbowl'));
stage.classList.add('title'); cur = 0; hud(); words(0); SOUND.first(); prefetch().catch(() => {}); hold(0); setTimeout(PARTS.ahead, 2500);
$('#names').onclick = () => { const t = $('#tch'); t.hidden = false; PARTS.teacher(t.firstElementChild); }; $('#tch').onclick = e => { if (e.target.closest('.tx') || e.target.id === 'tch') $('#tch').hidden = true; };
}
