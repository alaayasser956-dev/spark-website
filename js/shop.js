// Products, cart and checkout. Everything that changes with the business is in these first lines.
export const PRODUCTS = [
  { id: 'bottle', name: 'One bottle', price: 30, img: 'shop/bottle.webp' },
  { id: 'bundle', name: 'Bundle of 12', price: 360, img: 'shop/bundle.webp' }, // placeholder price: 12 x 30
];
// Where orders go: a WhatsApp number in international form, digits only (Egypt: 20...). While empty, checkout stays closed.
export const ORDER = { whatsapp: '' };

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const KEY = 'spark-cart', MAX = 99, money = n => `${n.toLocaleString('en-EG')} EGP`, find = id => PRODUCTS.find(p => p.id === id);
let cart = {};
try { const c = JSON.parse(localStorage.getItem(KEY)) || {}; for (const p of PRODUCTS) { const n = Math.floor(+c[p.id]); if (n > 0) cart[p.id] = Math.min(n, MAX); } } catch { }
const lines = () => PRODUCTS.filter(p => cart[p.id]).map(p => ({ ...p, qty: cart[p.id], sum: p.price * cart[p.id] }));
const total = () => lines().reduce((a, l) => a + l.sum, 0), count = () => lines().reduce((a, l) => a + l.qty, 0);

const box = $('#cart'), list = $('#lines'), form = $('#details'), live = $('#cart-live');
export function orderText(d) {
  return ['New Spark order', ...lines().map(l => `${l.qty} x ${l.name}: ${money(l.sum)}`), `Items total: ${money(total())}`, '', `Name: ${d.name}`, `Phone: ${d.phone}`, `Area: ${d.area}`, `Address: ${d.address}`, d.note && `Note: ${d.note}`].filter(x => x !== undefined && x !== '' || x === '').join('\n').trim();
}
function set(id, n, focus) {
  n = Math.min(MAX, Math.max(0, n)); if (n) cart[id] = n; else delete cart[id];
  try { localStorage.setItem(KEY, JSON.stringify(cart)); } catch { }
  draw(); live.textContent = `${find(id).name}: ${n}. Items total ${money(total())}.`;
  if (focus) (($(`[data-id="${id}"] [data-d="${focus}"]`, list)) || $('.close', box)).focus();
}
function draw() {
  const c = count(); $$('[data-count]').forEach(e => { e.textContent = c; }); $('#cart-open').setAttribute('aria-label', `Cart, ${c} ${c === 1 ? 'item' : 'items'}`);
  list.replaceChildren(...lines().map(l => {
    const li = document.createElement('li'); li.dataset.id = l.id;
    li.innerHTML = '<img alt="" width="1200" height="1500"><div><strong></strong><span class="sum"></span></div><div class="step"><button type="button" data-d="-1">−</button><output></output><button type="button" data-d="1">+</button></div>';
    $('img', li).src = l.img; $('strong', li).textContent = l.name; $('.sum', li).textContent = money(l.sum); $('output', li).textContent = l.qty;
    const [less, more] = $$('button', li); less.setAttribute('aria-label', l.qty === 1 ? `Remove ${l.name}` : `One less ${l.name}`); more.setAttribute('aria-label', `One more ${l.name}`); more.disabled = l.qty >= MAX;
    for (const b of [less, more]) b.addEventListener('click', () => set(l.id, l.qty + +b.dataset.d, b.dataset.d)); return li;
  }));
  $$('[data-total]').forEach(e => { e.textContent = money(total()); }); box.classList.toggle('empty', !c); if (!c) step('cart');
}
function step(s) { box.dataset.step = s; $('#cart-title').textContent = { cart: 'Your cart', pay: 'Checkout', sent: 'Almost there' }[s]; box.scrollTop = 0; }
const open = () => { step('cart'); if (!box.open) { box.showModal(); document.documentElement.classList.add('locked'); } };
box.addEventListener('close', () => document.documentElement.classList.remove('locked'));
box.addEventListener('click', e => { if (e.target === box) box.close(); });
$('#cart-open').addEventListener('click', open);
$$('[data-close]').forEach(b => b.addEventListener('click', () => box.close()));
$$('[data-add]').forEach(b => { const p = find(b.dataset.add); $(`[data-price="${p.id}"]`).textContent = money(p.price); b.addEventListener('click', () => { set(p.id, (cart[p.id] || 0) + 1); open(); }); });
$('#to-pay').addEventListener('click', () => { step('pay'); (ORDER.whatsapp ? form.elements.name : $('#back')).focus(); });
$('#back').addEventListener('click', () => { step('cart'); $('#to-pay').focus(); });

const shut = !ORDER.whatsapp; $('#shut').hidden = !shut; $('#fields').disabled = shut; $('#send').disabled = shut; $('#send').textContent = shut ? 'Ordering opens soon' : 'Send order on WhatsApp';
function send() {
  const phone = form.elements.phone, ok = /^(\+?20|0)?1[0125]\d{8}$/.test(phone.value.replace(/[\s-]/g, '')); phone.setCustomValidity(ok ? '' : 'Enter an Egyptian mobile number, like 010 1234 5678.');
  if (shut || !count() || !form.reportValidity()) return;
  const url = `https://wa.me/${ORDER.whatsapp}?text=${encodeURIComponent(orderText(Object.fromEntries(new FormData(form))))}`;
  $('#again-link').href = url; window.open(url, '_blank', 'noopener'); step('sent');
}
form.elements.phone.addEventListener('input', e => e.target.setCustomValidity(''));
$('#send').addEventListener('click', send); form.addEventListener('submit', e => { e.preventDefault(); send(); });
form.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('input')) { e.preventDefault(); send(); } });
$('#done').addEventListener('click', () => { cart = {}; try { localStorage.removeItem(KEY); } catch { } form.reset(); draw(); box.close(); });
draw();
