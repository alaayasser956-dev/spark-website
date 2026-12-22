// Plays the ray-traced sets as the page scrolls. Each set is a short run of frames;
// the star cuts the hole you travel through to reach the next one.
import * as sound from './sound.js';
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), ss = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const root = document.documentElement, calm = matchMedia('(prefers-reduced-motion: reduce)'), base = new URL('..', import.meta.url).href;
const portrait = () => innerWidth <= innerHeight;

// name, frame count, [scroll within chapter -> frame], frames worth a high-resolution still, where the star sits when the next set opens
const SETS = [
  { n: 'hero', len: 51, map: [[0, 0], [.12, 0], [.80, 50]], still: { 0: 'hero' }, star: { l: [.501, .512], p: [.464, .476] } },
  { n: 'summit', len: 51, map: [[-.22, 0], [.46, 50]], still: { 50: 'summit' }, star: { l: [.883, .166], p: [.892, .157] }, dark: 1 },
  { n: 'fizz', len: 43, map: [[-.22, 0], [.50, 42]], still: { 42: 'fizz' }, star: { l: [.523, .158], p: [.803, .209] } },
  { n: 'zeros', len: 67, map: [[-.12, 0], [.15, 26], [.29, 26], [.45, 46], [.58, 46], [.74, 66]], still: { 26: 'zeros1', 46: 'zeros2', 66: 'zeros' }, star: { l: [.426, .239], p: [.592, .28] }, dark: 1 },
  { n: 'court', len: 59, map: [[-.20, 0], [.56, 58]], still: { 58: 'court' }, star: { l: [.61, .294], p: [.5, .305] } },
  { n: 'opening', len: 59, map: [[0, 0]], still: { 0: 'opening0', 58: 'opening' } },
];
const CUT = [.76, .80, .80, .87, .82]; // where in each chapter the star starts to open
const HOLD_END = 24;

// ---------- frames: compressed in memory, decoded just ahead of the scroll ----------
class Reel {
  constructor(name, len) { this.name = name; this.len = len; this.src = null; this.img = new Map(); this.busy = new Set(); this.p = null; }
  load() { return this.p ??= fetch(`${base}film/${this.name}.json`).then(r => { if (!r.ok) throw new Error(this.name); return r.json(); }).then(j => { this.src = j.frames; this.len = j.frames.length; }).catch(() => { this.p = null; }); }
  want(i, dir, ahead) { // decode a window, drop the rest
    if (!this.src) return; const lo = i - (dir < 0 ? ahead : 3), hi = i + (dir < 0 ? 3 : ahead);
    for (const [k, b] of this.img) if (k < lo - 4 || k > hi + 4) { b.close(); this.img.delete(k); }
    const q = []; for (let k = Math.max(0, lo); k <= Math.min(this.len - 1, hi); k++) if (!this.img.has(k) && !this.busy.has(k)) q.push(k);
    q.sort((a, b) => Math.abs(a - i) - Math.abs(b - i)).slice(0, Math.max(0, 6 - this.busy.size)).forEach(k => this.decode(k));
  }
  async decode(k) {
    this.busy.add(k); try { const s = atob(this.src[k]), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); const b = await createImageBitmap(new Blob([u], { type: 'image/webp' })); this.img.get(k)?.close(); this.img.set(k, b); dirty = true; } catch { } this.busy.delete(k);
  }
  near(i) { let best = null, d = 1e9; for (const [k, b] of this.img) if (Math.abs(k - i) < d) { d = Math.abs(k - i); best = b; } return best; }
  drop() { for (const b of this.img.values()) b.close(); this.img.clear(); }
}
const stills = new Map();
function still(name) { // high-resolution plate for the moments the film rests
  const key = `${name}_${o}`; let s = stills.get(key); if (!s) { s = new Image(); s.decoding = 'async'; s.src = `${base}still/${key}.webp`; s.decode?.().then(() => { s.ok = true; dirty = true; }, () => { }); stills.set(key, s); } return s.ok ? s : null;
}

