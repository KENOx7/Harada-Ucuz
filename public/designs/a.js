import { basket, catalog, el, money, photo } from "./shared.js";

const $ = (id) => document.getElementById(id);

const cart = basket(({ items, totals }) => {
  $("bar").hidden = items.length === 0;
  const best = totals[0];
  if (!best) return;
  $("summary").replaceChildren(
    `Səbətdə ${items.length} məhsul. `,
    best.missing ? "Hamısı bir marketdə yoxdur. Ən yaxın: " : "Hamısını ən ucuz alacağın yer: ",
    el("b", { textContent: `${best.store}, ${money(best.total)}` }),
  );
});

function card(product) {
  const [best, ...others] = product.prices;
  return el(
    "article",
    {},
    photo(product, "img"),
    el("h2", { textContent: product.name }),
    el(
      "div",
      { className: "label" },
      el("span", { className: "big", textContent: money(best.price) }),
      el("span", { className: "where" }, best.oldPrice && el("s", { textContent: money(best.oldPrice) }), best.store.name),
    ),
    el(
      "ul",
      {},
      ...others.map((p) =>
        el(
          "li",
          {},
          el("a", { href: p.sourceUrl, target: "_blank", rel: "noopener", textContent: p.store.name }),
          el("span", { textContent: money(p.price) }),
        ),
      ),
    ),
    el("button", { className: "add", textContent: "Səbətə at", onclick: () => cart.add(product) }),
  );
}

catalog({
  input: $("search"),
  chips: $("chips"),
  status: $("status"),
  render: (products) => $("grid").replaceChildren(...products.map(card)),
});
