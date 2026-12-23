/* measuring only, never part of the lesson page. ?rounds=2&stay=2&idle=0&burn=0&mouse=0&lv=0 */
{
const Q = new URLSearchParams(location.search), num = (k, d) => +(Q.get(k) ?? d), wait = ms => new Promise(r => setTimeout(r, ms)); if (Q.has('lv')) localStorage.setItem('serpilis-level', Q.get('lv')); else localStorage.removeItem('serpilis-level');
let live = 0, count = 0; const size = {}, mk = URL.createObjectURL, rv = URL.revokeObjectURL; URL.createObjectURL = b => { const u = mk.call(URL, b); size[u] = b.size || 0; live += size[u]; count++; return u; }; URL.revokeObjectURL = u => { if (size[u] != null) { live -= size[u]; count--; delete size[u]; } rv.call(URL, u); };
for (let i = 0; i < num('burn', 0); i++) new Worker(mk.call(URL, new Blob(['for(;;){let x=0;for(let i=0;i<1e7;i++)x+=Math.sqrt(i)}'])));
let cost = 0, frames = 0, gap = 0, last = 0, long = 0, slow = 0; const ch = new MessageChannel(); let t0 = 0; ch.port1.onmessage = () => { const d = performance.now() - t0; cost += d; if (d > 12) slow++; };
const f = t => { if (last) gap = Math.max(gap, t - last); last = t; frames++; t0 = performance.now(); ch.port2.postMessage(0); requestAnimationFrame(f); }; requestAnimationFrame(f);
try { new PerformanceObserver(l => l.getEntries().forEach(e => { long += e.duration; })).observe({type: 'longtask', buffered: false}); } catch (e) {}
const vids = () => [...document.querySelectorAll('video')], q = {a: 0, d: 0, m: new Map()}; const sample = () => vids().forEach(v => { const p = v.getVideoPlaybackQuality(), o = q.m.get(v) || {a: 0, d: 0}; q.a += Math.max(0, p.totalVideoFrames - (p.totalVideoFrames < o.a ? 0 : o.a)); q.d += Math.max(0, p.droppedVideoFrames - (p.droppedVideoFrames < o.d ? 0 : o.d)); q.m.set(v, {a: p.totalVideoFrames, d: p.droppedVideoFrames}); }); setInterval(sample, 200);
const begin = () => { sample(); return {t: performance.now(), cost: (cost = 0), fr: (frames = 0), g: (gap = 0), l: (long = 0), s: (slow = 0), a: (q.a = 0), d: (q.d = 0)}; }, end = b => { sample(); const s = (performance.now() - b.t) / 1000; return {s, cost: cost / s, fps: frames / s, gap, long: long / s, slow: slow / s, vf: q.a / s, drop: q.a ? q.d / q.a * 100 : 0}; };
const out = document.createElement('pre'); out.id = 'perf'; const log = t => { out.textContent += t + '\n'; }; const r = (x, n = 1) => x.toFixed(n);
const show = (n, m) => log(`${n}: ${r(m.s, 0)} s | page work ${r(m.cost)} ms/s | long blocks ${r(m.long)} ms/s | screen ${r(m.fps, 0)} fps, worst gap ${r(m.gap, 0)} ms | film ${r(m.vf)} fps, lost ${r(m.drop)}% | heap ${r((performance.memory || {usedJSHeapSize: 0}).usedJSHeapSize / 1e6)} MB, films in memory ${count} = ${r(live / 1e6)} MB, players with a film ${vids().filter(v => v.getAttribute('src')).length}`);
try { new PerformanceObserver(l => l.getEntries().forEach(e => log(e.name))).observe({type: 'mark'}); } catch (e) {}
const key = k => window.dispatchEvent(new KeyboardEvent('keydown', {key: k, bubbles: true, cancelable: true})), $ = s => document.querySelector(s);
if (num('mouse', 0)) { let a = 0; setInterval(() => { a += .1; $('#stage').dispatchEvent(new PointerEvent('pointermove', {pointerType: 'mouse', clientX: innerWidth * (.5 + .4 * Math.cos(a)), clientY: innerHeight * (.5 + .4 * Math.sin(a)), bubbles: true})); }, 16); }
addEventListener('load', async () => {
  document.body.append(out); log(`${document.title} ${innerWidth}x${innerHeight} x${devicePixelRatio}, ${navigator.hardwareConcurrency} cores, ${navigator.userAgent.replace(/.*(Chrome\S*).*/, '$1')}`);
  for (const [n, c] of [['h264', 'avc1.640029'], ['av1 10 bit', 'av01.0.08M.10']]) try { const d = await navigator.mediaCapabilities.decodingInfo({type: 'file', video: {contentType: `video/mp4; codecs="${c}"`, width: 1920, height: 1080, bitrate: 4e6, framerate: 24}}); log(`${n}: supported ${d.supported}, smooth ${d.smooth}, power efficient ${d.powerEfficient}`); } catch (e) { log(n + ' ' + e); }
  const c0 = performance.now(); while (!/жүктелді/.test($('#whole').textContent) && performance.now() - c0 < 240000) await wait(300); log(`whole lesson loaded after ${r((performance.now() - c0) / 1000, 0)} s`); await wait(2000);
  const quiet = async () => { const t = performance.now(); while (($('#text').classList.contains('out') || $('.go[disabled]')) && performance.now() - t < 40000) await wait(50); };
  for (let k = 1; k <= num('rounds', 1); k++) {
    let w = begin(); await wait(5000); show(`round ${k} title still`, end(w)); $('.go').click(); await wait(300); await quiet(); const S = [], F = begin(); let n = 1;
    while (n < num('to', 20)) { await wait(1300); const b = begin(); await wait(num('stay', 2) * 1000); S.push({n, ...end(b)}); if (n === num('at', 0)) { for (let m = 0; m < num('idle', 0); m += 60) { const w = begin(); await wait(60000); show(`stop ${n}, minute ${m / 60 + 1}`, end(w)); } } if ($('#stage').classList.contains('thanks')) break; let p = 0; const was = $('#text').firstElementChild; while (!$('#text').classList.contains('out') && $('#text').firstElementChild === was && p++ < 12) { key('ArrowRight'); await wait(160); } await quiet(); n++; }
    const m = k => S.reduce((a, x) => a + x[k], 0) / S.length, W = [...S].sort((a, b) => b.cost - a.cost)[0]; show(`round ${k}, mean of ${S.length} still steps (worst: step ${W.n}, ${r(W.cost)} ms/s)`, {s: S.length * num('stay', 2), cost: m('cost'), long: m('long'), fps: m('fps'), gap: Math.max(...S.map(x => x.gap)), vf: m('vf'), drop: m('drop')});
    if ($('.again')) { $('.again').click(); await wait(1500); await quiet(); }
  }
  const s = await navigator.storage.estimate(); log(`on disk ${r(s.usage / 1e6, 0)} MB`); log('FINISHED');
});
}
