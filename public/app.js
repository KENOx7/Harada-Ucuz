// Sərfəli Səbət saytı. Bütün data backend API-dən gəlir; səhifələr URL-dəki # hissəsinə görə dəyişir.
// Marketlərdən gələn mətn yalnız textContent ilə yazılır (innerHTML yoxdur).
import { api, el } from "/common.js";

const $ = (id) => document.getElementById(id);
const view = $("view");
const money = (value) => `${Number(value).toFixed(2)} ₼`;
const CHIPS = ["süd", "çay", "yağ", "yoqurt", "pendir", "makaron", "düyü", "çips"];
const PAGE_SIZE = 24;

// Hər marketin öz rəngi var: kartda, qrafikdə və səbətdə eyni rəng onu tanıdır.
const STORE_COLOR = { bravo: "#159947", araz: "#b36b00", bazarstore: "#2b2f36", oba: "#1769d1", neptun: "#b5338a" };
const STORE_MONO = { bravo: "BR", araz: "AR", bazarstore: "BZ", oba: "OB", neptun: "NE" };
const colorOf = (slug) => STORE_COLOR[slug] ?? "#7a8780";
// Marketin öz saytından götürülmüş kiçik loqo (public/logos). Fayl yoxdursa rəngli qısa işarə göstərilir.
const STORE_LOGO = { bazarstore: "bazarstore.png", araz: "araz.png", oba: "oba.ico", neptun: "neptun.png", bravo: "bravo.png" };
const monogram = (slug) => el("i", { className: "mono", style: `background:${colorOf(slug)}`, textContent: STORE_MONO[slug] ?? slug.slice(0, 2).toUpperCase() });
function logo(slug) {
  if (!STORE_LOGO[slug]) return monogram(slug);
  const image = el("img", { src: `/logos/${STORE_LOGO[slug]}`, alt: "", className: "logo-img", width: 24, height: 24 });
  image.onerror = () => image.replaceWith(monogram(slug));
  return image;
}
const dot = (slug) => el("span", { className: "dot", style: `background:${colorOf(slug)}` });

const filters = { q: "", multi: false, category: "" };

// ---------- Təmiz linklər: /mehsul/ad-id, /endirimler, /sebet, /?q=süd ----------
const AZ = { "ə": "e", "ı": "i", "ö": "o", "ü": "u", "ş": "s", "ç": "c", "ğ": "g", "İ": "i" };
const slugOf = (name) =>
  String(name ?? "")
    .replace(/[əıöüşçğİ]/gi, (ch) => AZ[ch] ?? AZ[ch.toLowerCase()] ?? ch)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60)
    .replace(/-+$/, "");
const productPath = (product) => `/mehsul/${[slugOf(product.name), product.id].filter(Boolean).join("-")}`;
const UUID_END = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const idFromSegment = (segment = "") => segment.match(UUID_END)?.[0] ?? segment;
const SPA_PATH = /^\/(mehsul\/[^/]+|endirimler|sebet|giris|profil)?\/?$/;

function catalogUrl() {
  const query = new URLSearchParams();
  if (filters.q) query.set("q", filters.q);
  if (filters.category) query.set("kateqoriya", filters.category);
  if (filters.multi) query.set("coxmarket", "1");
  const text = query.toString();
  return text ? `/?${text}` : "/";
}

function readFilters() {
  const query = new URLSearchParams(location.search);
  filters.q = query.get("q") ?? "";
  filters.category = query.get("kateqoriya") ?? "";
  filters.multi = query.get("coxmarket") === "1";
}

// Səhifəni yenidən yükləmədən keçid: ünvan sətri dəyişir, geri düyməsi işləyir.
function go(path, { replace = false } = {}) {
  if (path !== location.pathname + location.search) history[replace ? "replaceState" : "pushState"](null, "", path);
  onRoute();
}
let categories = []; // [{ slug, name, count }]
let token = localStorage.getItem("userToken");
let basket = null; // { id, items: [{ productId, quantity, product: { name } }] }
let renderId = 0; // köhnə sorğunun cavabı yeni səhifəni pozmasın
let writes = Promise.resolve(); // səbət yazıları növbə ilə gedir
const meta = new Map(); // productId → { id, name }
const seen = new Map(); // productId → kataloqda görünən qiymətlər (Wolt sətirləri üçün)
let storeNames = null;

// ---------- Kiçik köməkçilər ----------

const SVG = "http://www.w3.org/2000/svg";
function svg(tag, attrs = {}, ...children) {
  const node = document.createElementNS(SVG, tag);
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
  node.append(...children.filter(Boolean));
  return node;
}
const ICONS = {
  back: ["M15 18l-6-6 6-6"],
  trash: ["M4 7h16", "M9 7V4h6v3", "M6 7l1 13h10l1-13"],
  external: ["M7 17L17 7", "M8 7h9v9"],
  warn: ["M12 3l10 18H2z", "M12 10v5", "M12 18v.01"],
  check: ["M5 13l4 4L19 7"],
};
const icon = (name, size = 18) =>
  svg(
    "svg",
    { viewBox: "0 0 24 24", width: size, height: size, fill: "none", stroke: "currentColor", "stroke-width": 2, "stroke-linecap": "round", "stroke-linejoin": "round", "aria-hidden": "true" },
    ...ICONS[name].map((d) => svg("path", { d })),
  );

function toast(message) {
  const box = $("toast");
  box.textContent = message;
  box.hidden = false;
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => (box.hidden = true), 2800);
}

// Şəkil yoxdursa (və ya yüklənmirsə) məhsulun satıldığı marketin loqosu solğun (saydam) göstərilir.
function photo(url, className = "img", slug = null) {
  const none = () =>
    slug && STORE_LOGO[slug]
      ? el("div", { className: `${className} nophoto`, title: "Şəkil yoxdur" }, el("img", { src: `/logos/${STORE_LOGO[slug]}`, alt: "", className: "ghost-logo" }))
      : el("div", { className: `${className} nophoto`, textContent: "şəkil yoxdur" });
  if (!url) return none();
  const image = el("img", { src: url, alt: "", loading: "lazy", className });
  image.onerror = () => image.replaceWith(none());
  return image;
}

function formatSize(product) {
  const { packSize: n, packUnit: unit } = product;
  if (!n) return "";
  if (unit === "G") return n >= 1000 ? `${n / 1000} kq` : `${n} q`;
  if (unit === "ML") return n >= 1000 ? `${n / 1000} l` : `${n} ml`;
  return `${n} ədəd`;
}

