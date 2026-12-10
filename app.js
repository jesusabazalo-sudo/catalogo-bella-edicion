// ===================== CONFIG =====================
const CONFIG = {
  whatsappNumber: "51948294214", // cambia aquí si el número es otro (formato: cod. país + número, sin +)
  storeName: "Bella Edición",
  currency: "S/",
};

// ===================== STATE =====================
let PRODUCTS = [];
let cart = JSON.parse(localStorage.getItem("be_cart") || "{}"); // { id: qty }
let activeCategory = "Todos";
let searchTerm = "";
let sortMode = "destacado";

// ===================== INIT =====================
fetch("products.json")
  .then(r => r.json())
  .then(data => {
    PRODUCTS = data;
    buildCategoryNav();
    renderGrid();
    renderCart();
    setTimeout(showPromo, 900);
  });

const pctOff = p => (p.precio_antes > p.precio ? Math.round((1 - p.precio / p.precio_antes) * 100) : 0);

function cardHTML(p) {
  const off = pctOff(p);
  return `
    <div class="card" data-id="${p.id}">
      <div class="card-img-wrap" data-action="open-modal" data-id="${p.id}">
        <div class="badges">
          ${p.disponible===false ? '<span class="badge agotado">Agotado</span>' : ""}
          ${p.nuevo && p.disponible!==false ? '<span class="badge nuevo">Nuevo</span>' : ""}
          ${p.oferta && p.disponible!==false ? '<span class="badge oferta">Oferta</span>' : ""}
          ${p.destacado && p.disponible!==false ? '<span class="badge destacado">Destacado</span>' : ""}
        </div>
        <img src="${p.imagen}" alt="${p.nombre}" loading="lazy" decoding="async">
      </div>
      <div class="card-body">
        <span class="card-brand">${p.marca}</span>
        <span class="card-name">${p.nombre}</span>
        <span class="card-pres">${p.presentacion || ""}</span>
        <div class="price-row">
          <span class="price-before">${CONFIG.currency}${p.precio_antes}</span>
          <span class="price-now">${CONFIG.currency}${p.precio}</span>
          ${off >= 5 ? `<span class="price-off">-${off}%</span>` : ""}
        </div>
        ${p.disponible===false
          ? `<button class="add-btn pedir-btn" data-action="pedir" data-id="${p.id}">Sin stock · Pedir por WhatsApp</button>`
          : `<button class="add-btn" data-action="add" data-id="${p.id}">Agregar a mi lista</button>`}
      </div>
    </div>
  `;
}

function buildCategoryNav() {
  const cats = ["Todos", ...new Set(PRODUCTS.filter(p => p.disponible !== false).map(p => p.categoria_web))];
  if (PRODUCTS.some(p => p.disponible === false)) cats.push("Agotados");
  const nav = document.getElementById("catNav");
  nav.innerHTML = cats.map(c =>
    `<button class="cat-pill${c === "Agotados" ? " cat-agotados" : ""}${c === activeCategory ? " active" : ""}" data-cat="${c}">${c}</button>`
  ).join("");
  nav.querySelectorAll(".cat-pill").forEach(btn => {
    btn.addEventListener("click", () => {
      activeCategory = btn.dataset.cat;
      nav.querySelectorAll(".cat-pill").forEach(b => b.classList.toggle("active", b === btn));
      renderGrid();
    });
  });
}

// ===================== GRID =====================
function getFiltered() {
let list = [...PRODUCTS];
  if (activeCategory === "Agotados") list = list.filter(p => p.disponible === false);
  else {
    // los agotados solo salen en su sección (o al buscarlos por nombre)
    if (!searchTerm.trim()) list = list.filter(p => p.disponible !== false);
    if (activeCategory !== "Todos") list = list.filter(p => p.categoria_web === activeCategory);
  }
  if (searchTerm.trim()) {
    const q = searchTerm.toLowerCase();
    list = list.filter(p =>
      p.nombre.toLowerCase().includes(q) ||
      p.marca.toLowerCase().includes(q) ||
      (p.subcategoria || "").toLowerCase().includes(q)
    );
  }
  switch (sortMode) {
    case "precio-asc": list.sort((a,b) => a.precio - b.precio); break;
    case "precio-desc": list.sort((a,b) => b.precio - a.precio); break;
    case "nombre": list.sort((a,b) => a.nombre.localeCompare(b.nombre)); break;
    default: break; // orden definido en el admin (arrastrando)
  }
  return list;
}

