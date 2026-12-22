// Prices are in Egyptian pounds.
const PRODUCTS = {
  single: { name: 'One bottle', price: 30, img: 'img/one.webp' },
  twelve: { name: 'Bundle of 12', price: 360, img: 'img/twelve.webp' },
};

// Where orders go. Fill in one of these to open the shop:
// endpoint: a URL that accepts the order as a JSON POST.
// whatsapp: a number in international format, digits only, such as 201000000000.
const ORDERS = { endpoint: '', whatsapp: '' };

const MAX = 99;
const KEY = 'spark-bag';
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const egp = (n) => `${n.toLocaleString('en-EG')}\u00a0EGP`;

const store = {
  get(area, key) { try { return JSON.parse(window[area].getItem(key)); } catch { return null; } },
  set(area, key, value) { try { window[area].setItem(key, JSON.stringify(value)); } catch { /* storage is off: keep going without it */ } },
};

const bag = {};
const saved = store.get('localStorage', KEY) || {};
for (const id in PRODUCTS) {
  const n = Math.floor(saved[id]);
  if (n > 0) bag[id] = Math.min(n, MAX);
}

const dialog = $('.bag');
const form = $('form', dialog);
const status = $('.status', form);
const submit = $('[type="submit"]', form);
const isOpen = Boolean(ORDERS.endpoint || ORDERS.whatsapp);
$('.shut', form).hidden = isOpen;
if (!isOpen) submit.textContent = 'Ordering opens soon';
const total = () => Object.entries(bag).reduce((sum, [id, n]) => sum + PRODUCTS[id].price * n, 0);

function stepper(name, n, onChange, min = 1) {
  const el = document.createElement('div');
  el.className = 'stepper';
  el.setAttribute('role', 'group');
  el.setAttribute('aria-label', `Quantity, ${name}`);
  el.innerHTML = '<button type="button" aria-label="One less">−</button><output></output><button type="button" aria-label="One more">+</button>';
  const [less, more] = $$('button', el);
  const show = () => { $('output', el).textContent = n; less.disabled = n <= min; more.disabled = n >= MAX; };
  const step = (d) => { n = Math.max(min, Math.min(MAX, n + d)); show(); onChange(n); };
  less.addEventListener('click', () => step(-1));
  more.addEventListener('click', () => step(1));
  show();
  return { el, set(value) { n = value; show(); } };
}

function renderTotals() {
  $('[data-count]').textContent = Object.values(bag).reduce((a, b) => a + b, 0);
  $$('[data-total]').forEach((el) => { el.textContent = egp(total()); });
  $('[data-summary]').replaceChildren(...Object.entries(bag).map(([id, n]) => {
    const li = document.createElement('li');
    li.innerHTML = '<span></span><span></span>';
    li.children[0].textContent = `${n} × ${PRODUCTS[id].name}`;
    li.children[1].textContent = egp(PRODUCTS[id].price * n);
    return li;
  }));
  store.set('localStorage', KEY, bag);
}

function renderBag() {
  const ids = Object.keys(bag);
  const lines = $('[data-lines]');
  lines.replaceChildren(...ids.map((id) => {
    const { name, img, price } = PRODUCTS[id];
    const line = document.createElement('div');
    line.className = 'line';
    line.innerHTML = `<img src="${img}" alt="" width="84" height="104"><span>${name}</span><span class="price"></span>`;
    const cost = $('.price', line);
    cost.textContent = egp(price * bag[id]);
    const qty = stepper(name, bag[id], (n) => { bag[id] = n; cost.textContent = egp(price * n); renderTotals(); });
    const remove = document.createElement('button');
    remove.type = 'button';
    remove.className = 'link';
    remove.textContent = 'Remove';
    remove.setAttribute('aria-label', `Remove ${name}`);
    remove.addEventListener('click', () => { delete bag[id]; renderBag(); $('[data-view="bag"] [data-close-bag]').focus(); });
    line.append(qty.el, remove);
    return line;
  }));
  if (!ids.length) {
    const p = document.createElement('p');
    p.className = 'empty';
    p.textContent = 'Nothing in here yet. Add a bottle or a bundle from the shop.';
    lines.append(p);
  }
  $('[data-to-checkout]').disabled = !ids.length;
  renderTotals();
}