const MONTHS = ["yanvar", "fevral", "mart", "aprel", "may", "iyun", "iyul", "avqust", "sentyabr", "oktyabr", "noyabr", "dekabr"];
const shortDate = (value) => {
  const d = new Date(value);
  return `${d.getDate()} ${MONTHS[d.getMonth()]}`;
};
const isWolt = (price) => price.channel === "THIRD_PARTY";
const labelOf = (price) => (isWolt(price) ? `${price.store.name} (Wolt)` : price.store.name);

function discount(price) {
  if (!price?.oldPrice) return 0;
  return Math.round((1 - Number(price.price) / Number(price.oldPrice)) * 100);
}

// Wolt qiyməti də müqayisəyə daxildir (Bravo Wolt üzərindən); qiymətlər artıq ucuzdan bahaya sıralanıb.
function pick(prices) {
  const best = prices[0];
  return { best, rest: prices.filter((p) => p !== best) };
}

async function names() {
  if (!storeNames) {
    const stores = await api("/stores").catch(() => []);
    storeNames = new Map((stores.data ?? stores).map((s) => [s.slug, s.name]));
  }
  return storeNames;
}

// ---------- Giriş və səbət ----------

function roleOf(jwt) {
  try {
    return JSON.parse(atob(jwt.split(".")[1].replace(/-/g, "+").replace(/_/g, "/"))).role;
  } catch {
    return null;
  }
}

function setToken(value) {
  token = value;
  basket = null;
  if (value) localStorage.setItem("userToken", value);
  else localStorage.removeItem("userToken");
  syncUi();
}

// Token tələb edən sorğular. Vaxtı bitibsə istifadəçi giriş səhifəsinə göndərilir.
async function authed(path, options = {}) {
  try {
    return await api(path, { ...options, token });
  } catch (err) {
    if (err.status === 401) {
      setToken(null);
      go("/giris");
    }
    throw err;
  }
}

async function loadBasket() {
  if (!token) return null;
  const [first] = await authed("/me/baskets");
  const { id } = first ?? (await authed("/me/baskets", { method: "POST", body: { name: "Səbətim" } }));
  basket = await authed(`/me/baskets/${id}`);
  syncUi();
  return basket;
}

const quantityOf = (productId) => basket?.items.find((i) => i.productId === productId)?.quantity ?? 0;

// Ekran dərhal dəyişir, server arxada yenilənir; alınmasa geri qaytarılır.
async function changeQuantity(product, wanted) {
  if (!token) {
    sessionStorage.setItem("pending", product.id);
    toast("Səbət üçün əvvəlcə daxil ol");
    go("/giris");
    return;
  }
  try {
    if (!basket) await loadBasket();
  } catch (err) {
    toast(err.message);
    return;
  }
  const next = Math.max(0, Math.min(100, wanted));
  const before = structuredClone(basket.items);
  const item = basket.items.find((i) => i.productId === product.id);
  if (!next) basket.items = basket.items.filter((i) => i.productId !== product.id);
  else if (item) item.quantity = next;
  else basket.items.push({ productId: product.id, quantity: next, product: { name: product.name } });
  syncUi(true);

  const path = `/me/baskets/${basket.id}/items/${product.id}`;
  const request = () => (next ? authed(path, { method: "PUT", body: { quantity: next } }) : authed(path, { method: "DELETE" }));
  writes = writes.then(request).catch((err) => {
    basket.items = before;
    syncUi();
    toast(err.message);
  });
  await writes;
}

// Sayğaclar, alt naviqasiya və kartlardakı düymələr eyni vəziyyəti göstərir.
function syncUi(bump = false) {
  const total = basket?.items.length ?? 0;
  for (const badge of document.querySelectorAll("[data-count]")) {
    badge.textContent = total;
    badge.hidden = total === 0;
    if (bump) {
      badge.classList.remove("bump");
      void badge.offsetWidth;
      badge.classList.add("bump");
    }
  }
  $("account").textContent = token ? "Hesab" : "Daxil ol";
  $("tabAccount").textContent = token ? "Hesab" : "Daxil ol";
  for (const box of document.querySelectorAll(".foot[data-pid]")) fillFoot(box);
}

function fillFoot(box) {
  const product = meta.get(box.dataset.pid);
  const quantity = quantityOf(product.id);
  box.replaceChildren(
    quantity
      ? stepper(product, quantity)
      : el("button", { className: "solid", textContent: "Səbətə at", onclick: () => changeQuantity(product, 1) }),
  );
}

function stepper(product, quantity, after) {
  const go = async (n) => {
    await changeQuantity(product, n);
    after?.();
  };
  return el(
    "div",
    { className: "stepper", role: "group", "aria-label": `${product.name}: miqdar` },
    el("button", { textContent: "−", "aria-label": "Azalt", onclick: () => go(quantity - 1) }),
    el("b", { textContent: quantity }),
    el("button", { textContent: "+", "aria-label": "Artır", disabled: quantity >= 100, onclick: () => go(quantity + 1) }),
  );
}

function foot(product) {
  meta.set(product.id, { id: product.id, name: product.name });
  const box = el("div", { className: "foot" });
  box.dataset.pid = product.id;
  fillFoot(box);
  return box;
}

// ---------- Kart ----------

function priceTag(best, big = false, withStore = true) {
  const [whole, cents] = Number(best.price).toFixed(2).split(".");
  return el(
    "div",
    { className: `tag${big ? " big" : ""}` },
    el("div", { className: "price" }, el("span", { className: "num", textContent: `${whole}.${cents}` }), el("span", { className: "cur", textContent: "₼" })),
    el("div", { className: "store" }, best.oldPrice ? el("s", { textContent: money(best.oldPrice) }) : null, withStore ? el("span", { textContent: labelOf(best) }) : null),
  );
}