// Vista de inicio: carrusel "Recomendados para ti" + una fila por categoría
function isHome() { return activeCategory === "Todos" && !searchTerm.trim() && sortMode === "destacado"; }
function rowHTML(title, items, cat, extra) {
  if (!items.length) return "";
  return `<section class="row${extra ? " " + extra : ""}">
    <div class="row-head">
      <h2>${title}</h2>
      ${cat ? `<button class="row-more" data-cat="${cat}">Ver todo <span>→</span></button>` : ""}
    </div>
    <div class="row-wrap">
      <button class="row-arrow prev" aria-label="Anterior">‹</button>
      <div class="row-track">${items.map(cardHTML).join("")}</div>
      <button class="row-arrow next" aria-label="Siguiente">›</button>
    </div>
  </section>`;
}
function renderHome() {
  const avail = PRODUCTS.filter(p => p.disponible !== false);
  let reco = avail.filter(p => p.destacado || p.nuevo);
  if (reco.length < 8) reco = reco.concat(avail.filter(p => !reco.includes(p))).slice(0, 8);
  let html = rowHTML("Recomendados para ti", reco.slice(0, 16), "", "row-reco");
  // Compra por marca
  const brands = {};
  const MAIN_BRANDS = ["Natura", "Ésika", "L'Bel", "Cyzone", "Avon"];
  avail.forEach(p => { if (MAIN_BRANDS.includes(p.marca)) brands[p.marca] = (brands[p.marca] || 0) + 1; });
  const bl = MAIN_BRANDS.filter(b => brands[b]).map(b => [b, brands[b]]);
  if (bl.length > 1) html += `<section class="brands"><h2>Compra por marca</h2><div class="brand-list">${
    bl.map(([b, n]) => `<button class="brand-chip" data-brand="${b}"><span class="brand-ini">${b.replace(/[^A-Za-zÁÉÍÓÚÑáéíóúñ]/g, "").slice(0, 2)}</span><span class="brand-nm">${b}</span><small>${n} productos</small></button>`).join("")
  }</div></section>`;
  // Ofertas con mayor descuento
  const deals = avail.filter(p => pctOff(p) >= 20).sort((x, y) => pctOff(y) - pctOff(x)).slice(0, 14);
  html += rowHTML("Ofertas imperdibles", deals, "", "row-deal");
  [...new Set(avail.map(p => p.categoria_web))].forEach(c => {
    html += rowHTML(c, avail.filter(p => p.categoria_web === c), c);
  });
  return html;
}
function selectCategory(c) {
  activeCategory = c;
  document.querySelectorAll("#catNav .cat-pill").forEach(b => b.classList.toggle("active", b.dataset.cat === c));
  renderGrid();
  document.querySelector("main").scrollIntoView({ behavior: "smooth" });
}
document.addEventListener("click", e => {
  const chip = e.target.closest(".brand-chip");
  if (chip) {
    const inp = document.getElementById("searchInput");
    inp.value = chip.dataset.brand; searchTerm = chip.dataset.brand;
    renderGrid(); document.querySelector("main").scrollIntoView({ behavior: "smooth" });
    return;
  }
  const more = e.target.closest(".row-more");
  if (more) { selectCategory(more.dataset.cat); return; }
  const arrow = e.target.closest(".row-arrow");
  if (arrow) {
    const t = arrow.parentElement.querySelector(".row-track");
    t.scrollBy({ left: (arrow.classList.contains("next") ? 1 : -1) * t.clientWidth * 0.85, behavior: "smooth" });
  }
});

function renderGrid() {
  const home = document.getElementById("homeRows") || (() => {
    const d = document.createElement("div"); d.id = "homeRows";
    d.addEventListener("click", handleCardClick);
    document.getElementById("productGrid").before(d); return d;
  })();
  if (isHome()) {
    home.innerHTML = renderHome(); home.hidden = false;
    document.getElementById("productGrid").innerHTML = "";
    document.getElementById("emptyState").hidden = true;
    document.getElementById("resultsCount").textContent = "";
    setupCards();
    setupReveal();
    return;
  }
  home.hidden = true; home.innerHTML = "";
  const list = getFiltered();
  const grid = document.getElementById("productGrid");
  const empty = document.getElementById("emptyState");
  document.getElementById("resultsCount").textContent = `${list.length} producto${list.length === 1 ? "" : "s"}`;

  if (!list.length) {
    grid.innerHTML = "";
    empty.hidden = false;
    return;
  }
  empty.hidden = true;

  grid.innerHTML = list.map(cardHTML).join("");
  setupCards();
  markLoaded(grid);
}

