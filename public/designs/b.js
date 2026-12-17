import { basket, catalog, el, money, photo } from "./shared.js";

const $ = (id) => document.getElementById(id);

const cart = basket(({ items, totals, split }) => {
  if (!items.length) {
    $("items").replaceChildren(
      el("p", { className: "empty", textContent: "Məhsulun yanındakı + düyməsini bas. Hər marketdə cəmi burada görəcəksən." }),
    );
    $("totals").replaceChildren();
    return;
  }
  $("items").replaceChildren(
    ...items.map(({ product, quantity }) =>
      el(
        "div",
        { className: "item" },
        el("span", { textContent: `${quantity} × ${product.name}` }),
        el("button", { textContent: "sil", onclick: () => cart.remove(product.id) }),
      ),
    ),
  );
  $("totals").replaceChildren(
    ...totals.map((t, i) =>
      el(
        "div",
        { className: `total ${i === 0 && !t.missing ? "win" : ""}` },
        el("div", {}, el("span", { textContent: t.store }), el("span", { textContent: money(t.total) })),
        el("small", { textContent: t.missing ? `${t.missing} məhsul burada yoxdur` : "bütün səbət burada var" }),
      ),
    ),
    el(
      "div",
      { className: "total" },
      el("div", {}, el("span", { textContent: "Hərəsini ən ucuz yerdən" }), el("span", { textContent: money(split) })),
      el("small", { textContent: "yol və çatdırılma xərci daxil deyil" }),
    ),
  );
});

function row(product) {
  return el(
    "div",
    { className: "row" },
    photo(product, "img"),
    el(
      "div",
      {},
      el("div", { className: "name", textContent: product.name }),
      el(
        "div",
        { className: "stores" },
        ...product.prices.map((p, i) =>
          el("a", {
            className: `store ${i === 0 ? "best" : ""}`,
            href: p.sourceUrl,
            target: "_blank",
            rel: "noopener",
            textContent: `${p.store.name} ${money(p.price)}`,
          }),
        ),
      ),
    ),
    el("div", { className: "price", textContent: money(product.prices[0].price) }),
    el("button", { className: "add", textContent: "+", title: "Səbətə at", onclick: () => cart.add(product) }),
  );
}

catalog({
  input: $("search"),
  chips: $("chips"),
  status: $("status"),
  render: (products) => $("list").replaceChildren(...products.map(row)),
});