// Digər marketlər: hər biri ən ucuzdan nə qədər bahadır; zolağın uzunluğu qiymətlə mütənasibdir.
function ladder(best, rest, prices) {
  const top = Number(prices[prices.length - 1].price);
  const rows = rest.slice(0, 2).map((p) => {
    const extra = Number(p.price) - Number(best.price);
    const bar = el("span", { className: "meter" });
    bar.style.width = `${Math.max(25, (Number(p.price) / top) * 100)}%`;
    bar.style.setProperty("--c", colorOf(p.store.slug));
    return el(
      "li",
      {},
      el(
        "span",
        { className: "who" },
        logo(p.store.slug),
        el("span", { className: "who-text" }, el("span", { className: isWolt(p) ? "wolt" : "", textContent: labelOf(p) }), extra > 0.004 ? el("small", { textContent: `${extra.toFixed(2)} ₼ baha` }) : null),
      ),
      el("span", { className: "val", textContent: money(p.price) }),
      bar,
    );
  });
  if (rest.length > 2) rows.push(el("li", { className: "more", textContent: `və daha ${rest.length - 2} market` }));
  return el("ul", { className: "ladder" }, ...rows);
}

// Ən ucuz qiyməti təklif edən BÜTÜN marketlər (bərabərlikdə hamısı) şəklin üstündə göstərilir.
function winners(prices, best) {
  return prices.filter((p) => p.price === best.price);
}

// Üst sətir: ən ucuz market(lər) solda, endirim faizi sağda. Şəklin üstünə düşmür.
const topRow = (list, off) =>
  el(
    "div",
    { className: "top" },
    el("div", { className: `where${list.length > 1 ? " multi" : ""}` }, ...list.slice(0, 3).map((p) => el("span", { className: "where-chip", title: labelOf(p) }, logo(p.store.slug), el("span", { textContent: labelOf(p) })))),
    off >= 1 ? el("span", { className: "badge", textContent: `−${off}%` }) : null,
  );

// Kartdakı sarı rəf etiketi: kiçik başlıq (qiymətin mənası), qiymət, endirim varsa köhnə qiymət.
function cardTag(best, lead, stale = false) {
  const [whole, cents] = Number(best.price).toFixed(2).split(".");
  return el(
    "div",
    { className: `shelf-mini${stale ? " stale" : ""}` },
    el("div", { className: "lead", textContent: lead }),
    el(
      "div",
      { className: "row" },
      el("div", { className: "price" }, el("span", { className: "num", textContent: `${whole}.${cents}` }), el("span", { className: "cur", textContent: "₼" })),
      best.oldPrice ? el("s", { textContent: money(best.oldPrice) }) : null,
    ),
  );
}

function leadText(prices, best, winnersList) {
  const gap = Math.round((1 - Number(best.price) / Number(prices[prices.length - 1].price)) * 100);
  if (winnersList.length > 1) return `${winnersList.length} marketdə eyni qiymət`;
  return gap >= 3 ? `Ən bahadan ${gap}% ucuz` : "Ən ucuz qiymət";
}

// Kartın quruluşu həmişə eynidir: şəkil, ad (2 sətir), etiket, müqayisə sahəsi, düymə.
function compareBlock(prices, best, winnersList, stale = false) {
  const others = prices.filter((p) => !winnersList.includes(p));
  return el(
    "div",
    { className: "compare" },
    others.length ? ladder(best, others, prices) : el("p", { className: "alone", textContent: stale ? "Qiymət yenilənəndə burada görünəcək." : "Başqa marketdə təzə qiymət yoxdur." }),
  );
}

function card(product) {
  seen.set(product.id, product.prices);
  meta.set(product.id, { id: product.id, name: product.name });
  // Təzə qiymət yoxdursa, qiymət yenilənənə qədər son bilinən (köhnə) qiymət tarixi ilə göstərilir.
  const stale = !product.prices.length && (product.lastKnown?.length ?? 0) > 0;
  // Köhnə qiymət endirim kimi göstərilmir: üstü xətli qiymət və −% nişanı yalnız təzə qiymətdə olur.
  const prices = stale ? product.lastKnown.map((p) => ({ ...p, oldPrice: null })) : product.prices;
  const { best } = pick(prices);
  const off = discount(best);
  const top = best ? winners(prices, best) : [];
  return el(
    "article",
    { className: "card" },
    el(
      "a",
      { href: productPath(product), "aria-label": product.name },
      topRow(best ? top : [], off),
      el("div", { className: "media" }, photo(product.imageUrl, "img", best?.store?.slug ?? prices[0]?.store?.slug)),
      el("div", { className: "name", textContent: product.name }),
    ),
    best ? cardTag(best, stale ? `${shortDate(best.observedAt)} tarixli qiymət` : leadText(prices, best, top), stale) : el("div", { className: "tag none", textContent: "Hazırda qiymət yoxdur" }),
    best ? compareBlock(prices, best, top, stale) : el("div", { className: "compare" }),
    foot(product),
  );
}

// Aşağı sürüşdürəndə növbəti səhifə özü gəlir. Düymə ehtiyat üçün qalır.
// Hər yükləmədən sonra yenidən yoxlanır: ekran hələ də boşdursa, növbəti dəstə də gəlir.
function autoLoad(wrap, load) {
  let busy = false;
  const watcher = new IntersectionObserver(
    async ([entry]) => {
      if (!entry.isIntersecting || busy || wrap.hidden || wrap.dataset.stop) return;
      busy = true;
      try {
        await load();
      } finally {
        busy = false;
        watcher.unobserve(wrap);
        if (!wrap.hidden) watcher.observe(wrap);
      }
    },
    { rootMargin: "700px 0px" },
  );
  watcher.observe(wrap);
  return watcher;
}

const skeletons = (n = 8) =>
  Array.from({ length: n }, () =>
    el("div", { className: "card skeleton", "aria-hidden": "true" }, el("i", { className: "s-img" }), el("i", { className: "s-line" }), el("i", { className: "s-line", style: "width:60%" }), el("i", { className: "s-tag" })),
  );

const emptyState = (title, text, action) =>
  el("div", { className: "empty" }, el("h2", { textContent: title }), el("p", { className: "muted", textContent: text }), action ?? null);

// ---------- Kataloq ----------

// Məhsula baxıb geri qayıdanda siyahı və scroll yerində qalır.
const catalog = { key: null, root: null, scrollY: 0 };
let restoreCatalog = false;