// === ANIMACIÓN DE ENTRADA EN CASCADA ===
function setupCards() {
  if (window._co) window._co.disconnect();
  const cards = document.querySelectorAll('.card');

  window._co = new IntersectionObserver(entries => {
    entries.forEach(e => {
      if (!e.isIntersecting) return;
      const card = e.target;
      card.classList.add('card-in');
      const delay = parseInt(card.style.getPropertyValue('--cd')) || 0;
      setTimeout(() => {
        card.classList.remove('card-in');
        card.classList.add('card-done');
      }, delay + 580);
      window._co.unobserve(card);
    });
  }, { threshold: 0.08, rootMargin: '0px 0px -20px 0px' });

  cards.forEach((card, i) => {
    if (card.closest('.row-track')) { card.classList.add('card-done'); return; }
    // Retardo en cascada: 0ms, 100ms, 200ms, 300ms, luego repite por fila
    card.style.setProperty('--cd', `${(i % 4) * 100}ms`);
    window._co.observe(card);
  });
}

// ===== Animaciones ligeras (solo transform/opacity, sin lag) =====
document.addEventListener("load", e => { if (e.target.tagName === "IMG") e.target.classList.add("ok"); }, true);
function markLoaded(root) { (root || document).querySelectorAll(".card-img-wrap img").forEach(i => { if (i.complete && i.naturalWidth) i.classList.add("ok"); }); }
const revealIO = "IntersectionObserver" in window ? new IntersectionObserver(es => {
  es.forEach(e => { if (e.isIntersecting) { e.target.classList.add("in"); revealIO.unobserve(e.target); } });
}, { rootMargin: "0px 0px -8% 0px", threshold: 0.06 }) : null;
function setupReveal() {
  markLoaded();
  document.querySelectorAll("#homeRows > section:not(.in)").forEach(s => revealIO ? revealIO.observe(s) : s.classList.add("in"));
}

// ===================== EVENTS: grid =====================
function handleCardClick(e) {
  const addBtn = e.target.closest('[data-action="add"]');
  if (addBtn) {
    addToCart(addBtn.dataset.id);
    addBtn.textContent = "Agregado ✓";
    addBtn.classList.add("added");
    setTimeout(() => { addBtn.textContent = "Agregar a mi lista"; addBtn.classList.remove("added"); }, 1100);
    return;
  }
  const pedirBtn = e.target.closest('[data-action="pedir"]');
  if (pedirBtn) { pedirAgotado(pedirBtn.dataset.id); return; }
  const imgWrap = e.target.closest('[data-action="open-modal"]');
  if (imgWrap) openModal(imgWrap.dataset.id);
}
document.getElementById("productGrid").addEventListener("click", handleCardClick);

document.getElementById("searchInput").addEventListener("input", e => {
  searchTerm = e.target.value;
  renderGrid();
});
document.getElementById("sortSelect").addEventListener("change", e => {
  sortMode = e.target.value;
  renderGrid();
});

function pedirAgotado(id) {
  const p = PRODUCTS.find(x => String(x.id) === String(id));
  if (!p) return;
  const text = encodeURIComponent(`Hola! Me interesa ${p.nombre} (${p.marca}), que figura agotado. ¿Me avisan cuando llegue o puedo pedirlo?`);
  window.open(`https://wa.me/${CONFIG.whatsappNumber}?text=${text}`, "_blank");
}

// ===================== CART =====================
function addToCart(id) {
  gusto(id, 3);
  cart[id] = (cart[id] || 0) + 1;
  saveCart();
  renderCart();
  openCart();
}
function changeQty(id, delta) {
  cart[id] = (cart[id] || 0) + delta;
  if (cart[id] <= 0) delete cart[id];
  saveCart();
  renderCart();
}
function removeFromCart(id) {
  delete cart[id];
  saveCart();
  renderCart();
}
function saveCart() { localStorage.setItem("be_cart", JSON.stringify(cart)); }

