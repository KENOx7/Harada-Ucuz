import { basket, catalog, el, money, photo, saving } from "./shared.js";

const $ = (id) => document.getElementById(id);

const cart = basket(({ items, totals, split }) => {
  $("bar").hidden = items.length === 0;
  if (!items.length) return;
  const full = totals.find((t) => !t.missing);
  $("bar").replaceChildren(
    el("span", {
      textContent: full ? `${items.length} məhsul. Tək market: ${full.store}, ${money(full.total)}` : `${items.length} məhsul. Ən ucuz yerlərdən:`,
    }),
    el("b", { textContent: money(split) }),
  );
});

function card(product) {
  const max = Number(product.prices.at(-1).price);
  const diff = saving(product);
  return el(
    "article",
    {},
    photo(product, "img"),
    el(
      "div",
      {},
      el("h2", { textContent: product.name }),
      diff > 0 && el("span", { className: "save", textContent: `${money(diff)} qənaət` }),
      ...product.prices.map((p, i) => {
        const fill = el("span", { className: "fill" });
        fill.style.width = `${(Number(p.price) / max) * 100}%`;
        return el(
          "div",
          { className: `bar ${i === 0 ? "best" : ""}` },
          el("a", { href: p.sourceUrl, target: "_blank", rel: "noopener", textContent: p.store.name }),
          el("span", { className: "track" }, fill),
          el("b", { textContent: money(p.price) }),
        );
      }),
    ),
    el("button", { className: "add", textContent: "Səbətə at", onclick: () => cart.add(product) }),
  );
}

catalog({
  input: $("search"),
  chips: $("chips"),
  status: $("status"),
  render: (products) => $("list").replaceChildren(...products.map(card)),
});