async function catalogPage(id) {
  const key = `${filters.q}|${filters.multi}|${filters.category}`;
  if (catalog.key === key && catalog.root) {
    view.replaceChildren(catalog.root);
    syncUi();
    if (restoreCatalog) scrollTo(0, catalog.scrollY);
    restoreCatalog = false;
    return;
  }

  const grid = el("div", { className: "grid" }, ...skeletons());
  const sub = el("span", { className: "sub" });
  const more = el("button", { className: "solid", textContent: "Daha çox göstər" });
  const moreWrap = el("div", { className: "more-wrap" }, more);
  const toggle = el("input", { type: "checkbox", checked: filters.multi });
  toggle.onchange = () => {
    filters.multi = toggle.checked;
    history.replaceState(null, "", catalogUrl());
    render();
  };
  const root = el(
    "div",
    {},
    el(
      "div",
      { className: "head" },
      el("div", {}, el("h2", { className: "title", textContent: filters.q ? `“${filters.q}” üzrə` : filters.category ? categoryName(filters.category) : "Populyar məhsullar" }), sub),
      el("label", { className: "switch" }, toggle, "Yalnız 2+ marketdə olanlar"),
    ),
    grid,
    moreWrap,
  );
  Object.assign(catalog, { key, root });
  view.replaceChildren(root);

  let page = 0;
  let shown = 0;
  const loadPage = async () => {
    const query = new URLSearchParams({ page: page + 1, limit: PAGE_SIZE, sortBy: "popular", order: "desc" });
    if (filters.q) query.set("q", filters.q);
    if (filters.multi) query.set("multiStore", "true");
    if (filters.category) query.set("category", filters.category);
    query.set("priced", "true"); // qiyməti olmayan məhsul göstərilmir; qiymət düşəndə özü görünür
    more.disabled = true;
    more.textContent = "Yüklənir…";
    try {
      const { data, total } = await api(`/products?${query}`);
      if (catalog.root !== root) return;
      if (page === 0) grid.replaceChildren();
      page++;
      shown += data.length;
      grid.append(...data.map(card));
      sub.textContent = total ? `${total} məhsul, ən çox marketdə olanlar birinci` : "";
      moreWrap.hidden = shown >= total;
      more.disabled = false;
      more.textContent = "Daha çox göstər";
      if (!total) {
        root.replaceChildren(
          emptyState("Heç nə tapılmadı", "Daha qısa söz yaz, məsələn “süd” və ya “çay”.", el("button", { textContent: "Axtarışı təmizlə", onclick: () => setSearch("") })),
        );
      }
    } catch (err) {
      if (catalog.root !== root) return;
      catalog.key = null;
      grid.replaceChildren();
      moreWrap.dataset.stop = "1"; // xəta olanda avtomatik təkrar yoxdur
      moreWrap.replaceChildren(
        el("p", { className: "error", textContent: `Məhsullar yüklənmədi: ${err.message}` }),
        el("button", { textContent: "Yenidən yoxla", onclick: render }),
      );
    }
  };
  more.onclick = loadPage;
  await loadPage();
  autoLoad(moreWrap, loadPage);
}

// ---------- Endirimlər ----------

async function dealsPage(id) {
  const grid = el("div", { className: "grid" }, ...skeletons(6));
  const sub = el("span", { className: "sub" });
  const more = el("button", { className: "solid", textContent: "Daha çox göstər" });
  const moreWrap = el("div", { className: "more-wrap" }, more);
  view.replaceChildren(el("div", { className: "head" }, el("div", {}, el("h2", { className: "title", textContent: "Endirimlər" }), sub)), grid, moreWrap);

  let page = 0;
  let shown = 0;
  const loadPage = async () => {
    more.disabled = true;
    more.textContent = "Yüklənir…";
    const { data, total } = await api(`/deals?limit=${PAGE_SIZE}&page=${page + 1}`);
    if (id !== renderId) return;
    if (page === 0) grid.replaceChildren();
    page++;
    shown += data.length;
    grid.append(...data.map(dealCard));
    sub.textContent = total ? `${total} endirimli təklif, ən təzələri birinci` : "";
    moreWrap.hidden = shown >= total;
    more.disabled = false;
    more.textContent = "Daha çox göstər";
    if (!total) grid.replaceWith(emptyState("Hazırda endirim yoxdur", "Qiymətlər yenilənəndə burada görünəcək."));
  };
  const safeLoad = () => loadPage().catch((err) => {
    more.disabled = false;
    more.textContent = "Daha çox göstər";
    toast(err.message);
  });
  more.onclick = safeLoad;
  await safeLoad();
  autoLoad(moreWrap, safeLoad);
}

function dealCard(deal) {
  const product = { id: deal.product.id, name: deal.product.name };
  const off = discount(deal);
  return el(
    "article",
    { className: "card" },
    el(
      "a",
      { href: productPath(product), "aria-label": product.name },
      topRow([{ store: deal.store, channel: "WEB" }], off),
      el("div", { className: "media" }, photo(deal.imageUrl, "img", deal.store?.slug)),
      el("div", { className: "name", textContent: product.name }),
    ),
    cardTag({ price: deal.price, oldPrice: deal.oldPrice }, `${money(Number(deal.oldPrice) - Number(deal.price))} ucuz`),
    el("div", { className: "compare" }),
    foot(product),
  );
}

// ---------- Məhsul səhifəsi ----------

function storeRow(price, { best, dim, note }) {
  const bar = el("div", { className: "who" }, logo(price.store.slug), el("div", {}, el("span", { textContent: labelOf(price) }), note ? el("small", { textContent: note }) : null));
  return el(
    "div",
    { className: `srow${best ? " best" : ""}${dim ? " dim" : ""}` },
    bar,
    el("span", { className: "p" }, price.oldPrice ? el("s", { textContent: money(price.oldPrice) }) : null, money(price.price)),
    el("a", { className: "go", href: price.sourceUrl, target: "_blank", rel: "noopener", "aria-label": `${price.store.name} saytında aç` }, icon("external")),
  );
}

// Tarixçə: hər market öz rəngində bir xətt. Eyni anda eyni market üçün ən aşağı qiymət götürülür.
function niceStep(range) {
  const raw = range / 4;
  const pow = 10 ** Math.floor(Math.log10(raw));
  const f = raw / pow;
  return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * pow;
}