function show(view) {
  $$('[data-view]', dialog).forEach((el) => { el.hidden = el.dataset.view !== view; });
  status.textContent = '';
  submit.disabled = !isOpen;
  dialog.scrollTop = 0;
}

function openBag() {
  renderBag();
  show('bag');
  if (!dialog.open) dialog.showModal();
}

$$('[data-product]').forEach((card) => {
  const id = card.dataset.product;
  const product = PRODUCTS[id];
  $('[data-price]', card).textContent = egp(product.price);
  let n = 1;
  const qty = stepper(product.name, n, (value) => { n = value; });
  const add = document.createElement('button');
  add.type = 'button';
  add.className = 'btn';
  add.textContent = 'Add to bag';
  add.setAttribute('aria-label', `Add to bag, ${product.name}`);
  add.addEventListener('click', () => {
    bag[id] = Math.min(MAX, (bag[id] || 0) + n);
    n = 1;
    qty.set(1);
    openBag();
  });
  $('[data-buy]', card).append(qty.el, add);
});

$('[data-open-bag]').addEventListener('click', openBag);
$$('[data-close-bag]').forEach((el) => el.addEventListener('click', () => dialog.close()));
dialog.addEventListener('click', (e) => { if (e.target === dialog) dialog.close(); });
$('[data-to-bag]').addEventListener('click', openBag);
$('[data-to-checkout]').addEventListener('click', () => { show('checkout'); form.elements.name.focus(); });

// The form survives a reload, for this tab only.
const DRAFT = 'spark-checkout';
const draft = store.get('sessionStorage', DRAFT) || {};
for (const key in draft) if (form.elements[key]) form.elements[key].value = draft[key];
form.addEventListener('input', (e) => {
  store.set('sessionStorage', DRAFT, Object.fromEntries(new FormData(form)));
  if (e.target.hasAttribute('aria-invalid')) check(e.target);
});

const isMobile = (v) => /^(?:\+?20|0020|0)?1[0125]\d{8}$/.test(v.replace(/[\s()-]/g, ''));

function check(field) {
  const value = field.value.trim();
  const ok = value !== '' && (field.name !== 'phone' || isMobile(value));
  if (ok) field.removeAttribute('aria-invalid'); else field.setAttribute('aria-invalid', 'true');
  document.getElementById(`${field.name}-error`).textContent = ok ? '' : field.dataset.error;
  return ok;
}

function orderText({ items, total: sum, customer }) {
  return [
    'New Spark order',
    ...items.map((i) => `${i.quantity} x ${i.name}: ${egp(i.price * i.quantity)}`),
    `Items total: ${egp(sum)}`,
    '',
    `Name: ${customer.name}`,
    `Phone: ${customer.phone}`,
    `Area: ${customer.area}`,
    `Address: ${customer.address}`,
    ...(customer.note ? [`Note: ${customer.note}`] : []),
  ].join('\n');
}

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  if (!isOpen || !Object.keys(bag).length) return;
  const bad = $$('[required]', form).filter((field) => !check(field));
  if (bad.length) { bad[0].focus(); return; }

  const order = {
    items: Object.entries(bag).map(([id, quantity]) => ({ id, name: PRODUCTS[id].name, price: PRODUCTS[id].price, quantity })),
    total: total(),
    currency: 'EGP',
    customer: Object.fromEntries([...new FormData(form)].map(([k, v]) => [k, v.trim()])),
  };

  if (ORDERS.endpoint) {
    submit.disabled = true;
    status.textContent = 'Sending your order…';
    try {
      const res = await fetch(ORDERS.endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(order) });
      if (!res.ok) throw new Error(res.status);
      for (const id in bag) delete bag[id];
      form.reset();
      store.set('sessionStorage', DRAFT, {});
      renderTotals();
      status.textContent = 'Thank you. We have your order.';
    } catch {
      status.textContent = 'Your order did not go through. Your bag is still here, so try again in a minute.';
      submit.disabled = false;
    }
  } else {
    status.textContent = 'WhatsApp is opening with your order written out. Press send there to place it.';
    location.href = `https://wa.me/${ORDERS.whatsapp}?text=${encodeURIComponent(orderText(order))}`;
  }
});

renderBag();
