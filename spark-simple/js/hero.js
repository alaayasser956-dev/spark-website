// The opening picture: bottles arrive once their images are decoded, then fizz until paused.
(() => {
  const root = document.documentElement;
  const hero = document.querySelector('.hero');
  const button = hero.querySelector('.hero-pause');
  const still = matchMedia('(prefers-reduced-motion: reduce)');

  Promise.allSettled([...hero.querySelectorAll('.stage img')].map((img) => img.decode()))
    .then(() => root.classList.add('ready'));

  // Bottle profile from label to waterline: [height, half width], both as a share of the canvas.
  const PROFILE = [[0, 0.46], [0.1, 0.45], [0.25, 0.38], [0.4, 0.29], [0.55, 0.23], [0.75, 0.2], [1, 0.17]];
  const halfWidth = (h) => {
    const i = Math.max(1, PROFILE.findIndex(([y]) => y >= h));
    const [y0, w0] = PROFILE[i - 1];
    const [y1, w1] = PROFILE[i];
    return w0 + (w1 - w0) * ((h - y0) / (y1 - y0));
  };
  const bubble = (h) => ({ h, x: Math.random() * 2 - 1, r: 0.006 + 0.012 * Math.random() ** 2, speed: 0.1 + Math.random() * 0.16, phase: Math.random() * 6 });
  const jars = [...hero.querySelectorAll('.fizz')].map((canvas) => ({ canvas, ctx: canvas.getContext('2d'), bubbles: Array.from({ length: 26 }, () => bubble(Math.random())) }));

  const size = () => {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    for (const { canvas } of jars) {
      canvas.width = Math.round(canvas.clientWidth * dpr);
      canvas.height = Math.round(canvas.clientHeight * dpr);
    }
  };
  new ResizeObserver(size).observe(hero);

  let held = false;
  let seen = true;
  let frame = 0;
  let last = 0;

  function draw(now) {
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    for (const jar of jars) {
      const { canvas: { width: w, height: h }, ctx } = jar;
      ctx.clearRect(0, 0, w, h);
      jar.bubbles.forEach((b, i) => {
        b.h += b.speed * dt * (0.6 + b.h);
        if (b.h >= 1) b = jar.bubbles[i] = bubble(0);
        const x = w * (0.5 + b.x * halfWidth(b.h) * 0.86 + Math.sin(now / 500 + b.phase) * 0.006);
        const y = h * (1 - b.h);
        const r = Math.max(b.r * w * (0.8 + b.h * 0.5), 0.8);
        ctx.globalAlpha = Math.min(1, b.h * 6);
        ctx.fillStyle = 'rgb(255 255 255 / 0.55)';
        ctx.beginPath();
        ctx.arc(x, y, r, 0, 7);
        ctx.fill();
        ctx.fillStyle = 'rgb(255 255 255 / 0.95)';
        ctx.beginPath();
        ctx.arc(x - r * 0.3, y - r * 0.3, r * 0.45, 0, 7);
        ctx.fill();
      });
    }
    frame = requestAnimationFrame(draw);
  }

  function sync() {
    const run = seen && !held && !still.matches;
    button.hidden = still.matches;
    hero.classList.toggle('paused', !run);
    hero.classList.toggle('held', held);
    button.setAttribute('aria-label', held ? 'Play animation' : 'Pause animation');
    cancelAnimationFrame(frame);
    if (run) { last = performance.now(); frame = requestAnimationFrame(draw); }
  }

  button.addEventListener('click', () => { held = !held; sync(); });
  still.addEventListener('change', sync);
  new IntersectionObserver(([entry]) => { seen = entry.isIntersecting; sync(); }).observe(hero);
  sync();
})();
