import { Prisma } from "../generated/prisma/client.js";
import { env } from "../lib/env.js";
import { prisma } from "../lib/prisma.js";

const FRESH_MS = 48 * 60 * 60 * 1000;

// live rejimdə fixture heç vaxt görünmür, demo rejimdə yalnız fixture görünür.
export function allowedProvenance(dataMode = env.DATA_MODE) {
  return dataMode === "demo" ? (["FIXTURE"] as const) : (["LIVE", "MANUAL"] as const);
}

export type CurrentPrice = {
  productId: string;
  offerId: string;
  store: { id: string; slug: string; name: string };
  price: Prisma.Decimal;
  oldPrice: Prisma.Decimal | null;
  stockConfirmed: boolean;
  observedAt: Date;
  sourceUrl: string;
};

// Hazırda müqayisəyə yararlı bütün offer-lər. productIds verilməsə, bütün məhsullar.
export async function findCurrentOffers(
  productIds?: string[],
  dataMode = env.DATA_MODE,
): Promise<CurrentPrice[]> {
  const offers = await prisma.storeOffer.findMany({
    where: {
      productId: productIds ? { in: productIds } : { not: null },
      product: { isActive: true },
      store: { isActive: true },
      channel: { in: ["WEB", "PDF", "MANUAL"] }, // THIRD_PARTY müqayisəyə girmir
    },
    include: {
      store: { select: { id: true, slug: true, name: true } },
      // Hər offer-in yalnız SON müşahidəsi; uyğunluq (provenance daxil) sonra yoxlanır.
      observations: { orderBy: { observedAt: "desc" }, take: 1 },
    },
  });

  const allowed: readonly string[] = allowedProvenance(dataMode);
  const now = Date.now();
  const result: CurrentPrice[] = [];

  for (const offer of offers) {
    const latest = offer.observations[0];
    if (!latest) continue;
    // Son müşahidə yararsızdırsa, köhnəsinə QAYITMIRIQ.
    if (!allowed.includes(latest.provenance)) continue;
    if (latest.availability === "OUT_OF_STOCK") continue;
    if (latest.discountCondition !== null) continue; // kart/üzv şərti olan qiymət
    if (now - latest.observedAt.getTime() >= FRESH_MS) continue;
    if (latest.validFrom && latest.validFrom.getTime() > now) continue;
    if (latest.validTo && latest.validTo.getTime() <= now) continue;

    result.push({
      productId: offer.productId!,
      offerId: offer.id,
      store: offer.store,
      price: latest.currentPrice,
      oldPrice: latest.oldPrice,
      stockConfirmed: latest.availability === "IN_STOCK",
      observedAt: latest.observedAt,
      sourceUrl: offer.sourceUrl,
    });
  }
  return result;
}

// Bir marketin eyni məhsula bir neçə offer-i varsa, ən ucuzu qalır
// (qiymət bərabərdirsə, stoku təsdiqlənən).
export function cheapestPerStore(offers: CurrentPrice[]): CurrentPrice[] {
  const best = new Map<string, CurrentPrice>();
  for (const offer of offers) {
    const key = `${offer.productId}:${offer.store.id}`;
    const current = best.get(key);
    const better =
      !current ||
      offer.price.lt(current.price) ||
      (offer.price.eq(current.price) && offer.stockConfirmed && !current.stockConfirmed);
    if (better) best.set(key, offer);
  }
  return [...best.values()].sort(
    (a, b) => a.price.comparedTo(b.price) || a.store.slug.localeCompare(b.store.slug),
  );
}

export function toPriceDto(offer: CurrentPrice) {
  return {
    store: offer.store,
    price: offer.price.toFixed(2),
    oldPrice: offer.oldPrice?.toFixed(2) ?? null,
    stockConfirmed: offer.stockConfirmed,
    stockNote: offer.stockConfirmed ? null : "stok təsdiqlənməyib",
    observedAt: offer.observedAt,
    sourceUrl: offer.sourceUrl,
  };
}

// Ən aşağı qiymət və onu təklif edən BÜTÜN marketlər. Uyğun qiymət yoxdursa null.
export function findMinimum(sortedOffers: CurrentPrice[]) {
  const first = sortedOffers[0];
  if (!first) return null;
  return {
    price: first.price.toFixed(2),
    stores: sortedOffers.filter((o) => o.price.eq(first.price)).map((o) => o.store.slug),
  };
}
