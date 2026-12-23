/* Дыбыс. Three layers: the track of a flight (every blow lies on what the film does), the air of the place, quiet music under it.
   The flight leads; the rest steps back for it, settles while a step stays on the screen, and nearly goes when groups work or speak.
   In memory: the place you are in, the music under it, and the next flight. Recordings and their licences: snd/SOURCES.txt */
const SOUND = (() => {
  const LIST = window.SOUNDS || {}, AC = window.AudioContext || window.webkitAudioContext, OFF = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  const mem = {get: k => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} }};
  const AIR = {0: 'room', 1: 'room', 2: 'tokyo', 3: 'tokyo', 4: 'square', 5: 'market', 6: 'field', 7: 'room', 8: 'factory', 9: 'yard', 10: 'room', 11: 'hanok', 12: 'hanok', 13: 'map', s1: 'map', 14: 'march', 15: 'city', 16: 'night', s2: 'river', s3: 'jurong', s4: 'port', s5: 'school', s6: 'river90', 17: 'room', 18: 'room', 19: 'space'};
  const TUNE = {0: 'table', 1: 'table', 17: 'table', 18: 'table', 19: 'end', s1: 'sg', s2: 'sg', s3: 'sg', s4: 'sg', s5: 'sg', s6: 'sg'}, tuneOf = f => TUNE[f] || (+f <= 9 ? 'jp' : 'kr');
  const LOUD = {room: .5, tokyo: .8, map: .8, space: .8, march: 1.1, field: .9}, A0 = .55, M0 = .45;      /* air and music lie about 12 dB under a flight */
  const SCENE = {fly: [0, 0], fresh: [1, 1], calm: [.65, .72], work: [.45, .5], timer: [.3, .36], say: [.25, 0]};
  let ctx = null, main, bg, fx, air = null, tune = null, flight = null, scene = 'fresh', kind = 'look', film = null, broken = false, ticking = false, calm = 0, watch = 0, pos = {}, n = 0;
  let mode = mem.get('serpilis-sound') || 'all', vol = Math.min(1, Math.max(0, +(mem.get('serpilis-volume') || .8))), last = mode === 'off' ? 'all' : mode;

  /* files: once from the net, then from the browser's own store; decoded only when they are about to be heard */
  const url = k => `snd/${k}.m4a?${LIST[k]}`, store = (window.caches ? caches.open('serpilis-snd') : Promise.reject()).catch(() => null), pulls = {}, bufs = {};
  store.then(async c => { if (!c) return; const ok = new Set(Object.keys(LIST).map(k => new URL(url(k), document.baseURI).href)); for (const r of await c.keys()) if (!ok.has(r.url)) c.delete(r); }).catch(() => {});
  const pull = k => pulls[k] = pulls[k] || (async () => {
    const c = await store, u = url(k); try { const h = c && await c.match(u); if (h) return h; } catch (e) {}
    const r = await fetch(u, {priority: 'low'}); if (!r.ok) throw new Error(k); if (c) try { await c.put(u, r.clone()); } catch (e) {} return r;
  })().finally(() => { delete pulls[k]; });
  const all = async () => { if (mode === 'off') return; for (const k of [...Object.keys(LIST).filter(k => /^(go|ui)/.test(k)), ...Object.keys(LIST)]) await pull(k).catch(() => {}); };
  const buf = (k, rate) => LIST[k] ? bufs[k] = bufs[k] || (async () => { const b = await (await pull(k)).clone().arrayBuffer(); return rate && OFF ? new OFF(2, 1, rate).decodeAudioData(b) : ctx.decodeAudioData(b); })().catch(e => { delete bufs[k]; return null; }) : Promise.resolve(null);
  const drop = () => { const live = new Set([air && air.k, tune && tune.k, 'ui_open', 'ui_end', ...ahead]); for (const k in bufs) if (!live.has(k)) delete bufs[k]; };
  let ahead = [];

  /* the desk */
  const to = (p, v, s) => { const t = ctx.currentTime; p.cancelScheduledValues(t); p.setValueAtTime(p.value, t); p.setTargetAtTime(v, t, s / 3); };
  function open() {
    if (!AC || !Object.keys(LIST).length) return; if (ctx) { ctx.resume().catch(() => {}); return; }
    ctx = new AC({latencyHint: 'interactive'}); main = ctx.createGain(); bg = ctx.createGain(); fx = ctx.createGain(); const lid = ctx.createDynamicsCompressor(); lid.threshold.value = -4; lid.knee.value = 3; lid.ratio.value = 12; lid.attack.value = .002; lid.release.value = .12;
    bg.connect(main); fx.connect(main); main.connect(lid); lid.connect(ctx.destination); main.gain.value = mode === 'off' ? 0 : vol * vol * 1.25; bg.gain.value = mode === 'all' ? 1 : 0; ctx.resume().catch(() => {}); buf('ui_open'); buf('ui_end');
  }
  function layer(k, b, at) { const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = b; s.loop = true; s.loopStart = .25; s.loopEnd = b.duration - .25; g.gain.value = 0; s.connect(g); g.connect(bg); const o = .25 + at % (b.duration - .5); s.start(0, o); return {k, s, g, o, t: ctx.currentTime, len: b.duration - .5}; }
  function leave(l, s) { if (!l) return; pos[l.k] = l.o - .25 + ctx.currentTime - l.t; to(l.g.gain, 0, s); l.s.stop(ctx.currentTime + s * 2.2); }
  function levels(s) { if (!ctx) return; const [a, m] = SCENE[scene]; if (air) to(air.g.gain, a * A0 * (LOUD[air.k.slice(3)] || 1), s); if (tune) to(tune.g.gain, broken ? 0 : m * M0, s); }
  function mood(s) { scene = flight && !flight.near ? 'fly' : kind === 'say' ? 'say' : ticking ? 'timer' : kind === 'work' ? 'work' : calm ? 'calm' : 'fresh'; levels(s); }
  async function place(f, fade = 2.6, near) {      /* the air and the music of a picture */
    f = String(f); film = f; if (near && flight) flight.near = 1; if (!ctx || mode !== 'all') return; const my = ++n, ak = 'am_' + AIR[f], mk = 'mu_' + tuneOf(f), [a, m] = await Promise.all([air && air.k === ak ? 0 : buf(ak, 32000), tune && tune.k === mk ? 0 : buf(mk, 32000)]); if (my !== n || !ctx || mode !== 'all') return;
    if (a) { leave(air, 1.6); air = layer(ak, a, Math.random() * 20); } if (m) { leave(tune, 2.2); tune = layer(mk, m, pos[mk] || 0); } mood(fade); drop();
  }
  function arrive(f, stop, next) {           /* a step is on the screen */
    kind = !stop ? 'look' : stop.say ? 'say' : stop.roles || stop.room || stop.board || stop.score || stop.cut ? 'work' : 'look'; calm = 0; clearTimeout(arrive.t); arrive.t = setTimeout(() => { calm = 1; if (ctx) mood(6); }, 11000);
    ahead = [next === undefined ? '' : 'go' + next, ...(stop && stop.cut ? ['gox1', 'gox2', 'gox3', 'gox4', 'gox5'] : []), ...(stop && stop.flags ? ['ui_jp', 'ui_kr', 'ui_sg'] : []), ...(stop && (stop.cities || stop.flags) ? ['ui_city'] : [])].filter(k => LIST[k]); if (!ctx) return; mood(2.6); place(f); if (mode !== 'off') ahead.forEach(k => buf(k)); drop();
  }

  /* flights */
  const ready = k => !ctx || mode === 'off' ? null : Promise.race([buf(k.replace(/^back/, 'go')), new Promise(r => setTimeout(r, 700))]);
  function turned(b, d) { const L = Math.min(b.length, Math.round(d * b.sampleRate)), o = ctx.createBuffer(b.numberOfChannels, L, b.sampleRate); for (let c = 0; c < b.numberOfChannels; c++) { const x = b.getChannelData(c), y = o.getChannelData(c); for (let i = 0; i < L; i++) y[i] = x[L - 1 - i]; } return o; }
  const lag = () => (ctx.outputLatency || ctx.baseLatency || 0);
  function run(b, v, back) {                 /* starts at the very moment of the film the viewer sees */
    const s = ctx.createBufferSource(), g = ctx.createGain(), at = Math.max(0, v.currentTime + lag()); s.buffer = b; g.gain.value = 0; g.gain.setTargetAtTime(back ? .5 : 1, ctx.currentTime, .008); s.connect(g);
    if (back) { const l = ctx.createBiquadFilter(); l.type = 'lowpass'; l.frequency.value = 3800; g.connect(l); l.connect(fx); } else g.connect(fx); if (at < b.duration) s.start(0, at); return {s, g, at, t: ctx.currentTime, b, v, back};
  }
  async function fly(k, v) {
    if (!ctx || mode === 'off') return; const back = k.startsWith('back'), src = v.dataset.n, f = k.replace(/^back/, 'go'); stop(.4); flight = {wait: 1}; const me = flight; mood(.9); let b = await buf(f); if (flight !== me) return; if (!b || v.dataset.n !== src || v.ended) { flight = null; return mood(1.5); }
    if (back) b = turned(b, v.duration); flight = run(b, v, back); let fixes = 0; clearInterval(watch); const mine = () => flight && flight.v === v && v.dataset.n === src;
    watch = setInterval(() => {              /* a film that stumbles takes its sound along */
      if (!mine() || v.ended) return clearInterval(watch); if (v.paused) return; const off = flight.at + ctx.currentTime - flight.t - lag() - v.currentTime; if (Math.abs(off) > .14 && fixes < 6) { fixes++; const o = flight; hushed(o, .05); flight = run(b, v, back); }
    }, 350);
  }
  const hushed = (o, s) => { if (!o || !o.s) return; o.g.gain.cancelScheduledValues(ctx.currentTime); o.g.gain.setTargetAtTime(0, ctx.currentTime, s / 3); try { o.s.stop(ctx.currentTime + s * 2.5); } catch (e) {} };
  function stop(s) { clearInterval(watch); const o = flight; flight = null; if (ctx && o) hushed(o, s); }
  function land(skipped) { if (!ctx || !flight) return; clearInterval(watch); if (skipped || flight.back) hushed(flight, skipped ? .35 : .5); flight = null; mood(2.6); }      /* the last blow rings out by itself while the place fades in */
  async function ui(k, st = 0, g = 1) { if (!ctx || mode === 'off') return; const b = await buf('ui_' + k); if (!b) return; const s = ctx.createBufferSource(), a = ctx.createGain(); s.buffer = b; s.playbackRate.value = 2 ** (st / 12); a.gain.value = g; s.connect(a); a.connect(fx); s.start(); }

  /* the button */
  function set(m) {
    if (m === mode) return; mode = m; if (m !== 'off') last = m; mem.set('serpilis-sound', m); face(); if (!ctx) return; to(main.gain, m === 'off' ? 0 : vol * vol * 1.25, .25); to(bg.gain, m === 'all' ? 1 : 0, .8);
    if (m !== 'all') { n++; leave(air, .6); leave(tune, .6); air = tune = null; drop(); } else if (film !== null) place(film); if (m !== 'off') all();
  }
  const louder = v => { vol = v; mem.set('serpilis-volume', v); if (mode === 'off') set(last); face(); if (ctx) to(main.gain, vol * vol * 1.25, .1); };
  const box = document.querySelector('#vol'), NAMES = {all: 'Барлығы', fx: 'Тек анимация', off: 'Дыбыссыз'}; let bt, sl;
  function face() { if (!box) return; box.classList.toggle('off', mode === 'off'); box.style.setProperty('--v', vol * 100 + '%'); sl.value = vol * 100; const t = mode === 'off' ? 'Дыбысты қосу (M)' : 'Дыбысты өшіру (M)'; bt.title = t; bt.setAttribute('aria-label', t); document.querySelectorAll('#soundq button').forEach(b => b.setAttribute('aria-pressed', b.dataset.m === mode)); }
  if (box && AC && Object.keys(LIST).length) {
    box.hidden = false; bt = box.querySelector('button'); sl = box.querySelector('input'); bt.onclick = () => { set(mode === 'off' ? last : 'off'); box.classList.add('open'); clearTimeout(box.t); box.t = setTimeout(() => box.classList.remove('open'), 4000); }; sl.oninput = () => louder(sl.value / 100); sl.onchange = () => { if (box.mouse) sl.blur(); box.mouse = 0; }; sl.onpointerdown = () => { box.mouse = 1; }; sl.onkeydown = e => { if (/^Arrow/.test(e.key)) e.stopPropagation(); };
    const q = document.querySelector('#soundq'); if (q) { q.hidden = false; for (const m in NAMES) { const b = document.createElement('button'); b.textContent = NAMES[m]; b.dataset.m = m; b.onclick = () => set(m); q.append(b); } } face();
  }
  document.addEventListener('visibilitychange', () => { if (ctx) document.hidden ? ctx.suspend().catch(() => {}) : ctx.resume().catch(() => {}); });
  addEventListener('pagehide', () => { if (ctx) ctx.suspend().catch(() => {}); }); addEventListener('pageshow', e => { if (e.persisted && ctx) ctx.resume().catch(() => {}); });
  return {open, all, first: () => { if (mode !== 'off') ['go1', 'am_room', 'mu_table', 'ui_open', 'ui_end'].filter(k => LIST[k]).forEach(k => pull(k).catch(() => {})); }, place, arrive, ready, fly, land, ui, timer: on => { ticking = on; if (ctx) mood(on ? 3 : 2); }, broken: on => { broken = on; if (ctx) levels(on ? .4 : 3); }, tap: x => main && main.connect(x), ctx: () => ctx, toggle: () => bt && bt.onclick(),
    state: () => ctx && {ctx: ctx.state, mode, scene, air: air && [air.k, +air.g.gain.value.toFixed(3)], tune: tune && [tune.k, +tune.g.gain.value.toFixed(3)], flight: flight && flight.s ? +(flight.at + ctx.currentTime - flight.t - lag() - flight.v.currentTime).toFixed(3) : flight, bufs: Object.keys(bufs)}};
})();
