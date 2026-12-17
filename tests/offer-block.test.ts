import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { prisma } from "../src/lib/prisma.js";
import { blockSingleOffers, ignoredSourceKeys, unblockMatchedOffers } from "../src/services/offer-block.service.js";
import { cleanDb } from "./helpers.js";
import { makeOffer, makeProduct, makeStore } from "./price-helpers.js";

beforeEach(cleanDb);
afterAll(() => prisma.$disconnect());

const ignoredAt = async (id: string) => (await prisma.storeOffer.findUniqueOrThrow({ where: { id } })).ignoredAt;

describe("tək marketdə olan təkliflərin bloklanması", () => {
  it("quru rejim sayır, amma heç nə dəyişmir", async () => {
    const a = await makeStore("a");
    const offer = await makeOffer(a.id, (await makeProduct()).id);
    expect(await blockSingleOffers(false)).toEqual([{ store: "a", blocked: 1 }]);
    expect(await ignoredAt(offer.id)).toBeNull();
  });

  it("yalnız bir marketdə olan bloklanır, 2+ marketdə olan qalır", async () => {
    const [a, b] = [await makeStore("a"), await makeStore("b")];
    const shared = await makeProduct();
    const sharedA = await makeOffer(a.id, shared.id);
    const sharedB = await makeOffer(b.id, shared.id);
    const single = await makeOffer(a.id, (await makeProduct()).id);
    await blockSingleOffers(true);
    expect(await ignoredAt(single.id)).not.toBeNull();
    expect(await ignoredAt(sharedA.id)).toBeNull();
    expect(await ignoredAt(sharedB.id)).toBeNull();
  });

  it("admin yoxlamasını gözləyən cütün təklifləri bloklanmır", async () => {
    const [a, b] = [await makeStore("a"), await makeStore("b")];
    const x = await makeOffer(a.id, (await makeProduct()).id);
    const y = await makeOffer(b.id, (await makeProduct()).id);
    await prisma.matchReview.create({ data: { offerId: x.id, otherOfferId: y.id, kind: "SUGGESTED", score: 80 } });
    await blockSingleOffers(true);
    expect(await ignoredAt(x.id)).toBeNull();
    expect(await ignoredAt(y.id)).toBeNull();
    // qərar verildikdən sonra (cütlər ayrı məhsulda qalıb) bloklanır
    await prisma.matchReview.updateMany({ data: { verdict: "WRONG", reviewedAt: new Date() } });
    await blockSingleOffers(true);
    expect(await ignoredAt(x.id)).not.toBeNull();
  });

  it("yeni market eyni məhsula bağlananda blok açılır", async () => {
    const [a, b] = [await makeStore("a"), await makeStore("b")];
    const product = await makeProduct();
    const first = await makeOffer(a.id, product.id);
    await blockSingleOffers(true);
    expect(await ignoredAt(first.id)).not.toBeNull();
    await makeOffer(b.id, product.id); // başqa market eyni məhsula bağlandı
    expect(await unblockMatchedOffers()).toBe(1);
    expect(await ignoredAt(first.id)).toBeNull();
  });

  it("import üçün yalnız bloklanmış mənbə açarları qaytarılır", async () => {
    const a = await makeStore("a");
    const blocked = await makeOffer(a.id, (await makeProduct()).id);
    await blockSingleOffers(true);
    const open = await makeOffer(a.id, (await makeProduct()).id);
    const keys = await ignoredSourceKeys(a.id, "WEB");
    expect(keys.has(blocked.sourceKey)).toBe(true);
    expect(keys.has(open.sourceKey)).toBe(false);
  });
});

describe("GET /products?priced=true", () => {
  it("qiyməti olan məhsullar (köhnə qiymət də) görünür; heç qiyməti olmayan görünmür", async () => {
    const request = (await import("supertest")).default;
    const { app } = await import("../src/app.js");
    const { makeStore, makeProduct, makeOffer, addPrice } = await import("./price-helpers.js");
    const store = await makeStore("priced-store");
    const withPrice = await makeProduct();
    const noPrice = await makeProduct();
    const stale = await makeProduct();
    await addPrice((await makeOffer(store.id, withPrice.id)).id, "2.00");
    await makeOffer(store.id, noPrice.id);
    await addPrice((await makeOffer(store.id, stale.id)).id, "2.00", {
      observedAt: new Date(Date.now() - 49 * 3600_000),
    });

    const all = await request(app).get("/products?limit=100");
    expect(all.body.data.map((p: { id: string }) => p.id)).toEqual(expect.arrayContaining([withPrice.id, noPrice.id, stale.id]));

    const priced = await request(app).get("/products?priced=true&limit=100");
    expect(priced.body.data.map((p: { id: string }) => p.id)).toEqual(expect.arrayContaining([withPrice.id, stale.id]));
    expect(priced.body.data.map((p: { id: string }) => p.id)).not.toContain(noPrice.id);
    expect(priced.body.total).toBe(2);
  });
});