let o = portrait() ? 'p' : 'l', reels = SETS.map(s => new Reel(`${s.n}_${o}`, s.len)), spin = new Reel(`turn_${o}`, 36), dirty = true;
const stage = $('#stage'), g = stage.getContext('2d', { alpha: false }), sc = $('#spin'), sg = sc.getContext('2d', { alpha: false });
let W = 0, H = 0, D = 1, tops = [];
const sections = $$('main > section'), copies = $$('[data-show]').map(el => ({ el, sec: sections.indexOf(el.closest('section')), r: el.dataset.show.split(',').map(Number) })), nav = $('.nav'), links = $$('.nav a[data-c]');
function size() {
  const po = portrait() ? 'p' : 'l'; if (po !== o) { o = po; reels.forEach(r => r.drop()); spin.drop(); reels = SETS.map(s => new Reel(`${s.n}_${o}`, s.len)); spin = new Reel(`turn_${o}`, 36); queue(); }
  D = Math.min(devicePixelRatio || 1, 2); W = Math.round(innerWidth * D); H = Math.round(innerHeight * D); stage.width = W; stage.height = H; sc.width = Math.round(sc.clientWidth * D); sc.height = Math.round(sc.clientHeight * D);
  tops = sections.map(s => [s.offsetTop, s.offsetHeight]); dirty = true;
}
async function queue() { const mine = reels; const c = Math.floor(chapter(scrollY)); const order = mine.map((r, i) => [r, i]).sort((a, b) => (Math.abs(a[1] - c) + (a[1] < c ? .5 : 0)) - (Math.abs(b[1] - c) + (b[1] < c ? .5 : 0))); for (const [r] of order) { await r.load(); dirty = true; if (mine !== reels) return; } spin.load().then(() => { dirty = true; }); }
const chapter = y => { let i = 0; while (i < tops.length - 1 && y >= tops[i + 1][0]) i++; return i + clamp((y - tops[i][0]) / tops[i][1], 0, .9999); };
const at = (m, f) => { if (f <= m[0][0]) return m[0][1]; for (let i = 1; i < m.length; i++) if (f <= m[i][0]) { const [a, x] = m[i - 1], [b, y] = m[i]; return x + (y - x) * (f - a) / (b - a); } return m.at(-1)[1]; };