function renderCart() {
  const ids = Object.keys(cart);
  const count = ids.reduce((s,id) => s + cart[id], 0);
  const cc = document.getElementById("cartCount");
  if (cc.textContent !== String(count)) { cc.classList.remove("bump"); void cc.offsetWidth; cc.classList.add("bump"); }
  cc.textContent = count;

  const itemsWrap = document.getElementById("cartItems");
  const emptyMsg = document.getElementById("cartEmptyMsg");
  const foot = document.getElementById("cartFoot");

  if (!ids.length) {
    itemsWrap.innerHTML = "";
    emptyMsg.hidden = false;
    foot.hidden = true;
    return;
  }
  emptyMsg.hidden = true;
  foot.hidden = false;

  let total = 0;
  itemsWrap.innerHTML = ids.map(id => {
    const p = PRODUCTS.find(x => String(x.id) === String(id));
    if (!p) return "";
    const unit = p.precio;
    total += unit * cart[id];
    return `
      <div class="cart-row">
        <img src="${p.imagen}" alt="${p.nombre}">
        <div class="cart-row-info">
          <div class="cart-row-brand">${p.marca}</div>
          <div class="cart-row-name">${p.nombre}</div>
          <div class="cart-row-price">${CONFIG.currency}${unit} c/u</div>
          <div class="qty-controls">
            <button data-action="dec" data-id="${id}">−</button>
            <span>${cart[id]}</span>
            <button data-action="inc" data-id="${id}">+</button>
          </div>
        </div>
        <button class="remove-row" data-action="remove" data-id="${id}">✕</button>
      </div>`;
  }).join("");

  document.getElementById("cartTotal").textContent = `${CONFIG.currency}${total}`;
}

document.getElementById("cartItems").addEventListener("click", e => {
  const btn = e.target.closest("button");
  if (!btn) return;
  const id = btn.dataset.id;
  if (btn.dataset.action === "inc") changeQty(id, 1);
  if (btn.dataset.action === "dec") changeQty(id, -1);
  if (btn.dataset.action === "remove") removeFromCart(id);
});


document.getElementById("clearCartBtn").addEventListener("click", () => {
  cart = {};
  saveCart();
  renderCart();
});

// ===================== WHATSAPP =====================
document.getElementById("sendWhatsappBtn").addEventListener("click", () => {
  const ids = Object.keys(cart);
  if (!ids.length) return;
  let lines = [`Hola! Quiero consultar por estos productos `];
  let total = 0;
  ids.forEach(id => {
    const p = PRODUCTS.find(x => String(x.id) === String(id));
    if (!p) return;
    const unit = p.precio;
    const sub = unit * cart[id];
    total += sub;
    lines.push(`• ${p.nombre} (${p.marca}) x${cart[id]} — ${CONFIG.currency}${sub}`);
  });
  lines.push(`Total aproximado: ${CONFIG.currency}${total}`);
  lines.push("¿Están disponibles?");
  const text = encodeURIComponent(lines.join("\n"));
  window.open(`https://wa.me/${CONFIG.whatsappNumber}?text=${text}`, "_blank");
});

// ===================== DRAWER OPEN/CLOSE =====================
const cartDrawer = document.getElementById("cartDrawer");
const overlay = document.getElementById("overlay");
function openCart() { cartDrawer.classList.add("open"); overlay.classList.add("show"); }
function closeCart() { cartDrawer.classList.remove("open"); overlay.classList.remove("show"); }
document.getElementById("openCartBtn").addEventListener("click", openCart);
document.getElementById("closeCartBtn").addEventListener("click", closeCart);
overlay.addEventListener("click", () => { closeCart(); closeModal(); });

