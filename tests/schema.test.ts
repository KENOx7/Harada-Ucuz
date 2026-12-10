import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { prisma } from "../src/lib/prisma.js";
import { cleanDb, createOffer, observation } from "./helpers.js";

beforeEach(cleanDb);
afterAll(() => prisma.$disconnect());

async function createBasket(productId: string) {
  const user = await prisma.user.create({ data: { email: "a@example.com", passwordHash: "x" } });
  const basket = await prisma.basket.create({ data: { userId: user.id, name: "Bazarlıq" } });
  await prisma.basketItem.create({ data: { basketId: basket.id, productId, quantity: 1 } });
  return { user, basket };
}

describe("DB məhdudiyyətləri", () => {
  it("qiymət müsbət olmalıdır", async () => {
    const { offer } = await createOffer();
    await expect(
      prisma.priceObservation.create({ data: observation(offer.id, { currentPrice: "0" }) }),
    ).rejects.toThrow(/currentPrice_positive/);
  });

  it("oldPrice currentPrice-dən böyük olmalıdır", async () => {
    const { offer } = await createOffer();
    await expect(
      prisma.priceObservation.create({ data: observation(offer.id, { oldPrice: "2.50" }) }),
    ).rejects.toThrow(/oldPrice_greater/);
  });

  it("packSize müsbət olmalıdır", async () => {
    await expect(
      prisma.product.create({ data: { name: "X", brand: "Y", packSize: 0, packUnit: "G" } }),
    ).rejects.toThrow(/packSize_positive/);
  });

  it.each([0, 101])("quantity %i qəbul edilmir", async (quantity) => {
    const { product } = await createOffer();
    const { basket } = await createBasket(product.id);
    await expect(
      prisma.basketItem.update({
        where: { basketId_productId: { basketId: basket.id, productId: product.id } },
        data: { quantity },
      }),
    ).rejects.toThrow(/quantity_range/);
  });

  it("eyni offer üçün eyni saatda paralel yazılışdan yalnız biri qalır", async () => {
    const { offer } = await createOffer();
    const results = await Promise.allSettled([
      prisma.priceObservation.create({ data: observation(offer.id) }),
      prisma.priceObservation.create({ data: observation(offer.id) }),
    ]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect(await prisma.priceObservation.count()).toBe(1);
  });

  it("eyni market, kanal və sourceKey təkrarlana bilməz", async () => {
    const { offer } = await createOffer();
    const { id: _id, ...copy } = offer;
    await expect(prisma.storeOffer.create({ data: copy })).rejects.toMatchObject({ code: "P2002" });
  });
});

describe("onDelete qaydaları", () => {
  it("offer-i olan market silinmir (Restrict)", async () => {
    const { store } = await createOffer();
    await expect(prisma.store.delete({ where: { id: store.id } })).rejects.toThrow();
    expect(await prisma.store.count()).toBe(1);
  });

  it("tarixçəsi olan offer silinmir (Restrict)", async () => {
    const { offer } = await createOffer();
    await prisma.priceObservation.create({ data: observation(offer.id) });
    await expect(prisma.storeOffer.delete({ where: { id: offer.id } })).rejects.toThrow();
  });

  it("səbətdə olan məhsul silinmir (Restrict)", async () => {
    const product = await prisma.product.create({
      data: { name: "Çay", brand: "Test", packSize: 100, packUnit: "G" },
    });
    await createBasket(product.id);
    await expect(prisma.product.delete({ where: { id: product.id } })).rejects.toThrow();
  });

  it("istifadəçi silinəndə səbəti və item-ları da silinir (Cascade)", async () => {
    const { product } = await createOffer();
    const { user } = await createBasket(product.id);
    await prisma.user.delete({ where: { id: user.id } });
    expect(await prisma.basket.count()).toBe(0);
    expect(await prisma.basketItem.count()).toBe(0);
  });
});