// Qiymət tarixçəsi: pilləli xətt (qiymət dəyişənə qədər sabitdir), hər marketin son qiyməti sağda etiketlə,
// üstünə gələndə həmin günün bütün qiymətləri.
function historyChart(rows, nameOf) {
  const byStore = new Map();
  for (const r of rows) {
    const t = new Date(r.observedAt).getTime();
    const points = byStore.get(r.store) ?? new Map();
    const v = Number(r.price);
    points.set(t, Math.min(points.get(t) ?? v, v));
    byStore.set(r.store, points);
  }
  const series = [...byStore].map(([slug, points]) => ({ slug, points: [...points].sort((a, b) => a[0] - b[0]) }));
  const all = series.flatMap((s) => s.points);
  const times = new Set(all.map((p) => p[0]));
  if (times.size < 2) return null;
  for (const s of series) s.last = s.points[s.points.length - 1][1];

  const W = 720, H = 300, L = 50, R = 70, T = 18, B = 36;
  const t0 = Math.min(...times);
  const t1 = Math.max(Math.max(...times), Date.now());
  const vals = all.map((p) => p[1]);
  const step = niceStep(Math.max(Math.max(...vals) - Math.min(...vals), 0.2));
  const lo = Math.max(0, Math.floor((Math.min(...vals) - step * 0.3) / step) * step);
  const hi = Math.ceil((Math.max(...vals) + step * 0.3) / step) * step;
  const x = (t) => L + ((t - t0) / (t1 - t0)) * (W - L - R);
  const y = (v) => T + (1 - (v - lo) / (hi - lo)) * (H - T - B);
  const parts = [];

  for (let v = lo; v <= hi + step / 100; v += step) {
    parts.push(
      svg("line", { x1: L, x2: W - R, y1: y(v), y2: y(v), stroke: "#e3eae5", "stroke-width": 1 }),
      svg("text", { x: L - 10, y: y(v) + 4, "text-anchor": "end" }, document.createTextNode(v.toFixed(2))),
    );
  }

  // Tarix oxu: günlərlə, 6-dan çox yazı olmasın.
  const DAY = 86400000;
  const days = Math.max(1, Math.round((t1 - t0) / DAY));
  const dayStep = [1, 2, 3, 7, 14, 30].find((d) => days / d <= 6) ?? 30;
  const first = new Date(t0);
  first.setHours(0, 0, 0, 0);
  for (let t = first.getTime(); t <= t1; t += dayStep * DAY) {
    if (t < t0 - DAY / 2) continue;
    const px = Math.min(Math.max(x(t), L), W - R);
    parts.push(
      svg("line", { x1: px, x2: px, y1: H - B, y2: H - B + 5, stroke: "#c3cfc7" }),
      svg("text", { x: px, y: H - 12, "text-anchor": "middle" }, document.createTextNode(shortDate(t))),
    );
  }

  // Ən ucuz market üstdə və qalınla çəkilir.
  const bySeries = [...series].sort((a, b) => b.last - a.last);
  const cheapest = Math.min(...series.map((s) => s.last));
  for (const s of bySeries) {
    const color = colorOf(s.slug);
    const top = s.last === cheapest;
    const path = [];
    const marks = [];
    let prev = null;
    for (const [t, v] of s.points) {
      if (prev === null) path.push(`${x(t)},${y(v)}`);
      else if (v !== prev) path.push(`${x(t)},${y(prev)}`, `${x(t)},${y(v)}`);
      if (prev === null || v !== prev) marks.push([t, v]);
      prev = v;
    }
    path.push(`${x(t1)},${y(prev)}`);
    parts.push(svg("polyline", { points: path.join(" "), fill: "none", stroke: color, "stroke-width": top ? 3.5 : 2.2, "stroke-linejoin": "round", "stroke-linecap": "round", opacity: top ? 1 : 0.85 }));
    for (const [t, v] of marks) parts.push(svg("circle", { cx: x(t), cy: y(v), r: top ? 4.5 : 3.5, fill: color, stroke: "#fff", "stroke-width": 2 }));
  }

  // Sağdakı son qiymət etiketləri; üst-üstə düşməsin deyə aralanır.
  const tags = series.map((s) => ({ s, y: y(s.last), at: y(s.last) })).sort((a, b) => a.y - b.y);
  for (let i = 1; i < tags.length; i++) tags[i].y = Math.max(tags[i].y, tags[i - 1].y + 17);
  const overflow = tags.length ? tags[tags.length - 1].y - (H - B) : 0;
  if (overflow > 0) for (const tag of tags) tag.y -= overflow;
  for (const tag of tags) {
    const color = colorOf(tag.s.slug);
    parts.push(
      svg("rect", { x: W - R + 8, y: tag.y - 8, width: 54, height: 16, rx: 8, fill: color }),
      svg("text", { x: W - R + 35, y: tag.y + 4, "text-anchor": "middle", class: "tag" }, document.createTextNode(tag.s.last.toFixed(2))),
    );
  }

  const guide = svg("line", { y1: T, y2: H - B, stroke: "#8fa097", "stroke-dasharray": "3 3", visibility: "hidden" });
  const hit = svg("rect", { x: L, y: T, width: W - L - R, height: H - T - B, fill: "transparent" });
  parts.push(guide, hit);

  const chart = svg("svg", { class: "chart", viewBox: `0 0 ${W} ${H}`, role: "img", "aria-label": "Qiymət tarixçəsi" }, ...parts);
  const tip = el("div", { className: "chart-tip", hidden: true });
  const wrap = el("div", { className: "chart-wrap" }, chart, tip);
  const valueAt = (s, t) => {
    let v = null;
    for (const [pt, pv] of s.points) if (pt <= t) v = pv;
    return v;
  };
  const show = (clientX) => {
    const box = chart.getBoundingClientRect();
    const px = ((clientX - box.left) / box.width) * W;
    const t = t0 + ((Math.min(Math.max(px, L), W - R) - L) / (W - L - R)) * (t1 - t0);
    guide.setAttribute("x1", x(t));
    guide.setAttribute("x2", x(t));
    guide.setAttribute("visibility", "visible");
    const list = series.map((s) => ({ s, v: valueAt(s, t) })).filter((r) => r.v !== null).sort((a, b) => a.v - b.v);
    tip.replaceChildren(
      el("b", { textContent: shortDate(t) }),
      ...list.map((r) => el("div", {}, dot(r.s.slug), el("span", { textContent: nameOf(r.s.slug) }), el("strong", { textContent: money(r.v) }))),
    );
    tip.hidden = false;
    const left = (x(t) / W) * box.width;
    tip.style.left = `${left > box.width * 0.6 ? left - tip.offsetWidth - 12 : left + 12}px`;
  };
  const hide = () => {
    guide.setAttribute("visibility", "hidden");
    tip.hidden = true;
  };
  hit.addEventListener("pointermove", (e) => show(e.clientX));
  hit.addEventListener("pointerleave", hide);

  const legend = el(
    "div",
    { className: "legend" },
    ...[...series].sort((a, b) => a.last - b.last).map((s) => el("span", {}, dot(s.slug), `${nameOf(s.slug)}`)),
  );
  return el("div", {}, wrap, legend);
}