// ===================== PRODUCT MODAL =====================
const modal = document.getElementById("productModal");
const modalOverlay = document.getElementById("modalOverlay");
function openModal(id) {
  const p = PRODUCTS.find(x => String(x.id) === String(id));
  if (!p) return;
  gusto(id, 1);
  modal.innerHTML = `
    <div class="modal-inner">
      <div class="modal-img"><img src="${p.imagen}" alt="${p.nombre}"></div>
      <div class="modal-info">
        <button class="modal-close" id="modalCloseBtn">✕</button>
        <div class="modal-brand">${p.marca}</div>
        <h3>${p.nombre}</h3>
        <div class="modal-pres">${p.presentacion || ""} · ${p.estado_empaque || ""}</div>
        <p class="modal-desc">${p.descripcion || ""}</p>
        <div class="modal-price-row">
          <span class="price-before">${CONFIG.currency}${p.precio_antes}</span>
          <span class="price-now">${CONFIG.currency}${p.precio}</span>
          ${pctOff(p) >= 5 ? `<span class="price-off">-${pctOff(p)}%</span>` : ""}
        </div>
        ${p.precio_antes > p.precio ? `<div class="modal-save">✦ Ahorras ${CONFIG.currency}${(p.precio_antes - p.precio).toFixed(1).replace(/\.0$/, "")}</div>` : ""}
        ${p.disponible===false
          ? `<button class="add-btn pedir-btn" style="margin-top:16px" data-action="pedir" data-id="${p.id}">Sin stock · Pedir por WhatsApp</button>`
          : `<button class="add-btn" style="margin-top:16px" data-action="add" data-id="${p.id}">Agregar a mi lista</button>`}
      </div>
    </div>`;
  const pb = modal.querySelector('[data-action="pedir"]');
  if (pb) pb.addEventListener("click", () => pedirAgotado(p.id));
  modal.querySelector('[data-action="add"]')?.addEventListener("click", e => {
    addToCart(p.id);
    e.target.textContent = "Agregado ✓";
    e.target.classList.add("added");
  });
  modal.querySelector("#modalCloseBtn").addEventListener("click", closeModal);
  modal.classList.add("open");
  modalOverlay.classList.add("show");
}
function closeModal() {
  modal.classList.remove("open");
  modalOverlay.classList.remove("show");
}
modalOverlay.addEventListener("click", closeModal);

// ===================== ANUNCIO DE OFERTAS (semanal + personalizado) =====================
// Gustos del visitante: se guardan solo en su navegador (categorías y marcas que mira o agrega).
function getGustos() { try { return JSON.parse(localStorage.getItem("be_gustos") || '{"c":{},"m":{}}'); } catch (e) { return { c: {}, m: {} }; } }
function gusto(id, w) {
  const p = PRODUCTS.find(x => String(x.id) === String(id));
  if (!p) return;
  const g = getGustos();
  g.c[p.categoria_web] = (g.c[p.categoria_web] || 0) + w;
  g.m[p.marca] = (g.m[p.marca] || 0) + w;
  localStorage.setItem("be_gustos", JSON.stringify(g));
}
document.addEventListener("click", e => {
  const pill = e.target.closest(".cat-pill, .row-more");
  if (pill && pill.dataset.cat && !/^(Todos|Agotados)$/.test(pill.dataset.cat)) {
    const g = getGustos(); g.c[pill.dataset.cat] = (g.c[pill.dataset.cat] || 0) + 1;
    localStorage.setItem("be_gustos", JSON.stringify(g));
  }
  const chip = e.target.closest(".brand-chip");
  if (chip) { const g = getGustos(); g.m[chip.dataset.brand] = (g.m[chip.dataset.brand] || 0) + 1; localStorage.setItem("be_gustos", JSON.stringify(g)); }
}, true);

// Semana actual (cambia cada lunes, hora de Lima) y un número fijo por visitante
function semanaActual() { return Math.floor((Date.now() - 5 * 3600e3 - 4 * 864e5) / 6048e5); }
function visitante() {
  let v = localStorage.getItem("be_vid");
  if (!v) { v = String(Math.floor(Math.random() * 1e9)); localStorage.setItem("be_vid", v); }
  return +v;
}
function azar(seed) { let t = (seed + 0x6D2B79F5) | 0; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }

function elegirOfertas() {
  const avail = PRODUCTS.filter(p => p.disponible !== false && p.imagen);
  let pool = avail.filter(p => pctOff(p) >= 15);
  if (pool.length < 4) pool = avail;
  const g = getGustos(), sem = semanaActual(), vid = visitante();
  const maxC = Math.max(1, ...Object.values(g.c)), maxM = Math.max(1, ...Object.values(g.m));
  const score = p => pctOff(p) * 0.6
    + ((g.c[p.categoria_web] || 0) / maxC) * 30
    + ((g.m[p.marca] || 0) / maxM) * 18
    + azar(sem * 7919 + vid * 31 + p.id * 104729) * 45;
  const ranked = pool.map(p => [p, score(p)]).sort((x, y) => y[1] - x[1]).map(x => x[0]);
  // evitar 4 de la misma categoría
  const out = [], perCat = {};
  for (const p of ranked) { if ((perCat[p.categoria_web] || 0) < 2) { out.push(p); perCat[p.categoria_web] = (perCat[p.categoria_web] || 0) + 1; } if (out.length === 4) break; }
  return { items: out, personal: Object.keys(g.c).length > 0 };
}

