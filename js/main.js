// Plays the ray-traced sets as the page scrolls. Each set is a short run of frames;
// the star cuts the hole you travel through to reach the next one.
// To stay smooth: frames decode in a worker, the canvas is drawn at film size and scaled by CSS,
// neighbouring frames are blended while moving, and the sharp plates are plain images that fade in at rest.
import { decoder } from './decode.js';
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), ss = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const calm = matchMedia('(prefers-reduced-motion: reduce)'), base = new URL('..', import.meta.url).href;
const side = () => innerWidth <= innerHeight ? 'p' : 'l', FILM = { l: [1440, 810], p: [640, 1138] };

// name, frame count, [scroll within chapter -> frame], frames that rest on a sharp plate, where the star sits when the next set opens
const SETS = [
  { n: 'hero', len: 51, map: [[0, 0], [.10, 0], [.80, 50]], still: { 0: 'hero' }, star: { l: [.501, .512], p: [.464, .476] }, col: '#2149d6' },
  { n: 'summit', len: 51, map: [[-.22, 0], [.46, 50]], still: { 50: 'summit' }, star: { l: [.883, .166], p: [.892, .157] }, dark: 1, col: '#e6ebfb' },
  { n: 'fizz', len: 43, map: [[-.22, 0], [.50, 42]], still: { 42: 'fizz' }, star: { l: [.51, .378], p: [.803, .209] }, col: '#2149d6' },
  { n: 'zeros', len: 67, map: [[-.12, 0], [.15, 26], [.29, 26], [.45, 46], [.58, 46], [.74, 66]], still: { 26: 'zeros1', 46: 'zeros2', 66: 'zeros' }, star: { l: [.426, .239], p: [.592, .28] }, dark: 1, col: '#f0e81f' },
  { n: 'court', len: 59, map: [[-.20, 0], [.56, 58]], still: { 58: 'court' }, star: { l: [.61, .294], p: [.5, .305] }, col: '#2149d6' },
  { n: 'opening', len: 59, map: [[0, 0]], still: { 0: 'opening0', 58: 'opening' }, col: '#161d4f' },
];
const CUT = [.76, .80, .80, .87, .82]; // where in each chapter the star starts to open
const HOLD_END = 24, LAST = 58;

