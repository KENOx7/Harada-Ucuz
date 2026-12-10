import { Prisma } from "../generated/prisma/client.js";
import { env } from "../lib/env.js";
import { AppError } from "../lib/errors.js";
import { prisma } from "../lib/prisma.js";
import { getBasket } from "./basket.service.js";
import { cheapestPerStore, findCurrentOffers } from "./pricing.service.js";

const sum = (values: Prisma.Decimal[]) =>
  values.reduce((total, v) => total.plus(v), new Prisma.Decimal(0));

export async function compareBasket(userId: string, basketId: string) {
  const { items } = await getBasket(userId, basketId);
  if (items.length === 0) throw new AppError(400, "EMPTY_BASKET", "Səbət boşdur");

  const prices = cheapestPerStore(await findCurrentOffers(items.map((i) => i.productId)));
  const stores = await prisma.store.findMany({
    where: { isActive: true },
    select: { id: true, slug: true, name: true },
    orderBy: { slug: "asc" },
  });

  // 1) Hər şeyi bir marketdən almaq: total yalnız bütün məhsullar varsa.
  const fullStore = stores.map((store) => {
    const found = items.map((item) => ({
      item,
      offer: prices.find((p) => p.store.id === store.id && p.productId === item.productId),
    }));
    const missingItems = found.filter((f) => !f.offer).map((f) => f.item.productId);
    const complete = missingItems.length === 0;
    return {
      store: store.slug,
      complete,
      total: complete
        ? sum(found.map((f) => f.offer!.price.times(f.item.quantity))).toFixed(2)
        : null,
      stockConfirmed: complete && found.every((f) => f.offer!.stockConfirmed),
      missingItems,
    };
  });

  const completeTotals = fullStore.flatMap((s) => (s.total ? [new Prisma.Decimal(s.total)] : []));
  const bestTotal = completeTotals.length ? Prisma.Decimal.min(...completeTotals).toFixed(2) : null;

  // 2) Bölmək: hər məhsulu ən ucuz olduğu marketdən almaq (bərabərlikdə hamısı).
  const splitItems = items.map((item) => {
    // prices artıq ucuzdan bahaya sıralanıb.
    const offers = prices.filter((p) => p.productId === item.productId);
    const cheapest = offers[0];
    const ties = cheapest ? offers.filter((o) => o.price.eq(cheapest.price)) : [];
    return {
      productId: item.productId,
      name: item.product.name,
      quantity: item.quantity,
      unitPrice: cheapest?.price.toFixed(2) ?? null,
      lineTotal: cheapest?.price.times(item.quantity) ?? null,
      stores: ties.map((o) => ({ store: o.store.slug, stockConfirmed: o.stockConfirmed })),
    };
  });
  const splitMissing = splitItems.filter((i) => !i.lineTotal).map((i) => i.productId);

  return {
    dataMode: env.DATA_MODE,
    fullStore,
    cheapestFullStores: fullStore
      .filter((s) => s.total !== null && s.total === bestTotal)
      .map((s) => s.store),
    split: {
      total: splitMissing.length ? null : sum(splitItems.map((i) => i.lineTotal!)).toFixed(2),
      items: splitItems.map((i) => ({ ...i, lineTotal: i.lineTotal?.toFixed(2) ?? null })),
      missingItems: splitMissing,
    },
    excludes: ["delivery", "travel", "conditional-prices"],
    note: "stockConfirmed=false olan qiymətlərdə stok təsdiqlənməyib",
  };
}
