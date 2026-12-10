import { randomUUID } from "node:crypto";
import type { Channel, Prisma } from "../src/generated/prisma/client.js";
import { prisma } from "../src/lib/prisma.js";

export const makeStore = (slug: string) =>
  prisma.store.create({ data: { slug, name: slug, baseUrl: "https://example.com" } });

export const makeProduct = () =>
  prisma.product.create({ data: { name: "Süd", brand: "Test", packSize: 1000, packUnit: "ML" } });

export const makeOffer = (storeId: string, productId: string, channel: Channel = "WEB") =>
  prisma.storeOffer.create({
    data: {
      storeId,
      productId,
      channel,
      sourceKey: randomUUID(),
      rawName: "TEST",
      sourceUrl: "https://example.com/x",
      lastSeenAt: new Date(),
    },
  });

// Default: indi görülmüş, stokda olan manual qiymət.
export function addPrice(
  offerId: string,
  currentPrice: string,
  extra: Partial<Prisma.PriceObservationUncheckedCreateInput> = {},
) {
  const now = new Date();
  return prisma.priceObservation.create({
    data: {
      offerId,
      currentPrice,
      availability: "IN_STOCK",
      observedAt: now,
      sampleHour: now,
      provenance: "MANUAL",
      ...extra,
    },
  });
}