// Məhsul səhifəsinin əsas etiketi: qiymət, hansı marketlərdə olduğu, nə qədər qənaət və nə vaxt yenilənib.
function shelfLabel(first, offers, gain, stale = false) {
  const [whole, cents] = Number(first.price).toFixed(2).split(".");
  const off = discount(first);
  const tied = offers.filter((o) => o.price === first.price);
  return el(
    "div",
    { className: `shelf${stale ? " stale" : ""}` },
    el("div", { className: "shelf-head" }, el("span", { textContent: stale ? "Köhnə qiymət (yenilənməyib)" : tied.length > 1 ? "Ən ucuz qiymət (eyni)" : "Ən ucuz qiymət" }), el("span", { textContent: `${shortDate(first.observedAt)} tarixinə` })),
    el(
      "div",
      { className: "shelf-main" },
      el("div", { className: "price" }, el("span", { className: "num", textContent: `${whole}.${cents}` }), el("span", { className: "cur", textContent: "₼" })),
      first.oldPrice || off >= 1
        ? el("div", { className: "was" }, first.oldPrice ? el("s", { textContent: money(first.oldPrice) }) : null, off >= 1 ? el("b", { textContent: `−${off}%` }) : null)
        : null,
    ),
    el(
      "div",
      { className: "shelf-stores" },
      ...tied.map((p) => el("span", { className: "where-chip" }, logo(p.store.slug), el("span", { textContent: labelOf(p) }))),
    ),
    stale
      ? el("div", { className: "shelf-save" }, icon("warn", 15), "Bu qiymət köhnədir. Marketdə yoxla, yenilənəndə avtomatik dəyişəcək.")
      : gain > 0.004
        ? el("div", { className: "shelf-save" }, icon("check", 15), `Ən bahadan ${money(gain)} ucuz`)
        : null,
  );
}

async function productPage(id, productId) {
  view.replaceChildren(el("div", { className: "empty" }, el("p", { className: "muted", textContent: "Yüklənir…" })));
  const to = new Date(Date.now() + 60_000);
  const from = new Date(to.getTime() - 89 * 24 * 60 * 60 * 1000);
  const range = new URLSearchParams({ from: from.toISOString(), to: to.toISOString() });
  const [product, past, labels] = await Promise.all([
    api(`/products/${productId}`),
    api(`/products/${productId}/price-history?${range}`).catch(() => ({ data: [] })),
    names(),
  ]);
  if (id !== renderId) return;
  document.title = `${product.name} | Sərfəli Səbət`;

  const nameOf = (slug) => labels.get(slug) ?? slug;
  if (id === renderId) history.replaceState(null, "", productPath(product));
  const fresh = product.offers.map((o) => ({ ...o, channel: o.channel ?? "WEB" }));
  const stale = !fresh.length && (product.lastKnown?.length ?? 0) > 0;
  const offers = stale ? product.lastKnown.map((o) => ({ ...o, oldPrice: null, channel: "WEB" })) : fresh;
  const first = offers[0];
  const last = offers[offers.length - 1];
  const unconfirmed = !stale && offers.some((o) => !o.stockConfirmed);
  const gain = first && last ? Number(last.price) - Number(first.price) : 0;
  const off = discount(first);
  const chart = historyChart(past.data, nameOf);

  view.replaceChildren(
    el("a", { className: "back", href: "/" }, icon("back"), "Kataloq"),
    el(
      "div",
      { className: "pdp" },
      el("div", { className: "media" }, photo(product.imageUrl, "img", first?.store?.slug), off >= 1 ? el("span", { className: "badge", textContent: `−${off}%` }) : null),
      el(
        "div",
        { className: "info" },
        el("div", {}, el("h1", { textContent: product.name }), el("p", { className: "sub", textContent: [product.brand !== "Brendsiz" ? product.brand : null, formatSize(product)].filter(Boolean).join(" · ") })),
        first ? shelfLabel(first, offers, gain, stale) : null,
        el(
          "div",
          { className: "chips-row" },
          unconfirmed ? el("span", { className: "chip warn" }, icon("warn", 14), "Stok təsdiqlənməyib") : null,
        ),
        el(
          "div",
          { className: "panel" },
          offers.length
            ? el("div", { className: "rows" }, ...offers.map((o) => storeRow(o, { best: offers.length > 1 && o.price === first.price, dim: stale, note: `${stale ? "Son qiymət" : "Yenilənib"}: ${shortDate(o.observedAt)}` })))
            : el("p", { className: "muted", textContent: "Hazırda heç bir marketdə təsdiqlənmiş qiymət yoxdur." }),
          el("p", { className: "hint", textContent: "Sarı etiket ən ucuz qiymətdir. Stok təsdiqlənməyibsə, markete baxıb yoxla." }),
        ),
        foot({ id: product.id, name: product.name }),
      ),
    ),
    el(
      "section",
      { className: "panel chart-card" },
      el("h2", { textContent: "Qiymət tarixçəsi" }),
      el("p", { className: "sub", textContent: "Son 90 gün, hər market öz rəngində" }),
      chart ?? el("p", { className: "muted", textContent: "Tarixçə yığılır: bu məhsul üçün hələ bir neçə ölçmə yoxdur. Qiymətlər yeniləndikcə xətt çəkiləcək." }),
    ),
  );
}

// ---------- Səbət ----------

// Hər məhsul ən ucuz olduğu marketə yazılır; bərabərlikdə artıq çox məhsulu olan market seçilir (az dayanacaq).
function plan(items) {
  const weight = new Map();
  for (const item of items) for (const s of item.stores) weight.set(s.store, (weight.get(s.store) ?? 0) + 1);
  const groups = new Map();
  for (const item of items) {
    const slug = item.stores.length
      ? [...item.stores].sort((a, b) => weight.get(b.store) - weight.get(a.store) || a.store.localeCompare(b.store))[0].store
      : null;
    groups.set(slug, [...(groups.get(slug) ?? []), item]);
  }
  return groups;
}

