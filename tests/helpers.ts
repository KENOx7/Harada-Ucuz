import { prisma } from "../src/lib/prisma.js";

// Restrict əlaqələrinə görə silmə sırası vacibdir.
export async function cleanDb() {
  await prisma.priceObservation.deleteMany();
  await prisma.basketItem.deleteMany();
  await prisma.basket.deleteMany();
  await prisma.storeOffer.deleteMany();
  await prisma.product.deleteMany();
  await prisma.store.deleteMany();
  await prisma.user.deleteMany();
}

export async function createOffer() {
  const store = await prisma.store.create({
    data: { slug: "test-market", name: "Test Market", baseUrl: "https://example.com" },
  });
  const product = await prisma.product.create({
    data: { name: "Süd", brand: "Test", packSize: 1000, packUnit: "ML" },
  });
  const offer = await prisma.storeOffer.create({
    data: {
      storeId: store.id,
      productId: product.id,
      sourceKey: "sku-1",
      rawName: "TEST SUD 1L",
      sourceUrl: "https://example.com/sud",
      channel: "WEB",
      lastSeenAt: new Date(),
    },
  });
  return { store, product, offer };
}

export function observation(offerId: string, extra: { currentPrice?: string; oldPrice?: string } = {}) {
  const hour = new Date("2026-12-12T10:00:00Z");
  return {
    offerId,
    currentPrice: "2.50",
    availability: "UNKNOWN" as const,
    observedAt: hour,
    sampleHour: hour,
    provenance: "FIXTURE" as const,
    ...extra,
  };
}
