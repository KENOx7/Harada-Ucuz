import { env } from "../lib/env.js";
import { NotFoundError } from "../lib/errors.js";
import { prisma } from "../lib/prisma.js";
import type { Pagination } from "../schemas/common.schema.js";
import type { PriceHistoryQuery } from "../schemas/price.schema.js";
import {
  allowedProvenance,
  cheapestPerStore,
  findCurrentOffers,
  findMinimum,
  toPriceDto,
} from "./pricing.service.js";
import { getActiveProduct } from "./product.service.js";

export async function getProductWithPrices(id: string) {
  const product = await getActiveProduct(id);
  const offers = cheapestPerStore(await findCurrentOffers([id]));
  return {
    ...product,
    dataMode: env.DATA_MODE,
    offers: offers.map(toPriceDto),
    minimum: findMinimum(offers),
  };
}

// Tarixçə deaktivasiyadan sonra da saxlanır və oxuna bilir.
export async function getPriceHistory(productId: string, { from, to, storeId }: PriceHistoryQuery) {
  const product = await prisma.product.findUnique({ where: { id: productId } });
  if (!product) throw new NotFoundError("Məhsul tapılmadı");

  const rows = await prisma.priceObservation.findMany({
    where: {
      offer: { productId, storeId },
      provenance: { in: [...allowedProvenance()] },
      observedAt: { gte: from, lt: to },
    },
    include: { offer: { select: { channel: true, store: { select: { slug: true } } } } },
    orderBy: [{ observedAt: "asc" }, { id: "asc" }],
  });

  return {
    dataMode: env.DATA_MODE,
    data: rows.map((r) => ({
      store: r.offer.store.slug,
      channel: r.offer.channel,
      price: r.currentPrice.toFixed(2),
      oldPrice: r.oldPrice?.toFixed(2) ?? null,
      discountCondition: r.discountCondition,
      availability: r.availability,
      provenance: r.provenance,
      observedAt: r.observedAt,
    })),
  };
}

// Cari şərtsiz endirimlər: yararlı offer-lərdən oldPrice-i olanlar.
export async function listDeals({ page, limit }: Pagination) {
  const deals = (await findCurrentOffers())
    .filter((o) => o.oldPrice !== null)
    .sort((a, b) => b.observedAt.getTime() - a.observedAt.getTime() || a.offerId.localeCompare(b.offerId));

  // MVP-də data azdır, ona görə səhifələmə yaddaşda edilir.
  const pageItems = deals.slice((page - 1) * limit, page * limit);
  const products = await prisma.product.findMany({
    where: { id: { in: pageItems.map((d) => d.productId) } },
    select: { id: true, name: true, brand: true },
  });

  return {
    dataMode: env.DATA_MODE,
    data: pageItems.map((d) => ({
      product: products.find((p) => p.id === d.productId),
      ...toPriceDto(d),
    })),
    page,
    limit,
    total: deals.length,
  };
}