// ---------- frames ----------
const reelsByName = new Map();
let send, dirty = true;
const answer = m => { const r = reelsByName.get(m.name); if (!r) { m.bmp?.close(); return; } r.got(m); dirty = true; };
const engine = new Promise(ok => {
  const local = () => { if (!send) { const run = decoder(answer); send = m => run(m); ok(); } };
  try { const w = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' }); w.onerror = local; w.onmessage = e => { if (!e.data.ready) return answer(e.data); if (!send) { send = m => w.postMessage(m); ok(); } }; setTimeout(local, 2500); } catch { local(); }
});
class Reel {
  constructor(name, len) { this.name = name; this.len = len; this.ready = false; this.img = new Map(); this.busy = new Set(); this.p = null; reelsByName.set(name, this); }
  load() { return this.p ??= engine.then(() => new Promise(ok => { this.done = ok; send({ load: `${base}film/${this.name}.json`, name: this.name }); })); }
  got(m) {
    if (m.failed) { this.p = null; this.done(); } else if (m.len) { this.len = m.len; this.ready = true; this.done(); }
    else { this.busy.delete(m.k); if (m.bmp) { this.img.get(m.k)?.close(); this.img.set(m.k, m.bmp); } }
  }
  ask(k) { if (this.ready && !this.img.has(k) && !this.busy.has(k) && this.busy.size < 8) { this.busy.add(k); send({ name: this.name, k }); } }
  want(i, dir, ahead) { // the frames about to be needed, plus every eighth one so a fast flick always has something close
    if (!this.ready) return; const lo = Math.max(0, i - (dir < 0 ? ahead : 4)), hi = Math.min(this.len - 1, i + (dir < 0 ? 4 : ahead));
    for (const [k, b] of this.img) if ((k < lo - 5 || k > hi + 5) && k % 8) { b.close(); this.img.delete(k); }
    this.ask(i); this.ask(Math.min(this.len - 1, i + 1)); for (let d = 1; d <= ahead; d++) { const k = i + d * dir; if (k >= lo && k <= hi) this.ask(k); } for (let k = 0; k < this.len; k += 8) this.ask(k);
  }
  near(i) { let best = null, d = 1e9; for (const [k, b] of this.img) if (Math.abs(k - i) < d) { d = Math.abs(k - i); best = b; } return best; }
  drop() { for (const b of this.img.values()) b.close(); this.img.clear(); }
}

// ---------- sharp plates ----------
const plates = $('#plates'), stills = new Map(); let shown = null;
function still(name) {
  const key = `${name}_${o}`; let s = stills.get(key);
  if (!s) { s = new Image(); s.alt = ''; s.decoding = 'async'; s.src = `${base}still/${key}.webp`; s.decode().then(() => { s.ok = true; plates.append(s); dirty = true; }, () => { }); stills.set(key, s); }
  return s.ok ? s : null;
}
function rest(s) { if (s === shown) return; shown?.classList.remove('on'); s?.classList.add('on'); shown = s; }

// ---------- layout ----------
const shop = $('#shop'); let tiles = [], shopEnd = 0;
let o = side(), reels, spin, tops = [], VH = innerHeight, turnTop = 0;
const stage = $('#stage'), wrap = $('#set'), g = stage.getContext('2d', { alpha: false }), sc = $('#spin'), sg = sc.getContext('2d', { alpha: false });
const sections = $$('main > section'), copies = $$('[data-show]').map(el => ({ el, sec: sections.indexOf(el.closest('section')), r: el.dataset.show.split(',').map(Number), a: -1 })), nav = $('.nav'), links = $$('.nav a[data-c]');
function reelsFor() {
  reels?.forEach(r => { r.drop(); reelsByName.delete(r.name); }); if (spin) { spin.drop(); reelsByName.delete(spin.name); }
  reels = SETS.map(s => new Reel(`${s.n}_${o}`, s.len)); spin = new Reel(`turn_${o}`, 36); [stage.width, stage.height] = [sc.width, sc.height] = FILM[o]; rest(null); lastSpin = -1;
}
function size() {
  if (side() !== o || !reels) { o = side(); reelsFor(); VH = innerHeight; measure(); queue(); }
  measure(); dirty = true;
}
function measure() { VH = innerHeight; tops = sections.map(s => [s.offsetTop, s.offsetHeight]); turnTop = $('#turn').offsetTop; tiles = $$('#shop article').map(a => [shop.offsetTop + a.offsetTop, a.offsetLeft]); shopEnd = shop.offsetTop + shop.offsetHeight; }
async function queue() { // nearest chapters first, two at a time
  const mine = reels, left = mine.map((_, i) => i);
  const next = async () => { while (left.length && mine === reels) { const c = chapter(scrollY); left.sort((a, b) => Math.abs(a + .4 - c) - Math.abs(b + .4 - c)); await mine[left.shift()].load(); } };
  await mine[left.splice(left.indexOf(Math.floor(chapter(scrollY))), 1)[0]].load(); await Promise.all([next(), next()]); if (mine === reels) spin.load();
}
const chapter = y => { let i = 0; while (i < tops.length - 1 && y >= tops[i + 1][0]) i++; return i + clamp((y - tops[i][0]) / tops[i][1], 0, .9999); };
const at = (m, f) => { if (f <= m[0][0]) return m[0][1]; for (let i = 1; i < m.length; i++) if (f <= m[i][0]) { const [a, x] = m[i - 1], [b, y] = m[i]; return x + (y - x) * (f - a) / (b - a); } return m.at(-1)[1]; };

// ---------- drawing ----------
let sharp = 6; // 1 blends neighbouring frames evenly (moving); higher settles on one clean frame (still)
const last = [], dir = [], scale = i => (reels[i].len - 1) / (SETS[i].len - 1); // a film may hold more frames than the map counts
function plate(i, frame) {
  const r = reels[i], [w, h] = FILM[o]; if (last[i] !== undefined && Math.abs(frame - last[i]) > 1e-3) dir[i] = Math.sign(frame - last[i]); last[i] = frame;
  const x = scale(i); frame *= x; const n = Math.floor(frame), k = clamp((frame - n - .5) * (x > 1.5 || sharp > 7 ? sharp : sharp * .6) + .5); r.want(n, dir[i] || 1, x > 1.5 ? 24 : 14);
  const a = r.img.get(k < .02 || !r.img.has(n + 1) ? n : k > .98 ? n + 1 : n) || r.near(frame);
  if (!a) { const s = still(Object.values(SETS[i].still)[0]); if (s) g.drawImage(s, 0, 0, w, h); else { g.fillStyle = SETS[i].col; g.fillRect(0, 0, w, h); } return; }
  g.drawImage(a, 0, 0); if (k >= .02 && k <= .98 && r.img.has(n) && r.img.has(n + 1)) { g.globalAlpha = k; g.drawImage(r.img.get(n + 1), 0, 0); g.globalAlpha = 1; }
}
function starPath(x, y, R, waist, rot) { g.beginPath(); for (let i = 0; i < 16; i++) { const a = rot + i * Math.PI / 8, r = R * (i % 2 ? waist : i % 4 ? .84 : 1); g[i ? 'lineTo' : 'moveTo'](x + Math.sin(a) * r, y - Math.cos(a) * r); } g.closePath(); }
function draw(t) {
  const c = Math.min(5, Math.floor(t)), f = t - c, frame = i => i === 5 ? cap.frame : at(SETS[i].map, t - i), fr = frame(c), wiping = c < 5 && f > CUT[c]; let dark = !!SETS[c].dark;
  const key = Object.keys(SETS[c].still).find(k => Math.abs(k - fr) < .3), s = key !== undefined && !wiping ? still(SETS[c].still[key]) : null; rest(s);
  plate(c, fr);
  if (wiping) {
    const [w, h] = FILM[o], k = (f - CUT[c]) / (1 - CUT[c]), q = SETS[c].star[o], e = k * k * (1.6 - .6 * k);
    g.save(); starPath(q[0] * w, q[1] * h, Math.hypot(w, h) * (.02 + 2.4 * e), .125 + .62 * ss(.25, 1, k), k * .5); g.clip(); plate(c + 1, frame(c + 1)); g.restore(); if (k > .72) dark = !!SETS[c + 1].dark;
  }
  reels.forEach((r, i) => { if (i === c || (wiping && i === c + 1)) return; if (Math.abs(i + .5 - t) < 1.3) r.want(Math.floor(frame(i) * scale(i)), i > c ? 1 : -1, 6); else if (Math.abs(i + .5 - t) > 2 && r.img.size) r.drop(); });
  if (c < 5) Object.values(SETS[c + 1].still).forEach(still); Object.values(SETS[c].still).forEach(still);
  return [c, dark];
}
function copy(t) {
  for (const x of copies) { const f = t - x.sec, r = x.r, a = Math.round(ss(r[0], r[1], f) * (1 - ss(r[2], r[3], f)) * 1000) / 1000; if (a === x.a) continue; x.a = a; const st = x.el.style; st.opacity = a; st.transform = calm.matches ? 'none' : `translate3d(0,${((1 - a) * (f < r[1] ? 54 : -54)).toFixed(1)}px,0)`; st.visibility = a < .01 ? 'hidden' : 'visible'; }
}

// ---------- input ----------
const ptr = { x: 0, y: 0, sx: 0, sy: 0 };
if (matchMedia('(hover: hover)').matches) addEventListener('pointermove', e => { ptr.x = e.clientX / innerWidth * 2 - 1; ptr.y = 1 - e.clientY / innerHeight * 2; }, { passive: true });
const cap = { hold: false, k: 0, at: -1, frame: 0, arc: -1 }, btn = $('#hold'), arc = $('#hold .f'), openSec = $('#open'), again = $('#again');
const say = on => { openSec.classList.toggle('opened', on); btn.tabIndex = on ? -1 : 0; again.tabIndex = on ? 0 : -1; };
btn.addEventListener('pointerdown', e => { cap.hold = true; e.preventDefault(); btn.focus({ preventScroll: true }); });
for (const x of ['pointerup', 'pointerleave', 'pointercancel', 'blur']) btn.addEventListener(x, () => { cap.hold = false; });
btn.addEventListener('keydown', e => { if (e.key === ' ' || e.key === 'Enter') { cap.hold = true; e.preventDefault(); } });
btn.addEventListener('click', e => { if (e.detail === 0) cap.k = 1; }); btn.addEventListener('contextmenu', e => e.preventDefault());
const recap = () => { cap.at = -1; cap.k = 0; say(false); }; again.addEventListener('click', () => { recap(); btn.focus({ preventScroll: true }); }); say(false);
function capStep(dt) {
  if (cap.at < 0) { cap.k = clamp(cap.k + (cap.hold ? dt / 1.1 : cap.k < 1 ? -dt * 2 : 0)); if (cap.k >= 1) { cap.at = 0; cap.hold = false; say(true); navigator.vibrate?.(30); if (document.activeElement === btn) setTimeout(() => cap.at >= 0 && again.focus({ preventScroll: true }), 900); } } else cap.at = calm.matches ? 9 : cap.at + dt;
  if (cap.arc !== cap.k) arc.style.strokeDashoffset = 1 - (cap.arc = cap.k);
  cap.frame = cap.at < 0 ? cap.k * HOLD_END : HOLD_END + (LAST - HOLD_END) * (1 - Math.pow(1 - clamp(cap.at / 1.9), 2.2));
}
// turntable
const spinS = { a: 0, v: 0, x: null, seen: false }; let lastSpin = -1; sc.addEventListener('pointerdown', e => { spinS.x = e.clientX; sc.setPointerCapture(e.pointerId); });
sc.addEventListener('pointermove', e => { if (spinS.x === null) return; const d = (e.clientX - spinS.x) / Math.min(innerWidth, 900) * 36; spinS.x = e.clientX; spinS.a += d; spinS.v = d; });
for (const x of ['pointerup', 'pointercancel']) sc.addEventListener(x, () => { spinS.x = null; });
sc.addEventListener('keydown', e => { const d = { ArrowRight: 2, ArrowLeft: -2 }[e.key]; if (d) { spinS.a += d; spinS.v = 0; e.preventDefault(); } });
function turn(dt, y) {
  if (y + VH < turnTop - VH || y > turnTop + VH * 1.2) { if (spin.img.size && y + VH * 3 < turnTop) spin.drop(); return; }
  const n = spin.len; for (let k = 0; k < n; k++) spin.ask((k * 5) % n); if (y + VH < turnTop) return;
  if (spinS.x === null) { spinS.a += spinS.v; spinS.v *= Math.exp(-dt * 3.2); if (Math.abs(spinS.v) < .004) spinS.v = 0; if (!calm.matches && spinS.v === 0 && !spinS.seen) spinS.a += dt * 3; } else spinS.seen = true;
  const i = ((Math.round(spinS.a) % n) + n) % n; if (i === lastSpin && !dirty) return; const im = spin.near(i); if (!im) return; lastSpin = i; sg.drawImage(im, 0, 0); sc.setAttribute('aria-valuenow', Math.round(i / n * 360));
}

// ---------- loop ----------
let cur, vel = 0, prevT = performance.now(), state = '';
function tick(now) {
  requestAnimationFrame(tick); const dt = Math.min(now - prevT, 50) / 1000; prevT = now; if (document.hidden) return;
  const y = scrollY, goal = chapter(y);
  if (calm.matches || cur === undefined || Math.abs(goal - cur) > 1.4) { cur = goal; vel = 0; }
  else for (let i = 0; i < 4; i++) { const h = dt / 4; vel += ((goal - cur) * 196 - vel * 28) * h; cur += vel * h; } // a spring with no bounce: starts and stops gently
  if (Math.abs(goal - cur) < 1e-4 && Math.abs(vel) < 1e-3) { cur = goal; vel = 0; }
  const moving = Math.abs(vel) > .012 || (cap.at >= 0 && cap.at < 1.9) || cap.hold; sharp += ((moving ? 3.2 : 8) - sharp) * (1 - Math.exp(-dt * 9)); if (!moving && sharp > 7.9) sharp = 8;
  if (!calm.matches) { const e = 1 - Math.exp(-dt * 5); ptr.sx += (ptr.x - ptr.sx) * e; ptr.sy += (ptr.y - ptr.sy) * e; const tr = `translate3d(${(-ptr.sx * .4).toFixed(3)}%,${(ptr.sy * .4).toFixed(3)}%,0) scale(1.012)`; if (tr !== wrap.tr) wrap.style.transform = wrap.tr = tr; }
  capStep(dt); if (cap.at >= 0 && cur < 4.95) recap(); turn(dt, y);
  const end = tops.at(-1)[0] + tops.at(-1)[1], past = y + VH * .06 > end, s = `${cur.toFixed(5)},${cap.frame.toFixed(2)},${sharp.toFixed(1)},${past ? Math.round(y) : 0}`;
  if (s === state && !dirty) return; state = s; dirty = false;
  copy(cur); let c = 5, dark = true; if (y < end) [c, dark] = draw(cur); const bar = y + 44, inShop = past && bar > tiles[0][0] && bar < shopEnd, split = inShop && tiles[1][1] > 0; // the nav sits over a blue tile, then a yellow one
  if (past) dark = !(inShop && !split && bar < tiles[1][0]); nav.classList.toggle('split', split); nav.classList.toggle('dark', dark); nav.classList.toggle('pill', c === 3 && !past);
  links.forEach(l => { const on = +l.dataset.c === Math.floor(cur + .12) && !past; if (on !== l.on) { l.on = on; on ? l.setAttribute('aria-current', 'true') : l.removeAttribute('aria-current'); } });
}
addEventListener('resize', size); document.fonts?.ready.then(size); size(); requestAnimationFrame(tick);
