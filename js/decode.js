// Fetches a film file and turns its frames into bitmaps. Runs in a worker where allowed, on the page where not.
export function decoder(post) {
  const films = new Map();
  return async m => {
    if (m.load) {
      try {
        const r = await fetch(m.load); if (!r.ok) throw new Error(r.status);
        const { frames } = await r.json();
        films.set(m.name, frames.map(b64 => { const s = atob(b64), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return new Blob([u], { type: 'image/webp' }); }));
        post({ name: m.name, len: frames.length });
      } catch { post({ name: m.name, failed: true }); }
    } else {
      let bmp = null; try { bmp = await createImageBitmap(films.get(m.name)[m.k]); } catch { }
      post({ name: m.name, k: m.k, bmp }, bmp ? [bmp] : []);
    }
  };
}