async function basketPage(id) {
  if (!token) {
    view.replaceChildren(emptyState("Səbətin hələ yoxdur", "Səbət qurmaq və marketləri müqayisə etmək üçün daxil ol.", el("a", { className: "btn solid", href: "/giris", textContent: "Daxil ol" })));
    return;
  }
  await loadBasket();
  if (id !== renderId) return;
  if (!basket.items.length) {
    view.replaceChildren(emptyState("Səbətin boşdur", "Məhsul axtar və “Səbətə at” düyməsini bas, hamısının harada ən ucuz olduğunu göstərərik.", el("a", { className: "btn solid", href: "/", textContent: "Məhsula bax" })));
    return;
  }

  const [compare, labels, ...products] = await Promise.all([
    authed(`/me/baskets/${basket.id}/compare`),
    names(),
    ...basket.items.map((i) => api(`/products/${i.productId}`).catch(() => null)),
  ]);
  if (id !== renderId) return;
  const nameOf = (slug) => labels.get(slug) ?? slug;
  const info = new Map(basket.items.map((item, i) => [item.productId, products[i]]));
  const refresh = () => render();

  const complete = compare.fullStore.filter((s) => s.complete).sort((a, b) => Number(a.total) - Number(b.total));
  const bestFull = complete[0];
  const saving = bestFull && compare.split.total ? Number(bestFull.total) - Number(compare.split.total) : 0;
  const groups = plan(compare.split.items);
  const quantities = new Map(basket.items.map((i) => [i.productId, i.quantity]));

  const line = (item) => {
    const detail = info.get(item.productId);
    const product = { id: item.productId, name: item.name };
    meta.set(product.id, product);
    return el(
      "div",
      { className: "line" },
      photo(detail?.imageUrl),
      el("div", { className: "what" }, el("a", { href: productPath({ id: item.productId, name: item.name }), textContent: item.name }), el("span", { textContent: item.unitPrice ? `${money(item.unitPrice)} × ${item.quantity}` : "Qiyməti tapılmadı" })),
      el(
        "div",
        { className: "ctrl" },
        item.lineTotal ? el("span", { className: "sum", textContent: money(item.lineTotal) }) : null,
        stepper(product, quantities.get(item.productId), refresh),
      ),
    );
  };

  const sections = [...groups]
    .sort((a, b) => (a[0] === null) - (b[0] === null))
    .map(([slug, items]) => {
      const subtotal = items.reduce((sum, i) => sum + Number(i.lineTotal ?? 0), 0);
      return el(
        "section",
        { className: "group" },
        el(
          "header",
          {},
          el("span", { className: "who" }, slug ? logo(slug) : null, slug ? `${nameOf(slug)}-dən al` : "Heç bir marketdə tapılmadı"),
          slug ? el("span", { textContent: money(subtotal) }) : null,
        ),
        ...items.map(line),
      );
    });

  const totalText = compare.split.total ?? bestFull?.total;
  view.replaceChildren(
    el("div", { className: "head" }, el("div", {}, el("h2", { className: "title", textContent: "Səbətim" }), el("span", { className: "sub", textContent: `${basket.items.length} məhsul` }))),
    el(
      "div",
      { className: "basket" },
      el(
        "div",
        { className: "summary" },
        el(
          "section",
          { className: "panel plan" },
          el("h2", { textContent: "Hər məhsulu ən ucuz marketdən al" }),
          compare.split.total
            ? el(
                "div",
                {},
                priceTag({ price: compare.split.total, oldPrice: null, store: { name: `${groups.size} marketdən` }, channel: "WEB" }, true),
                saving > 0.004 ? el("span", { className: "gain", textContent: `Qənaət: ${money(saving)} (bir marketdən almağa görə)` }) : null,
              )
            : el("p", { className: "muted", textContent: "Bəzi məhsulların bu gün heç bir marketdə qiyməti yoxdur, ona görə ümumi məbləğ hesablanmır." }),
        ),
        el(
          "section",
          { className: "panel" },
          el("h2", { textContent: "Hamısını bir marketdən al" }),
          el(
            "div",
            { className: "totals" },
            ...[...complete, ...compare.fullStore.filter((s) => !s.complete && s.missingItems.length < basket.items.length)].map((s) =>
              el(
                "div",
                { className: `srow${s === bestFull && complete.length > 1 ? " best" : ""}` },
                el("div", { className: "who" }, logo(s.store), el("div", {}, el("span", { textContent: nameOf(s.store) }), s.complete ? null : el("small", { textContent: `${s.missingItems.length} məhsul yoxdur` }))),
                s.complete ? el("span", { className: "p", textContent: money(s.total) }) : el("span", { className: "muted", textContent: "—" }),
              ),
            ),
          ),
          el("p", { className: "hint", textContent: "Yol və çatdırılma xərci daxil deyil. Stok təsdiqlənməyib." }),
        ),
      ),
      ...sections,
    ),
    totalText ? el("div", { className: "sticky-total" }, el("span", { textContent: compare.split.total ? "Ən ucuz alış" : "Bir marketdən" }), el("b", { textContent: money(totalText) })) : null,
  );
}

// ---------- Giriş, qeydiyyat, hesab ----------