// ---------- drawing ----------
const focus = { l: .5, p: .5 };
function box(iw, ih, w, h) { const k = Math.max(w / iw, h / ih); return [(w - iw * k) * focus[o], (h - ih * k) / 2, iw * k, ih * k]; }
function plate(c, i, frame, dir, w, h, drift) {
  const S = SETS[i], r = reels[i], n = Math.round(frame); r.want(n, dir, 12);
  const [x, y, bw, bh] = box(o === 'l' ? 1440 : 640, o === 'l' ? 810 : 1138, w, h), z = 1.012, dx = drift ? ptr.sx * w * -.005 : 0, dy = drift ? ptr.sy * h * .005 : 0;
  const put = im => c.drawImage(im, x - bw * (z - 1) / 2 + dx, y - bh * (z - 1) / 2 + dy, bw * z, bh * z);
  const key = Object.keys(S.still).find(k => Math.abs(k - frame) < .5), im = r.near(n), hi = key !== undefined && still(S.still[key]);
  if (!im) { const any = hi || still(S.still[Object.keys(S.still)[0]]); if (any) { put(any); return; } c.fillStyle = getComputedStyle(root).getPropertyValue(['--cobalt', '--paper', '--cobalt', '--ball', '--cobalt', '--navy'][i]); c.fillRect(0, 0, w, h); return; }
  c.imageSmoothingQuality = 'high'; S.a = hi ? Math.min(1, (S.a || 0) + .09) : 0; if (S.a < 1) put(im); // ease the sharper plate in over the film frame
  if (hi) { c.globalAlpha = S.a; put(hi); c.globalAlpha = 1; if (S.a < 1) again1 = true; }
}
function starPath(c, x, y, R, waist, rot) { c.beginPath(); for (let i = 0; i < 16; i++) { const a = rot + i * Math.PI / 8, r = R * (i % 2 ? waist : i % 4 ? .84 : 1); c[i ? 'lineTo' : 'moveTo'](x + Math.sin(a) * r, y - Math.cos(a) * r); } c.closePath(); }
let lastF = [], dirF = [], again1 = false;
function draw(t) {
  const c = Math.min(5, Math.floor(t)), f = t - c, frame = i => i === 5 ? cap.frame : at(SETS[i].map, t - i);
  const go = (i, d) => { const fr = frame(i); if (lastF[i] !== undefined && fr !== lastF[i]) dirF[i] = Math.sign(fr - lastF[i]); lastF[i] = fr; plate(g, i, fr, dirF[i] || 1, W, H, d); };
  go(c, true); let dark = !!SETS[c].dark;
  const cut = CUT[c]; if (c < 5 && f > cut) {
    const k = (f - cut) / (1 - cut), q = SETS[c].star[o], [x, y, bw, bh] = box(o === 'l' ? 1440 : 640, o === 'l' ? 810 : 1138, W, H), d = Math.hypot(W, H), e = k * k * (1.6 - .6 * k);
    g.save(); starPath(g, x + q[0] * bw, y + q[1] * bh, d * (.02 + 2.4 * e), .125 + .62 * ss(.25, 1, k), k * .5); g.clip(); go(c + 1, true); g.restore(); if (k > .72) dark = !!SETS[c + 1].dark;
  }
  // keep the sets either side ready, release the rest
  reels.forEach((r, i) => { if (Math.abs(i - t) < 1.4 && i !== c) r.want(Math.round(frame(i)), i > c ? 1 : -1, 6); else if (Math.abs(i - t) > 2.2 && r.img.size) r.drop(); });
  if (c < 5) Object.values(SETS[c + 1].still).slice(0, 1).forEach(still); Object.values(SETS[c].still).forEach(still);
  return [c, dark];
}
function copy(t) {
  for (const { el, sec, r } of copies) { const f = t - sec, a = ss(r[0], r[1], f) * (1 - ss(r[2], r[3], f)), up = f < r[1] ? 1 : -1; el.style.opacity = a.toFixed(3); el.style.transform = calm.matches ? 'none' : `translate3d(0,${((1 - a) * 54 * up).toFixed(1)}px,0)`; el.style.visibility = a < .01 ? 'hidden' : 'visible'; }
}

