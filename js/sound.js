// Fizz, waves and the cap, synthesised; nothing plays until the visitor asks.
let ac, bed, bedGain, on = false, nb;
const noise = () => { if (nb) return nb; nb = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return nb; };
const src = loop => { const s = ac.createBufferSource(); s.buffer = noise(); s.loop = loop; return s; };
export function toggle() {
  if (!ac) {
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return false; ac = new C();
    bed = ac.createBiquadFilter(); bed.type = 'bandpass'; bed.frequency.value = 500; bed.Q.value = .5; bedGain = ac.createGain(); bedGain.gain.value = 0; const s = src(true); s.connect(bed).connect(bedGain).connect(ac.destination); s.start();
  }
  on = !on; ac.resume(); if (!on) bedGain.gain.setTargetAtTime(0, ac.currentTime, .2); return on;
}
export function ambience(world) { if (!on) return; const [f, g] = [[900, .018], [240, .06], [1500, .006], [3800, .008]][world]; bed.frequency.setTargetAtTime(f, ac.currentTime, .5); bedGain.gain.setTargetAtTime(g, ac.currentTime, .5); if (world === 1 && Math.random() < .10) blip(); }
function blip() { const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime, f = 500 + Math.random() * 900; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * 2.2, t + .07); g.gain.setValueAtTime(.025, t); g.gain.exponentialRampToValueAtTime(1e-4, t + .09); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + .1); }
export function pop() {
  if (!on) return; const t = ac.currentTime;
  const o = ac.createOscillator(), g = ac.createGain(); o.frequency.setValueAtTime(420, t); o.frequency.exponentialRampToValueAtTime(90, t + .09); g.gain.setValueAtTime(.5, t); g.gain.exponentialRampToValueAtTime(1e-4, t + .14); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + .15);
  const s = src(false), f = ac.createBiquadFilter(), h = ac.createGain(); f.type = 'highpass'; f.frequency.value = 3500; h.gain.setValueAtTime(.32, t + .02); h.gain.exponentialRampToValueAtTime(1e-3, t + 1.8); s.connect(f).connect(h).connect(ac.destination); s.start(t); s.stop(t + 1.9);
}
