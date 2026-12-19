import { Prisma, type Channel } from "../lib/prisma.js";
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
  channel: Channel;
  store: { id: string; slug: string; name: string };
  price: Prisma.Decimal;
  oldPrice: Prisma.Decimal | null;
  stockConfirmed: boolean;
  observedAt: Date;
  sourceUrl: string;
};

type LatestRow = {
  offerId: string;
  productId: string;
  channel: Channel;
  sourceUrl: string;
  storeId: string;
  slug: string;
  storeName: string;
  currentPrice: Prisma.Decimal;
  oldPrice: Prisma.Decimal | null;
  discountCondition: string | null;
  availability: string;
  observedAt: Date;
  validFrom: Date | null;
  validTo: Date | null;
  provenance: string;
};

// Hazırda müqayisəyə yararlı bütün offer-lər. productIds verilməsə, bütün məhsullar.
// Xam SQL: Prisma-nın include-u hər offer-in id-sini ayrıca parametr kimi göndərir,
// 32 767-dən çox offer olanda isə PostgreSQL sorğunu qəbul etmir.
export async function findCurrentOffers(
  productIds?: string[],
  dataMode = env.DATA_MODE,
  { includeThirdParty = true, ignoreFreshness = false, discountedOnly = false } = {},
): Promise<CurrentPrice[]> {
  const rows = await prisma.$queryRaw<LatestRow[]>`
    SELECT o."id" AS "offerId", o."productId", o."channel"::text AS "channel", o."sourceUrl",
      s."id" AS "storeId", s."slug", s."name" AS "storeName",
      l."currentPrice", l."oldPrice", l."discountCondition", l."availability"::text AS "availability",
      l."observedAt", l."validFrom", l."validTo", l."provenance"::text AS "provenance"
    FROM "StoreOffer" o
    JOIN "Product" p ON p."id" = o."productId" AND p."isActive"
    JOIN "Store" s ON s."id" = o."storeId" AND s."isActive"
    -- Hər offer-in yalnız SON müşahidəsi; uyğunluq (provenance daxil) sonra yoxlanır.
    JOIN LATERAL (
      SELECT * FROM "PriceObservation" b WHERE b."offerId" = o."id" ORDER BY b."observedAt" DESC LIMIT 1
    ) l ON TRUE
    WHERE TRUE
      ${productIds ? Prisma.sql`AND o."productId" = ANY(${productIds}::uuid[])` : Prisma.empty}
      ${includeThirdParty ? Prisma.empty : Prisma.sql`AND o."channel"::text <> 'THIRD_PARTY'`}
      ${discountedOnly ? Prisma.sql`AND l."oldPrice" IS NOT NULL` : Prisma.empty}`;

  const allowed: readonly string[] = allowedProvenance(dataMode);
  const now = Date.now();
  const result: CurrentPrice[] = [];

  for (const row of rows) {
    // Son müşahidə yararsızdırsa, köhnəsinə QAYITMIRIQ.
    if (!allowed.includes(row.provenance)) continue;
    if (row.availability === "OUT_OF_STOCK") continue;
    if (row.discountCondition !== null) continue; // kart/üzv şərti olan qiymət
    if (!ignoreFreshness && now - row.observedAt.getTime() >= FRESH_MS) continue;
    if (row.validFrom && row.validFrom.getTime() > now) continue;
    if (row.validTo && row.validTo.getTime() <= now) continue;

    result.push({
      productId: row.productId,
      offerId: row.offerId,
      channel: row.channel,
      store: { id: row.storeId, slug: row.slug, name: row.storeName },
      price: row.currentPrice,
      oldPrice: row.oldPrice,
      stockConfirmed: row.availability === "IN_STOCK",
      observedAt: row.observedAt,
      sourceUrl: row.sourceUrl,
    });
  }
  return result;
}

// YALNIZ göstəriş üçün: təzə qiyməti olmayan məhsulların marketlər üzrə son bilinən qiyməti.
// Müqayisədə, minimumda və səbətdə istifadə EDİLMİR; qiymət yenilənənə qədər köhnəsi tarixi ilə görünür.
export async function findLastKnownPrices(productIds: string[], dataMode = env.DATA_MODE) {
  if (productIds.length === 0) return [];
  const all = await findCurrentOffers(productIds, dataMode, { ignoreFreshness: true });
  return cheapestPerStore(all).map((p) => ({ ...toPriceDto(p), oldPrice: null, channel: p.channel, productId: p.productId }));
}

// Hər marketdən bir qiymət qalır.
// Market eyni malı bir neçə dəfə yazıbsa (köhnəsini silmədən yenisini əlavə edib),
// endirimsiz qiyməti BAŞQA marketlərinkinə ən yaxın olan elan seçilir, qalanı göstərilmir.
// Müqayisəyə başqa market yoxdursa, ən ucuzu qalır. Bərabərlikdə ucuz, sonra stoku təsdiqlənən.
export function cheapestPerStore(offers: CurrentPrice[]): CurrentPrice[] {
  const byProduct = new Map<string, Map<string, CurrentPrice[]>>();
  for (const offer of offers) {
    const stores = byProduct.get(offer.productId) ?? new Map<string, CurrentPrice[]>();
    stores.set(offer.store.id, [...(stores.get(offer.store.id) ?? []), offer]);
    byProduct.set(offer.productId, stores);
  }

  const chosen: CurrentPrice[] = [];
  for (const stores of byProduct.values()) {
    for (const [storeId, own] of stores) {
      const others = [...stores]
        .filter(([id]) => id !== storeId)
        .map(([, list]) => Prisma.Decimal.min(...list.map(regularPrice)));
      const usual = others.length ? median(others) : null;
      const distance = (o: CurrentPrice) => (usual ? regularPrice(o).minus(usual).abs() : new Prisma.Decimal(0));
      own.sort(
        (a, b) =>
          distance(a).comparedTo(distance(b)) ||
          a.price.comparedTo(b.price) ||
          Number(b.stockConfirmed) - Number(a.stockConfirmed),
      );
      chosen.push(own[0]);
    }
  }
  return chosen.sort((a, b) => a.price.comparedTo(b.price) || a.store.slug.localeCompare(b.store.slug));
}

const regularPrice = (offer: CurrentPrice) => offer.oldPrice ?? offer.price;

function median(values: Prisma.Decimal[]) {
  const sorted = [...values].sort((a, b) => a.comparedTo(b));
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : sorted[middle - 1].plus(sorted[middle]).dividedBy(2);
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
