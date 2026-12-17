// Üç dizayn nümunəsinin ortaq hissəsi: backend-dən data, axtarış və səbət hesabı.
import { api, el } from "/common.js";
export { el };

export const money = (value) => `${Number(value).toFixed(2)} ₼`;

// prices backend-dən ucuzdan bahaya sıralanmış gəlir.
export const saving = (product) =>
  product.prices.length > 1 ? Number(product.prices.at(-1).price) - Number(product.prices[0].price) : 0;

export function photo(product, className) {
  return product.imageUrl
    ? el("img", { src: product.imageUrl, alt: "", loading: "lazy", className })
    : el("div", { className: `${className} nophoto`, textContent: "şəkil yoxdur" });
}

// Axtarış sahəsi və qısa seçimlər. render(məhsullar, cəmi) çağırılır.
export function catalog({ input, chips, status, render }) {
  const words = ["süd", "çay", "yağ", "pendir", "makaron", "cips", "su", "un"];
  let latest = 0;
  let timer;

  async function load() {
    const request = ++latest;
    const query = new URLSearchParams({ multiStore: "true", limit: 24 });
    if (input.value.trim()) query.set("q", input.value.trim());
    try {
      const { data, total } = await api(`/products?${query}`);
      if (request !== latest) return;
      status.textContent = total
        ? `${total} məhsulun qiymətini müqayisə edə bilərsən`
        : "Heç nə tapılmadı. Daha qısa söz yaz.";
      render(data);
    } catch (err) {
      status.textContent = `Məhsullar yüklənmədi: ${err.message}`;
    }
  }

  chips.replaceChildren(
    ...words.map((word) =>
      el("button", {
        type: "button",
        className: "chip",
        textContent: word,
        onclick: () => {
          input.value = input.value === word ? "" : word;
          load();
        },
      }),
    ),
  );
  input.addEventListener("input", () => {
    clearTimeout(timer);
    timer = setTimeout(load, 300);
  });
  // Açılışda boş səhifə və ya əlifbanın əvvəli əvəzinə tanış bir axtarış.
  input.value = "yoqurt";
  load();
}

// Səbət (nümunədə brauzerdə saxlanır). Marketin cəmi yalnız bütün məhsullar onda varsa tamdır.
export function basket(onChange) {
  const items = new Map();

  const totals = () => {
    const stores = new Map();
    for (const { product, quantity } of items.values()) {
      for (const p of product.prices) {
        const row = stores.get(p.store.name) ?? { store: p.store.name, total: 0, found: 0 };
        row.total += Number(p.price) * quantity;
        row.found++;
        stores.set(p.store.name, row);
      }
    }
    return [...stores.values()]
      .map((row) => ({ ...row, missing: items.size - row.found }))
      .sort((a, b) => a.missing - b.missing || a.total - b.total);
  };
  const split = () =>
    [...items.values()].reduce((sum, i) => sum + Number(i.product.prices[0].price) * i.quantity, 0);
  const changed = () => onChange({ items: [...items.values()], totals: totals(), split: split() });

  changed();
  return {
    add(product) {
      const item = items.get(product.id) ?? { product, quantity: 0 };
      item.quantity++;
      items.set(product.id, item);
      changed();
    },
    remove(id) {
      items.delete(id);
      changed();
    },
  };
}