function showPromo() {
  if (sessionStorage.getItem("be_promo") || document.body.classList.contains("pencil-mode")) return;
  const { items, personal } = elegirOfertas();
  if (!items.length) return;
  sessionStorage.setItem("be_promo", "1");
  const hoy = new Date(Date.now() - 5 * 3600e3);
  const faltan = (7 - hoy.getUTCDay()) % 7; // días hasta el domingo
  const vence = faltan === 0 ? "Solo hoy" : faltan === 1 ? "Hasta mañana domingo" : "Válidas hasta el domingo";
  const wrap = document.createElement("div");
  wrap.className = "promo-pop";
  wrap.innerHTML = `
    <div class="promo-bg" data-close></div>
    <div class="promo-card" role="dialog" aria-label="Ofertas de la semana">
      <button class="promo-x" data-close aria-label="Cerrar">✕</button>
      <div class="promo-top">
        <span class="promo-kicker">${personal ? "✦ Elegidas para ti" : "✦ Cyber Bella Edición"}</span>
        <h2>Ofertas de la semana</h2>
        <p>${vence} · cada lunes cambian</p>
      </div>
      <div class="promo-grid">${items.map(p => `
        <div class="promo-item">
          <div class="promo-img" data-open="${p.id}"><img src="${p.imagen}" alt="${p.nombre}"><span class="promo-off">-${pctOff(p)}%</span></div>
          <span class="promo-name">${p.nombre}</span>
          <div class="promo-price"><s>${CONFIG.currency}${p.precio_antes}</s> <b>${CONFIG.currency}${p.precio}</b></div>
          <button class="promo-add" data-add="${p.id}">Lo quiero</button>
        </div>`).join("")}</div>
      <button class="promo-all" data-all>Ver todas las ofertas →</button>
    </div>`;
  document.body.appendChild(wrap);
  requestAnimationFrame(() => wrap.classList.add("in"));
  const close = () => { wrap.classList.remove("in"); setTimeout(() => wrap.remove(), 300); document.removeEventListener("keydown", esc); };
  const esc = e => { if (e.key === "Escape") close(); };
  document.addEventListener("keydown", esc);
  wrap.addEventListener("click", e => {
    if (e.target.closest("[data-close]")) return close();
    const add = e.target.closest("[data-add]");
    if (add) { close(); addToCart(add.dataset.add); return; }
    const op = e.target.closest("[data-open]");
    if (op) { close(); openModal(op.dataset.open); return; }
    if (e.target.closest("[data-all]")) {
      close();
      const d = document.querySelector(".row-deal");
      if (d) d.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  });
}

// ===================== EFECTOS VIVOS (sin lag) =====================
// Inclinación 3D + luz que sigue al cursor en las tarjetas (solo PC con mouse).
(function () {
  if (!matchMedia("(hover:hover) and (pointer:fine)").matches) return;
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  let card = null, raf = 0, ev = null;
  const reset = c => { c.style.transform = ""; c.classList.remove("be-tilt"); };
  document.addEventListener("pointermove", e => {
    const c = e.target.closest && e.target.closest(".card");
    if (card && card !== c) { reset(card); card = null; }
    if (!c || document.body.classList.contains("be-admin-active")) return;
    card = c; ev = e;
    if (raf) return;
    raf = requestAnimationFrame(() => {
      raf = 0;
      if (!card || !ev) return;
      const r = card.getBoundingClientRect();
      const x = (ev.clientX - r.left) / r.width, y = (ev.clientY - r.top) / r.height;
      card.classList.add("be-tilt");
      card.style.setProperty("--mx", (x * 100).toFixed(1) + "%");
      card.style.setProperty("--my", (y * 100).toFixed(1) + "%");
      card.style.transform = `perspective(800px) translateY(-5px) rotateX(${((0.5 - y) * 7).toFixed(2)}deg) rotateY(${((x - 0.5) * 9).toFixed(2)}deg)`;
    });
  }, { passive: true });
  document.addEventListener("pointerleave", () => { if (card) reset(card); card = null; });
})();

// Destellos dorados en los títulos de sección cuando aparecen.
(function () {
  const io = new IntersectionObserver(es => es.forEach(e => {
    if (e.isIntersecting) { e.target.classList.add("be-lit"); io.unobserve(e.target); }
  }), { threshold: 0.4 });
  const watch = () => document.querySelectorAll(".row-head h2:not(.be-w), .brands h2:not(.be-w)").forEach(t => { t.classList.add("be-w"); io.observe(t); });
  new MutationObserver(watch).observe(document.body, { childList: true, subtree: true });
  watch();
})();