// ---------- input ----------
const ptr = { x: 0, y: 0, sx: 0, sy: 0 };
addEventListener('pointermove', e => { ptr.x = e.clientX / innerWidth * 2 - 1; ptr.y = 1 - e.clientY / innerHeight * 2; }, { passive: true });
const cap = { hold: false, k: 0, at: -1, frame: 0 }, btn = $('#hold'), arc = $('#hold .f'), openSec = $('#open'), again = $('#again');
const say = on => { openSec.classList.toggle('opened', on); btn.tabIndex = on ? -1 : 0; again.tabIndex = on ? 0 : -1; };
btn.addEventListener('pointerdown', e => { cap.hold = true; e.preventDefault(); btn.focus({ preventScroll: true }); });
for (const x of ['pointerup', 'pointerleave', 'pointercancel', 'blur']) btn.addEventListener(x, () => { cap.hold = false; });
btn.addEventListener('keydown', e => { if (e.key === ' ' || e.key === 'Enter') { cap.hold = true; e.preventDefault(); } });
btn.addEventListener('click', e => { if (e.detail === 0) cap.k = 1; }); btn.addEventListener('contextmenu', e => e.preventDefault());
const recap = () => { cap.at = -1; cap.k = 0; say(false); }; again.addEventListener('click', () => { recap(); btn.focus({ preventScroll: true }); }); say(false);
function capStep(dt) {
  if (cap.at < 0) { cap.k = clamp(cap.k + (cap.hold ? dt / 1.1 : cap.k < 1 ? -dt * 2 : 0)); if (cap.k >= 1) { cap.at = 0; cap.hold = false; say(true); sound.pop(); navigator.vibrate?.(30); if (document.activeElement === btn) setTimeout(() => cap.at >= 0 && again.focus({ preventScroll: true }), 900); } } else cap.at = calm.matches ? 9 : cap.at + dt;
  arc.style.strokeDashoffset = 1 - cap.k; cap.frame = cap.at < 0 ? cap.k * HOLD_END : HOLD_END + (58 - HOLD_END) * (1 - Math.pow(1 - clamp(cap.at / 1.9), 2.2));
}
// turntable
const spinS = { a: 0, v: 0, x: null, seen: false }; sc.addEventListener('pointerdown', e => { spinS.x = e.clientX; sc.setPointerCapture(e.pointerId); });
sc.addEventListener('pointermove', e => { if (spinS.x === null) return; const d = (e.clientX - spinS.x) / Math.min(innerWidth, 900) * 36; spinS.x = e.clientX; spinS.a += d; spinS.v = d; });
for (const x of ['pointerup', 'pointercancel']) sc.addEventListener(x, () => { spinS.x = null; });
sc.addEventListener('keydown', e => { const d = { ArrowRight: 2, ArrowLeft: -2 }[e.key]; if (d) { spinS.a += d; spinS.v = 0; e.preventDefault(); } });
let lastSpin = -1;
function turn(dt) {
  const r = sc.getBoundingClientRect(); if (r.bottom < 0 || r.top > innerHeight) { if (spin.img.size && r.top > innerHeight * 2) spin.drop(); return; }
  if (spinS.x === null) { spinS.a += spinS.v; spinS.v *= Math.exp(-dt * 3.2); if (Math.abs(spinS.v) < .004) spinS.v = 0; if (!calm.matches && spinS.v === 0 && !spinS.seen) spinS.a += dt * 3; } else spinS.seen = true;
  const n = spin.len, i = ((Math.round(spinS.a) % n) + n) % n; if (!spin.src) return; if (!spin.p) spin.load();
  for (let k = 0; k < n && spin.busy.size < 6; k++) { const q = (i + (k % 2 ? 1 : -1) * Math.ceil(k / 2) + n) % n; if (!spin.img.has(q) && !spin.busy.has(q)) spin.decode(q); }
  if (i === lastSpin && !dirty) return; const im = spin.near(i); if (!im) return; lastSpin = i; const [x, y, w, h] = box(im.width, im.height, sc.width, sc.height); sg.imageSmoothingQuality = 'high'; sg.drawImage(im, x, y, w, h); sc.setAttribute('aria-valuenow', Math.round(i / n * 360));
}

// ---------- loop ----------
let cur, last = performance.now(), amb = 0, prev = '';
function tick(now) {
  requestAnimationFrame(tick); const dt = Math.min(now - last, 60) / 1000; last = now; if (document.hidden) return;
  const goal = chapter(scrollY); cur = calm.matches || cur === undefined || Math.abs(goal - cur) > 1.4 ? goal : cur + (goal - cur) * (1 - Math.exp(-dt * 8)); if (Math.abs(goal - cur) < 2e-4) cur = goal;
  const e = 1 - Math.exp(-dt * 5); if (!calm.matches) { ptr.sx += (ptr.x - ptr.sx) * e; ptr.sy += (ptr.y - ptr.sy) * e; } capStep(dt); if (cap.at >= 0 && cur < 4.95) recap(); turn(dt);
  const end = tops.at(-1)[0] + tops.at(-1)[1], past = scrollY + innerHeight * .06 > end; const state = [cur.toFixed(5), cap.frame.toFixed(2), ptr.sx.toFixed(3), ptr.sy.toFixed(3), past].join();
  if (state === prev && !dirty) return; prev = state; dirty = false;
  copy(cur); let c = 5, dark = true; if (scrollY < end) { [c, dark] = draw(cur); } if (past) dark = true; if (again1) dirty = true; again1 = false; nav.classList.toggle('dark', dark); nav.classList.toggle('pill', c === 3 && !past);
  links.forEach(l => +l.dataset.c === Math.floor(cur + .12) && !past ? l.setAttribute('aria-current', 'true') : l.removeAttribute('aria-current'));
  if (now - amb > 120) { amb = now; sound.ambience([0, 0, 1, 2, 2, 3][c]); }
}
$('#sound').addEventListener('click', e => { const on = sound.toggle(); e.currentTarget.setAttribute('aria-pressed', on); $('span', e.currentTarget).textContent = on ? 'Sound on' : 'Sound off'; });
addEventListener('resize', size); document.fonts?.ready.then(size); size(); queue(); requestAnimationFrame(tick);
