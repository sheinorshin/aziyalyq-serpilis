{
const $ = s => document.querySelector(s), stage = $('#stage'), text = $('#text'), marks = $('#marks');
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
let cur = -1, step = 0, busy = false, started = 0, front = null, wish = null, MARKS = {}, stageSec = CHAPTERS.map(() => 0);

/* ── files: every film piece is fetched once, kept as a blob for this lesson and in the browser's store for the next one ── */
const AV1 = !!$('#va').canPlayType('video/mp4; codecs="av01.0.08M.10"'), DIR = AV1 ? 'video/a/' : 'video/h/', SIZE = (window.SIZES || {})[AV1 ? 'a' : 'h'] || {}, HAS = n => n in SIZE;
const FIRST = ['loop0', 'go1', 'loop1'], blobs = {}, got = {}, url = n => `${DIR}${n}.mp4?${SIZE[n]}`;
const store = (window.caches ? caches.open('serpilis') : Promise.reject()).catch(() => null);
store.then(async c => { if (!c) return; const ok = new Set(Object.keys(SIZE).map(n => new URL(url(n), location).href)); for (const r of await c.keys()) if (!ok.has(r.url)) c.delete(r); }).catch(() => {});
function load(name, high) {
  if (blobs[name]) return blobs[name];
  return blobs[name] = (async () => {
    const c = await store, u = url(name), done = b => { got[name] = 1; progress(); return URL.createObjectURL(b); };
    try { const k = c && await c.match(u); if (k) return done(await k.blob()); } catch (e) {}
    const r = await fetch(u, {priority: high ? 'high' : 'low'}); if (!r.ok) throw new Error(name);
    const total = SIZE[name] || +r.headers.get('content-length') || 1, rd = r.body.getReader(), parts = []; let n = 0;
    for (;;) { const {done, value} = await rd.read(); if (done) break; parts.push(value); n += value.length; got[name] = Math.min(.999, n / total); progress(); }
    const b = new Blob(parts, {type: 'video/mp4'}); if (SIZE[name] && b.size !== SIZE[name]) throw new Error(name); try { c && c.put(u, new Response(b)).catch(() => {}); } catch (e) {}
    return done(b);
  })().catch(e => { delete blobs[name]; delete got[name]; throw e; });
}
const part = l => { l = l.filter(HAS); const t = l.reduce((a, k) => a + SIZE[k], 0); return t ? l.reduce((a, k) => a + (got[k] || 0) * SIZE[k], 0) / t : 1; };
const MAIN = [...FIRST, ...STOPS.slice(2).flatMap((s, i) => [`go${i + 2}`, `loop${i + 2}`]), 'gox1', 'gox2', 'gox3', 'gox4', 'gox5'].filter(HAS), LATER = ['backx1', 'backx2', 'backx3', 'backx4', 'backx5', ...STOPS.map((s, i) => 'back' + i)].filter(HAS);
let need = null;
function progress() {
  const all = Math.floor(part(MAIN) * 100); $('#whole').textContent = all < 100 ? `Бүкіл сабақ жүктелуде: ${all}%` : 'Бүкіл сабақ жүктелді, интернет енді керек емес';
  if (need) { const q = part(need); $('#next').style.setProperty('--p', q); $('#wait span').textContent = `Келесі көрініс жүктелуде: ${Math.floor(q * 100)}%`; }
  const b = $('.go'); if (!b || started) return; const p = part(FIRST), w = $('.whole'); if (w) w.textContent = $('#whole').textContent;
  b.style.setProperty('--p', p); if (p < 1) b.querySelector('span').textContent = `Жүктелуде ${Math.floor(p * 100)}%`; else { b.disabled = false; b.querySelector('span').textContent = 'Сабақты бастау'; }
}
async function prefetch() { for (const l of [MAIN, LATER]) for (let i = 0; i < l.length; i++) { /* what the class needs next always goes first */
    const ahead = cur > 0 ? [`go${cur + 1}`, `loop${cur + 1}`].find(n => HAS(n) && !blobs[n]) : null; if (ahead) { await load(ahead).catch(() => {}); }
    for (let t = 0; t < 3; t++) try { await load(l[i]); break; } catch (e) { if (t === 2 && FIRST.includes(l[i])) unlock(); await new Promise(r => setTimeout(r, 1500 * (t + 1))); } } }
function unlock() { const b = $('.go'); if (b && b.disabled) { b.disabled = false; b.style.setProperty('--p', 1); b.querySelector('span').textContent = 'Сабақты бастау'; } }

/* ── picture: two stacked players that hand over to each other ── */
const va = $('#va'), vb = $('#vb'), poster = $('#poster');
const other = () => front === va ? vb : va;
function show(v) { v.style.zIndex = 2; const o = other() === v ? front : other(); if (o) o.style.zIndex = 1; v.classList.add('on'); const old = front; front = v; v.style.visibility = ''; if (old && old !== v) setTimeout(() => { if (front !== old) { old.classList.remove('on'); old.pause(); } }, 380); }
async function cue(v, name, loop) {
  const src = await load(name, true); if (v.dataset.n !== name) { v.src = src; v.dataset.n = name; } v.loop = !!loop; v.pause(); try { v.currentTime = 0; } catch (e) {}
  await new Promise((ok, no) => { if (v.readyState >= 3) return ok(); const t = setTimeout(ok, 4000); v.oncanplay = () => { clearTimeout(t); ok(); }; v.onerror = () => { clearTimeout(t); no(new Error('video')); }; });
}
async function hold(n) {            /* resting picture of a stop: it keeps moving. If its film is missing the still stands in and the film follows */
  poster.src = `img/s${n}.jpg`; if (reduced) { if (front) front.classList.remove('on'); front = null; return; }
  const v = other(), film = HAS('loop' + n) ? 'loop' + n : 'loop18';
  try { await cue(v, film, true); await v.play(); show(v); }
  catch (e) { if (front && !front.loop) { front.classList.remove('on'); front = null; } setTimeout(() => { if (cur === n && !busy && !(front && front.dataset.n === film)) hold(n); }, 2500); }
}
async function fly(name, n) {       /* one flight, then straight into the idle picture */
  const v = other(); await cue(v, name); await v.play(); drift(0); show(v); let said = false; const cs = name.startsWith('go') && STOPS[n].caps || [];
  await new Promise(ok => {
    const nextV = setTimeout(() => cue(other(), 'loop' + n, true).catch(() => {}), 450);
    const tick = () => { if (front !== v) return ok(); const left = v.duration - v.currentTime; cap(left < 1 ? '' : (cs.filter(c => c[0] <= v.currentTime).pop() || [])[1]); if (!said && left < .9) { said = true; words(n); } if (v.ended || left < .03 || wish === 'skip') { clearTimeout(nextV); return ok(); } requestAnimationFrame(tick); }; tick();
  });
  cap(''); wish = null; await hold(n); drift(1); if (!said) words(n);
}

const capEl = $('#cap'); function cap(t) { t = t || ''; if (capEl.dataset.t === t) return; capEl.dataset.t = t; if (t) capEl.textContent = t; capEl.classList.toggle('in', !!t); }

/* ── what if one cause is taken away ── */
let out = 0;
async function cut(i, box) {
  if (busy) return; busy = true; const n = cur, was = out, bs = [...box.querySelectorAll('button')], say = box.querySelector('p'); say.classList.remove('in'); bs.forEach((b, k) => b.classList.toggle('off', k + 1 === i && was !== i));
  try { if (was) { await once('backx' + was); await hold(n); } out = 0; if (was !== i) { await once('gox' + i); out = i; } } catch (e) { out = was === i ? 0 : i; }
  if (cur === n && out) { say.textContent = box.dataset.say.split('|')[out - 1]; say.classList.add('in'); } busy = false;
}
async function once(name) { if (reduced) return; const v = other(); await cue(v, name); await v.play(); show(v); await new Promise(ok => { const t = () => v.ended || v.duration - v.currentTime < .03 || front !== v ? ok() : requestAnimationFrame(t); t(); }); }
function cutBox(d) {
  const o = d.dataset.cut.split(';').map(x => x.split('|')); d.dataset.say = o.map(x => x[1]).join('|'); out = 0;
  o.forEach((x, i) => { const b = document.createElement('button'); b.innerHTML = '<svg viewBox="0 0 24 24"><path d="M6 12h12"/><path class="v" d="M12 6v12"/></svg><span></span>'; b.lastChild.textContent = x[0]; b.onclick = () => cut(i + 1, d); d.append(b); }); d.append(document.createElement('p'));
}

/* ── words ── */
function split(h) { let i = 0; const walk = n => { [...n.childNodes].forEach(c => { if (c.nodeType === 3) { const f = document.createDocumentFragment(); c.textContent.split(/(\s+)/).forEach(w => { if (!w.trim()) return f.append(w); const s = document.createElement('span'), k = document.createElement('i'); s.className = 'w'; k.textContent = w; k.style.setProperty('--i', i++); s.append(k); f.append(s); }); c.replaceWith(f); } else walk(c); }); }; walk(h); }
function words(n, all) {
  const s = STOPS[n]; text.classList.remove('out'); text.style.setProperty('--tw', (s.w || 41) + '%'); text.innerHTML = s.html; step = 0;
  text.querySelectorAll('h1,h2').forEach(split); [...text.children].forEach((e, i) => { if (!/^H/.test(e.tagName)) { e.classList.add('r'); e.style.setProperty('--i', i); } });
  (s.steps || []).forEach(h => { const d = document.createElement('div'); d.className = 'step'; d.innerHTML = h; text.append(d); });
  text.classList.toggle('end', !!s.end); if (s.end) { const b = document.createElement('button'); b.className = 'again r'; b.style.setProperty('--i', 6); b.textContent = 'Сабақты басынан бастау'; b.onclick = again; text.append(b); }
  if (s.start) { const b = document.createElement('button'); b.className = 'go r'; b.style.setProperty('--i', 3); b.disabled = true; b.innerHTML = '<u></u><span>Жүктелуде</span>'; b.onclick = begin; const w = document.createElement('p'); w.className = 's whole r'; w.style.setProperty('--i', 4); text.append(b, w); progress(); }
  text.querySelectorAll('.timer').forEach(timer); text.querySelectorAll('.vote').forEach(vote); text.querySelectorAll('.cut').forEach(cutBox); stage.classList.add('read'); if (all) while (reveal()); fit(); pin(n); hud();
}
function fit() {                    /* big letters for the back row; if a step has more to say than the screen is high, its words shrink just enough */
  text.style.fontSize = ''; if (innerWidth / innerHeight < 1) return; text.classList.add('meas'); let k = 1; const room = stage.clientHeight * (STOPS[cur] && STOPS[cur].start ? .80 : .70);
  for (let i = 0; i < 6 && text.offsetHeight > room; i++) { k *= Math.max(.86, Math.sqrt(room / text.offsetHeight)); text.style.fontSize = k.toFixed(3) + 'em'; } text.classList.remove('meas');
}
addEventListener('resize', () => { if (cur >= 0) fit(); });
function hush() { text.classList.add('out'); stage.classList.remove('read'); marks.querySelectorAll('.mk').forEach(m => m.classList.remove('in')); }
function reveal() { const s = text.querySelectorAll('.step'); if (step >= s.length) return false; s[step++].classList.add('in'); hud(); return true; }
function timer(b) {
  const full = +b.dataset.sec; let left = full, id = 0; const f = t => `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
  b.innerHTML = '<svg viewBox="0 0 36 36"><circle cx="18" cy="18" r="15.9"/><circle cx="18" cy="18" r="15.9"/></svg><span></span>'; const s = b.querySelector('span'), draw = () => { s.textContent = left ? `${id ? '' : 'Жұппен талқылау '}${f(left)}` : 'Уақыт бітті'; b.style.setProperty('--t', left / full * 100); b.classList.toggle('end', !left); }; draw();
  b.onclick = () => { if (!left) { left = full; clearInterval(id); id = 0; } else if (id) { clearInterval(id); id = 0; } else id = setInterval(() => { if (!b.isConnected) return clearInterval(id); left--; if (!left) { clearInterval(id); id = 0; } draw(); }, 1000); draw(); };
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
addEventListener('resize', () => { if (cur >= 0) aim(cur); });
function place() { const W = stage.clientWidth, H = stage.clientHeight, k = Math.max(W / 16, H / 9), w = k * 16, h = k * 9, fx = parseFloat(getComputedStyle(stage).getPropertyValue('--fx')) / 100 || .5; marks.querySelectorAll('.mk').forEach(e => { e.style.left = (W - w) * fx + e.dataset.x * w + 'px'; e.style.top = (H - h) / 2 + e.dataset.y * h + 'px'; }); }
addEventListener('resize', place);

/* ── moving through the lesson ── */
async function go(n) {
  if (n < 0 || n >= STOPS.length || n === cur || busy) return; busy = true; const from = cur, on = from >= 0 && n === from + 1 && HAS('go' + n), back = from >= 0 && n === from - 1 && HAS('back' + from);
  if (!reduced && from >= 0) {      /* the class keeps looking at the living picture until the flight AND the picture after it are both here */
    const l = [on ? `go${n}` : back && blobs['back' + from] ? `back${from}` : null, `loop${n}`].filter(x => x && HAS(x)), slow = setTimeout(() => { need = l; progress(); $('#wait').hidden = false; $('#next').classList.add('load'); }, 350);
    for (let t = 0; t < 4; t++) try { await Promise.all(l.map(x => load(x, true))); break; } catch (e) { await new Promise(r => setTimeout(r, 900)); }
    clearTimeout(slow); need = null; $('#wait').hidden = true; $('#next').classList.remove('load'); wish = null;
  }
  hush(); if (out) { const o = out; out = 0; if (HAS('backx' + o)) try { await once('backx' + o); } catch (e) {} }      /* the removed cause goes back first */
  cur = n; stage.classList.toggle('title', n === 0); stage.classList.toggle('thanks', !!STOPS[n].end); stage.classList.toggle('lift', [10, 17, 18].includes(n)); hud();
  aim(n); if (STOPS[n].sc) stage.style.setProperty('--sc', STOPS[n].sc); else stage.style.removeProperty('--sc');
  try {
    if (reduced) { await hold(n); words(n); }
    else if (on) await fly(`go${n}`, n);
    else if (back && got['back' + from] === 1) await fly(`back${from}`, n);
    else { await hold(n); words(n); }
  } catch (e) { await hold(n); drift(1); words(n); }
  if (n > 1 && HAS('back' + n) && part(MAIN) === 1) load(`back${n}`).catch(() => {}); busy = false; hud();
}
function next() { if (STOPS[cur].end) return; if (busy) { wish = 'skip'; return; } if (reveal()) return; go(cur + 1); }
function prev() { if (busy) return; const s = [...text.querySelectorAll('.step.in')]; if (s.length) { s.pop().classList.remove('in'); step--; hud(); return; } go(cur - 1); }
function begin() { started = Date.now(); $('#clock').hidden = false; go(1); }
function again() {                  /* the next class starts clean: clock, stage times, votes, removed cause */
  if (busy) return; started = 0; stageSec.fill(0); out = 0; for (const k in votes) delete votes[k]; $('#clock').hidden = true; $('#ctime').textContent = '40:00'; $('#cstage').textContent = ''; go(0);
}

/* ── the held camera is never quite still: a slow push and drift, eased out before each flight ── */
let dw = 1, da = 1, d0 = 0; const drift = x => { dw = x; };
if (!reduced) { const mv = $('#view'), f = t => { const k = Math.min(.1, (t - (d0 || t)) / 1000); d0 = t; da += (dw - da) * Math.min(1, k * (dw ? .55 : 3.2)); const s = Math.sin, z = 1.018 + da * (.024 - .022 * Math.cos(t / 7600)), x = da * 9 * s(t / 6100), y = da * 5 * s(t / 4700 + 1); mv.style.transform = `translate3d(calc(var(--px,0px) + ${x.toFixed(2)}px),calc(var(--py,0px) + ${y.toFixed(2)}px),0) scale(${z.toFixed(5)})`; requestAnimationFrame(f); }; requestAnimationFrame(f); }

/* ── bowl map, plan, clock ── */
function pot(el, act) {
  const id = el.id, NS = BOWL; el.innerHTML = `<svg class="pot" viewBox="-8 -8 116 116"><defs>${NS.shards.map((s, i) => `<clipPath id="${id}${i}"><path d="${s.d}"/></clipPath>`).join('')}</defs>${NS.shards.map((s, i) => `<g class="sh" data-i="${i}" style="transform:translate(${((s.c[0] - 50) * .16).toFixed(1)}px,${((s.c[1] - 50) * .16).toFixed(1)}px)"><image href="img/bowl.jpg" x="2" y="2" width="96" height="96" clip-path="url(#${id}${i})"/><path class="ed" d="${s.d}"/></g>`).join('')}${NS.seams.map(s => `<path class="gold" pathLength="100" data-a="${s.a}" data-b="${s.b}" d="${s.d}"/>`).join('')}</svg>`;
}
function hud() {
  const s = STOPS[cur]; if (!s) return; const c = CHAPTERS[s.ch], mended = new Set(STOPS.slice(0, cur + 1).flatMap(x => x.mend === 'all' ? BOWL.shards.map((_, i) => i) : x.mend || []));
  document.querySelectorAll('.sh').forEach(e => { const i = +e.dataset.i; e.classList.toggle('done', cur === 0 || mended.has(i)); e.classList.toggle('now', c.shard === i && !mended.has(i)); });
  document.querySelectorAll('.gold').forEach(e => e.classList.toggle('on', mended.has(+e.dataset.a) && mended.has(+e.dataset.b)));
  $('#chapter').textContent = cur ? c.name : ''; const last = !!(STOPS[cur + 1] || {}).end && step >= text.querySelectorAll('.step').length; $('#next').hidden = !!s.end; $('#clock').style.opacity = s.end ? 0 : ''; $('#next span').textContent = last ? 'Сабақты аяқтау' : 'Алға'; if (s.end) $('#chapter').textContent = ''; $('#prev').disabled = cur <= 0;
  $('#chapters').innerHTML = ''; CHAPTERS.forEach((h, i) => { const li = document.createElement('li'), b = document.createElement('button'); b.innerHTML = '<span></span><span></span>'; b.children[0].textContent = h.name; b.children[1].textContent = h.soon ? 'дайындалуда' : h.min + ' мин'; b.disabled = !!h.soon; if (i === s.ch) b.className = 'here'; b.onclick = () => { plan(false); if (!started) { started = Date.now(); $('#clock').hidden = false; } go(STOPS.findIndex(x => x.ch === i && (i || cur === 0 || !x.start))); }; li.append(b); $('#chapters').append(li); });
}
function plan(on) { $('#plan').hidden = !on; if (on) $('#pclose').focus(); }
setInterval(() => { if (!started || (STOPS[cur] || {}).end) return; const s = STOPS[cur], t = 2400 - Math.floor((Date.now() - started) / 1000), f = x => `${x < 0 ? '+' : ''}${Math.floor(Math.abs(x) / 60)}:${String(Math.abs(x) % 60).padStart(2, '0')}`; $('#ctime').textContent = f(t); if (s) { stageSec[s.ch]++; $('#cstage').textContent = 'кезең ' + f(CHAPTERS[s.ch].min * 60 - stageSec[s.ch]); } }, 1000);

$('#next').onclick = next; $('#prev').onclick = prev; $('#bowl').onclick = () => plan(true); $('#pclose').onclick = () => plan(false);
$('#plan').onclick = e => { if (e.target.id === 'plan') plan(false); };
const full = () => { document.fullscreenElement ? document.exitFullscreen() : (document.documentElement.requestFullscreen || (() => Promise.reject())).call(document.documentElement).catch(() => {}); }; $('#full').onclick = full;
addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey) return; const k = e.key; if (k === 'Escape') return plan(false); if (!$('#plan').hidden) return;
  if (k === 'ArrowRight' || k === 'PageDown' || (k === ' ' && document.activeElement.tagName !== 'BUTTON')) { e.preventDefault(); if (cur === 0) { const b = $('.go'); if (b && !b.disabled) begin(); } else next(); }
  else if (k === 'ArrowLeft' || k === 'PageUp') { e.preventDefault(); prev(); } else if (/^[fFаА]$/.test(k)) full();
});
let sx = null; stage.addEventListener('touchstart', e => sx = e.touches[0].clientX, {passive: true}); stage.addEventListener('touchend', e => { if (sx === null || !started) return; const d = e.changedTouches[0].clientX - sx; sx = null; if (Math.abs(d) > 70) d < 0 ? next() : prev(); });
if (!reduced) stage.addEventListener('pointermove', e => { if (e.pointerType !== 'mouse') return; stage.style.setProperty('--px', (.5 - e.clientX / innerWidth) * 14 + 'px'); stage.style.setProperty('--py', (.5 - e.clientY / innerHeight) * 9 + 'px'); });

MARKS = window.PINS || {}; pot($('#bowl')); pot($('#bigbowl'));
stage.classList.add('title'); cur = 0; hud(); words(0); prefetch().catch(() => {}); hold(0);
}