function authPage() {
  let register = false;
  const email = el("input", { type: "email", required: true, autocomplete: "email", id: "email" });
  const password = el("input", { type: "password", required: true, minLength: 8, autocomplete: "current-password", id: "password" });
  const show = el("button", { type: "button", className: "link", textContent: "Göstər" });
  show.onclick = () => {
    password.type = password.type === "password" ? "text" : "password";
    show.textContent = password.type === "password" ? "Göstər" : "Gizlət";
  };
  const submit = el("button", { className: "solid", textContent: "Daxil ol" });
  const error = el("p", { className: "error", role: "alert" });
  const hint = el("p", { className: "hint", textContent: "" });
  const tab = (text, isRegister) => {
    const button = el("button", { type: "button", role: "tab", textContent: text, "aria-selected": String(register === isRegister) });
    button.onclick = () => {
      register = isRegister;
      for (const b of tabs.children) b.setAttribute("aria-selected", String(b === button));
      submit.textContent = register ? "Qeydiyyatdan keç" : "Daxil ol";
      password.autocomplete = register ? "new-password" : "current-password";
      hint.textContent = register ? "Parol ən azı 8 simvol olmalıdır." : "";
      error.textContent = "";
    };
    return button;
  };
  const tabs = el("div", { className: "tabs", role: "tablist" });
  tabs.append(tab("Daxil ol", false), tab("Qeydiyyat", true));

  const form = el(
    "form",
    { className: "panel auth" },
    el("h2", { textContent: "Xoş gəldin" }),
    tabs,
    el("div", { className: "field" }, el("label", { htmlFor: "email", textContent: "E-poçt" }), email),
    el("div", { className: "field" }, el("label", { htmlFor: "password", textContent: "Parol" }), el("div", { className: "pw" }, password, show), hint),
    submit,
    error,
  );
  form.onsubmit = async (event) => {
    event.preventDefault();
    submit.disabled = true;
    error.textContent = "";
    const body = { email: email.value, password: password.value };
    try {
      if (register) await api("/auth/register", { method: "POST", body });
      setToken((await api("/auth/login", { method: "POST", body })).token);
      await loadBasket();
      // Girişdən əvvəl "Səbətə at" basılmışdısa, o məhsul indi əlavə olunur.
      const pending = sessionStorage.getItem("pending");
      sessionStorage.removeItem("pending");
      if (pending) await changeQuantity({ id: pending, name: meta.get(pending)?.name ?? "" }, quantityOf(pending) + 1);
      go(pending ? "/sebet" : "/");
    } catch (err) {
      error.textContent = err.message;
      submit.disabled = false;
    }
  };
  view.replaceChildren(form);
}

function accountPage() {
  if (!token) return authPage();
  const count = basket?.items.length ?? 0;
  view.replaceChildren(
    el(
      "div",
      { className: "account" },
      el("h2", { className: "title", textContent: "Hesabım" }),
      el("a", { className: "btn", href: "/sebet", textContent: `Səbətim${count ? ` (${count} məhsul)` : ""}` }),
      roleOf(token) === "ADMIN" ? el("a", { className: "btn", href: "/admin.html", textContent: "Admin: uyğunlaşdırma yoxlaması" }) : null,
      el("button", {
        textContent: "Çıxış",
        onclick: () => {
          setToken(null);
          toast("Hesabdan çıxdın");
          go("/");
        },
      }),
    ),
  );
}

// ---------- Naviqasiya ----------

const currentPage = () => location.pathname.split("/")[1] ?? "";

async function render() {
  const id = ++renderId;
  const [, page = "", param] = location.pathname.split("/");
  if (page === "") readFilters();
  document.body.dataset.page = page || "catalog";
  document.title = "Sərfəli Səbət";
  $("chips").hidden = page !== "";
  for (const link of document.querySelectorAll("[data-nav]")) {
    if (link.dataset.nav === page || (page === "giris" && link.dataset.nav === "profil")) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  }
  try {
    if (page === "mehsul") await productPage(id, idFromSegment(param));
    else if (page === "sebet") await basketPage(id);
    else if (page === "endirimler") await dealsPage(id);
    else if (page === "giris") authPage();
    else if (page === "profil") accountPage();
    else await catalogPage(id);
  } catch (err) {
    if (id === renderId) {
      view.replaceChildren(emptyState("Səhifə yüklənmədi", err.message, el("button", { textContent: "Yenidən yoxla", onclick: render })));
    }
  }
}

const categoryName = (slug) => categories.find((c) => c.slug === slug)?.name ?? "Məhsullar";

function syncCategories() {
  for (const b of $("cats").children) b.setAttribute("aria-pressed", String((b.dataset.slug ?? "") === filters.category));
}

function setCategory(slug) {
  filters.category = filters.category === slug ? "" : slug;
  syncCategories();
  if (currentPage() !== "") go(catalogUrl());
  else {
    history.replaceState(null, "", catalogUrl());
    render();
  }
}

// Kateqoriya süzgəci: yalnız hazırda qiyməti olan məhsulu olan kateqoriyalar görünür.
api("/categories")
  .then(({ data }) => {
    categories = data;
    const box = $("cats");
    box.replaceChildren(
      el("button", { type: "button", textContent: "Hamısı", "aria-pressed": "true", onclick: () => setCategory("") }),
      ...data.map((c) =>
        el("button", { type: "button", "data-slug": c.slug, "aria-pressed": "false", onclick: () => setCategory(c.slug) }, c.name, el("small", { textContent: ` ${c.count}` })),
      ),
    );
    box.hidden = false;
    syncCategories();
  })
  .catch(() => {}); // süzgəc olmasa da sayt işləyir

function setSearch(text) {
  filters.q = text.trim();
  $("search").value = filters.q;
  for (const b of $("chips").children) b.setAttribute("aria-pressed", String(b.textContent === filters.q));
  if (currentPage() !== "") go(catalogUrl());
  else {
    history.replaceState(null, "", catalogUrl());
    render();
  }
}

let timer;
$("search").addEventListener("input", () => {
  clearTimeout(timer);
  timer = setTimeout(() => setSearch($("search").value), 300);
});
$("searchForm").addEventListener("submit", (event) => {
  event.preventDefault();
  clearTimeout(timer);
  setSearch($("search").value);
  $("search").blur();
});
$("chips").replaceChildren(
  ...CHIPS.map((word) => el("button", { type: "button", textContent: word, "aria-pressed": "false", onclick: () => setSearch(filters.q === word ? "" : word) })),
);

let previous = currentPage();
function onRoute() {
  const page = currentPage();
  if (previous === "") catalog.scrollY = scrollY;
  restoreCatalog = page === "" && previous === "mehsul";
  previous = page;
  if (!restoreCatalog) scrollTo(0, 0);
  render();
}
addEventListener("popstate", onRoute);

// Daxili linklərə basanda səhifə yenilənmir; ctrl/cmd ilə yeni tabda açılır.
document.addEventListener("click", (event) => {
  const link = event.target instanceof Element ? event.target.closest("a[href]") : null;
  if (!link || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || link.target) return;
  const url = new URL(link.href, location.href);
  if (url.origin !== location.origin || !SPA_PATH.test(url.pathname)) return;
  event.preventDefault();
  go(url.pathname + url.search);
});

// Köhnə #/mehsul/... linkləri də işləsin.
if (location.hash.startsWith("#/")) history.replaceState(null, "", location.hash.slice(1));
readFilters();
for (const b of $("chips").children) b.setAttribute("aria-pressed", String(b.textContent === filters.q));
$("search").value = filters.q;

syncUi();
loadBasket().catch(() => {});
render();
