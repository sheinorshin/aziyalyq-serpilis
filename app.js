{
const $ = s => document.querySelector(s), stage = $('#stage'), text = $('#text'), marks = $('#marks');
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
let cur = -1, step = 0, busy = false, started = 0, front = null, wish = null, MARKS = {}, stageSec = CHAPTERS.map(() => 0);

/* ── files: each film piece is fetched once and kept as a blob, so nothing stalls mid-flight ── */
const blobs = {}, got = {};
function load(name, high) {
  if (blobs[name]) return blobs[name];
  return blobs[name] = (async () => {
    const r = await fetch(`video/${name}.mp4`, {priority: high ? 'high' : 'low'}); if (!r.ok) throw new Error(name);
    const total = +r.headers.get('content-length') || SIZE[name] || 1, rd = r.body.getReader(), parts = []; let n = 0;
    for (;;) { const {done, value} = await rd.read(); if (done) break; parts.push(value); n += value.length; got[name] = Math.min(1, n / Math.max(total, SIZE[name] || 1)); progress(); }
    got[name] = 1; progress(); return URL.createObjectURL(new Blob(parts, {type: 'video/mp4'}));
  })().catch(e => { delete blobs[name]; throw e; });
}
const SIZE = window.SIZES || {}, FIRST = ['loop0', 'go1', 'loop1'];
function progress() {
  const b = $('.go'); if (!b || started) return; const t = FIRST.reduce((a, k) => a + (SIZE[k] || 1), 0), p = FIRST.reduce((a, k) => a + (got[k] || 0) * (SIZE[k] || 1), 0) / t;
  b.style.setProperty('--p', p); if (p < 1) b.querySelector('span').textContent = `Жүктелуде ${Math.floor(p * 100)}%`; else { b.disabled = false; b.querySelector('span').textContent = 'Сабақты бастау'; }
}
async function prefetch() { for (const n of [...FIRST, ...STOPS.slice(2).flatMap((s, i) => [`go${i + 2}`, `loop${i + 2}`]), 'gox1', 'gox2', 'gox3', 'gox4', 'gox5']) { try { await load(n, n in {loop0: 1, go1: 1}); } catch (e) { unlock(); } } }
function unlock() { const b = $('.go'); if (b && b.disabled) { b.disabled = false; b.style.setProperty('--p', 1); b.querySelector('span').textContent = 'Сабақты бастау'; } }

/* ── picture: two stacked players that hand over to each other ── */
const va = $('#va'), vb = $('#vb'), poster = $('#poster');
const other = () => front === va ? vb : va;
function show(v) { v.style.zIndex = 2; const o = other() === v ? front : other(); if (o) o.style.zIndex = 1; v.classList.add('on'); const old = front; front = v; if (old && old !== v) setTimeout(() => { if (front !== old) { old.classList.remove('on'); old.pause(); } }, 380); }
async function cue(v, name, loop) {
  const url = await load(name, true); if (v.dataset.n !== name) { v.src = url; v.dataset.n = name; } v.loop = !!loop; v.pause(); try { v.currentTime = 0; } catch (e) {}
  await new Promise((ok, no) => { if (v.readyState >= 3) return ok(); const t = setTimeout(ok, 4000); v.oncanplay = () => { clearTimeout(t); ok(); }; v.onerror = () => { clearTimeout(t); no(new Error('video')); }; });
}
async function hold(n) {            /* idle picture of a stop */
  poster.src = `img/s${n}.jpg`; if (reduced) { if (front) front.classList.remove('on'); front = null; return; }
  try { const v = other(); await cue(v, 'loop' + n, true); await v.play(); show(v); } catch (e) { if (front) { front.classList.remove('on'); front = null; } }
}
async function fly(name, n) {       /* one flight, then straight into the idle picture */
  const slow = setTimeout(() => $('#wait').hidden = false, 500), v = other();
  try { await cue(v, name); } finally { clearTimeout(slow); $('#wait').hidden = true; }
  await v.play(); show(v); let said = false; const cs = name.startsWith('go') && STOPS[n].caps || [];
  await new Promise(ok => {
    const nextV = setTimeout(() => cue(other(), 'loop' + n, true).catch(() => {}), 450);
    const tick = () => { if (front !== v) return ok(); const left = v.duration - v.currentTime; cap(left < 1 ? '' : (cs.filter(c => c[0] <= v.currentTime).pop() || [])[1]); if (!said && left < .9) { said = true; words(n); } if (v.ended || left < .03 || wish === 'skip') { clearTimeout(nextV); return ok(); } requestAnimationFrame(tick); }; tick();
  });
  cap(''); wish = null; await hold(n); if (!said) words(n);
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
  if (s.start) { const b = document.createElement('button'); b.className = 'go r'; b.style.setProperty('--i', 3); b.disabled = true; b.innerHTML = '<u></u><span>Жүктелуде</span>'; b.onclick = begin; text.append(b); progress(); }
  text.querySelectorAll('.timer').forEach(timer); text.querySelectorAll('.vote').forEach(vote); text.querySelectorAll('.cut').forEach(cutBox); stage.classList.add('read'); if (all) while (reveal()); pin(n); hud();
}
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
function place() { const W = stage.clientWidth, H = stage.clientHeight, k = Math.max(W / 16, H / 9), w = k * 16, h = k * 9, fx = parseFloat(getComputedStyle(stage).getPropertyValue('--fx')) / 100 || .5; marks.querySelectorAll('.mk').forEach(e => { e.style.left = (W - w) * fx + e.dataset.x * w + 'px'; e.style.top = (H - h) / 2 + e.dataset.y * h + 'px'; }); }
addEventListener('resize', place);

/* ── moving through the lesson ── */
async function go(n) {
  if (n < 0 || n >= STOPS.length || n === cur) return; if (busy) { return; } busy = true; const from = cur; hush(); cur = n; stage.classList.toggle('title', n === 0); stage.classList.toggle('lift', [10, 17, 18].includes(n)); hud();
  stage.style.setProperty('--fx', (innerWidth / innerHeight < 1 ? STOPS[n].fx : 50) + '%');
  try {
    if (reduced) { await hold(n); words(n); }
    else if (from >= 0 && n === from + 1) await fly(`go${n}`, n);
    else if (from >= 0 && n === from - 1 && await ready(`back${from}`)) await fly(`back${from}`, n);
    else { await hold(n); words(n); }
  } catch (e) { await hold(n); words(n); }
  if (n > 1) load(`back${n}`).catch(() => {}); busy = false; hud();
}
const ready = n => Promise.race([load(n, true).then(() => true, () => false), new Promise(r => setTimeout(r, 1500, false))]);
function next() { if (busy) { wish = 'skip'; return; } if (reveal()) return; go(cur + 1); }
function prev() { if (busy) return; const s = [...text.querySelectorAll('.step.in')]; if (s.length) { s.pop().classList.remove('in'); step--; hud(); return; } go(cur - 1); }
function begin() { started = Date.now(); $('#clock').hidden = false; go(1); }

/* ── bowl map, plan, clock ── */
function pot(el, act) {
  const id = el.id, NS = BOWL; el.innerHTML = `<svg class="pot" viewBox="-8 -8 116 116"><defs>${NS.shards.map((s, i) => `<clipPath id="${id}${i}"><path d="${s.d}"/></clipPath>`).join('')}</defs>${NS.shards.map((s, i) => `<g class="sh" data-i="${i}" style="transform:translate(${((s.c[0] - 50) * .16).toFixed(1)}px,${((s.c[1] - 50) * .16).toFixed(1)}px)"><image href="img/bowl.jpg" x="2" y="2" width="96" height="96" clip-path="url(#${id}${i})"/><path class="ed" d="${s.d}"/></g>`).join('')}${NS.seams.map(s => `<path class="gold" pathLength="100" data-a="${s.a}" data-b="${s.b}" d="${s.d}"/>`).join('')}</svg>`;
}
function hud() {
  const s = STOPS[cur]; if (!s) return; const c = CHAPTERS[s.ch], mended = new Set(STOPS.slice(0, cur + 1).flatMap(x => x.mend === 'all' ? BOWL.shards.map((_, i) => i) : x.mend || []));
  document.querySelectorAll('.sh').forEach(e => { const i = +e.dataset.i; e.classList.toggle('done', cur === 0 || mended.has(i)); e.classList.toggle('now', c.shard === i && !mended.has(i)); });
  document.querySelectorAll('.gold').forEach(e => e.classList.toggle('on', mended.has(+e.dataset.a) && mended.has(+e.dataset.b)));
  $('#chapter').textContent = cur ? c.name : ''; const last = cur === STOPS.length - 1 && step >= text.querySelectorAll('.step').length; $('#next').disabled = last; $('#next span').textContent = last ? 'Сабақ аяқталды' : 'Алға'; $('#prev').disabled = cur <= 0;
  $('#chapters').innerHTML = ''; CHAPTERS.forEach((h, i) => { const li = document.createElement('li'), b = document.createElement('button'); b.innerHTML = '<span></span><span></span>'; b.children[0].textContent = h.name; b.children[1].textContent = h.soon ? 'дайындалуда' : h.min + ' мин'; b.disabled = !!h.soon; if (i === s.ch) b.className = 'here'; b.onclick = () => { plan(false); if (!started) { started = Date.now(); $('#clock').hidden = false; } go(STOPS.findIndex(x => x.ch === i && (i || cur === 0 || !x.start))); }; li.append(b); $('#chapters').append(li); });
}
function plan(on) { $('#plan').hidden = !on; if (on) $('#pclose').focus(); }
setInterval(() => { if (!started) return; const s = STOPS[cur], t = 2400 - Math.floor((Date.now() - started) / 1000), f = x => `${x < 0 ? '+' : ''}${Math.floor(Math.abs(x) / 60)}:${String(Math.abs(x) % 60).padStart(2, '0')}`; $('#ctime').textContent = f(t); if (s) { stageSec[s.ch]++; $('#cstage').textContent = 'кезең ' + f(CHAPTERS[s.ch].min * 60 - stageSec[s.ch]); } }, 1000);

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
