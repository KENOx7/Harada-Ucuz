import { env } from "../lib/env.js";
import { NotFoundError } from "../lib/errors.js";
import { prisma } from "../lib/prisma.js";
import type { DealsQuery, PriceHistoryQuery } from "../schemas/price.schema.js";
import {
  allowedProvenance,
  cheapestPerStore,
  findCurrentOffers,
  findLastKnownPrices,
  findMinimum,
  toPriceDto,
} from "./pricing.service.js";
import { productImages } from "./image.service.js";
import { getActiveProduct } from "./product.service.js";

export async function getProductWithPrices(id: string) {
  const product = await getActiveProduct(id);
  const offers = cheapestPerStore(await findCurrentOffers([id]));
  const images = await productImages([id]);
  return {
    ...product,
    imageUrl: images.get(id) ?? null,
    dataMode: env.DATA_MODE,
    offers: offers.map(toPriceDto),
    minimum: findMinimum(offers),
    // Təzə qiymət yoxdursa: son bilinən qiymət (yalnız göstəriş üçün, tarixi ilə).
    lastKnown: offers.length ? [] : (await findLastKnownPrices([id])).map(({ productId: _id, ...rest }) => rest),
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
export async function listDeals({ page, limit, minDiscount, store }: DealsQuery) {
  const share = minDiscount ? minDiscount / 100 : 0;
  const deals = (await findCurrentOffers(undefined, undefined, { discountedOnly: true }))
    .filter((o) => !store || o.store.slug === store)
    .filter((o) => !share || 1 - Number(o.price) / Number(o.oldPrice) >= share - 1e-9)
    .sort((a, b) => b.observedAt.getTime() - a.observedAt.getTime() || a.offerId.localeCompare(b.offerId));

  // MVP-də data azdır, ona görə səhifələmə yaddaşda edilir.
  const pageItems = deals.slice((page - 1) * limit, page * limit);
  const products = await prisma.product.findMany({
    where: { id: { in: pageItems.map((d) => d.productId) } },
    select: { id: true, name: true, brand: true },
  });
  const images = await productImages(products.map((p) => p.id));

  return {
    dataMode: env.DATA_MODE,
    data: pageItems.map((d) => ({
      product: products.find((p) => p.id === d.productId),
      imageUrl: images.get(d.productId) ?? null,
      ...toPriceDto(d),
    })),
    page,
    limit,
    total: deals.length,
  };
}
