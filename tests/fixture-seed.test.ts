import { afterAll, beforeEach, expect, it } from "vitest";
import { prisma } from "../src/lib/prisma.js";
import { seedFixtures } from "../src/services/fixture-seed.service.js";
import { findCurrentOffers } from "../src/services/pricing.service.js";
import { cleanDb } from "./helpers.js";

beforeEach(cleanDb);
afterAll(() => prisma.$disconnect());

it("bütün data açıq şəkildə FIXTURE kimi etiketlənib", async () => {
  await seedFixtures();
  const stores = await prisma.store.findMany();
  const products = await prisma.product.findMany();
  const observations = await prisma.priceObservation.findMany();

  expect(stores.every((s) => s.name.startsWith("FIXTURE"))).toBe(true);
  expect(products.every((p) => p.name.startsWith("FIXTURE") && p.brand === "FIXTURE")).toBe(true);
  expect(observations.every((o) => o.provenance === "FIXTURE")).toBe(true);
});

it("ikinci dəfə işləyəndə dublikat yaratmır", async () => {
  const now = new Date();
  await seedFixtures(now);
  await seedFixtures(now);
  expect(await prisma.store.count()).toBe(2);
  expect(await prisma.product.count()).toBe(2);
  expect(await prisma.storeOffer.count()).toBe(4);
  expect(await prisma.priceObservation.count()).toBe(4);
});

it("live rejimdə fixture qiymətləri görünmür", async () => {
  await seedFixtures();
  expect(await findCurrentOffers(undefined, "live")).toHaveLength(0);
  expect(await findCurrentOffers(undefined, "demo")).toHaveLength(4);
});
