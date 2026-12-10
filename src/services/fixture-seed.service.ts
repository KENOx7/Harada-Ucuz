import { prisma } from "../lib/prisma.js";

// UYDURMA test datası. Heç bir real marketə və ya qiymətə aid deyil.
// Hər şey adında "FIXTURE" yazılıb, qiymətlər provenance = FIXTURE ilə saxlanır,
// ona görə DATA_MODE=live rejimində göstərilmir.
const stores = [
  { slug: "fixture-market-a", name: "FIXTURE Market A" },
  { slug: "fixture-market-b", name: "FIXTURE Market B" },
];

const products = [
  { id: "f1000000-0000-4000-8000-000000000001", name: "FIXTURE Süd 1 L", packSize: 1000, packUnit: "ML" as const, prices: ["2.40", "2.20"] },
  { id: "f1000000-0000-4000-8000-000000000002", name: "FIXTURE Düyü 1 kq", packSize: 1000, packUnit: "G" as const, prices: ["3.10", "3.50"] },
];

// Təkrar işə salmaq olar: dublikat yaranmır.
export async function seedFixtures(now = new Date()) {
  const sampleHour = new Date(now);
  sampleHour.setUTCMinutes(0, 0, 0);

  const savedStores = [];
  for (const store of stores) {
    savedStores.push(
      await prisma.store.upsert({
        where: { slug: store.slug },
        create: { ...store, baseUrl: "https://fixture.example.com" },
        update: {},
      }),
    );
  }

  for (const { prices, ...product } of products) {
    await prisma.product.upsert({
      where: { id: product.id },
      create: { ...product, brand: "FIXTURE" },
      update: {},
    });

    for (const [index, store] of savedStores.entries()) {
      const key = { storeId: store.id, channel: "MANUAL" as const, sourceKey: `fixture-${product.id}` };
      const offer = await prisma.storeOffer.upsert({
        where: { storeId_channel_sourceKey: key },
        create: {
          ...key,
          productId: product.id,
          rawName: product.name,
          sourceUrl: "https://fixture.example.com",
          lastSeenAt: now,
        },
        update: { lastSeenAt: now },
      });
      await prisma.priceObservation.upsert({
        where: { offerId_sampleHour: { offerId: offer.id, sampleHour } },
        create: {
          offerId: offer.id,
          currentPrice: prices[index],
          availability: "IN_STOCK",
          observedAt: now,
          sampleHour,
          provenance: "FIXTURE",
        },
        update: {}, // saatda bir müşahidə: ilk yazılış qalır
      });
    }
  }
}
