import request from "supertest";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { app } from "../src/app.js";
import type { Prisma } from "../src/generated/prisma/client.js";
import { prisma } from "../src/lib/prisma.js";
import { Prisma as Db } from "../src/lib/prisma.js";
import { cheapestPerStore, findCurrentOffers, type CurrentPrice } from "../src/services/pricing.service.js";
import { cleanDb } from "./helpers.js";
import { addPrice, makeOffer, makeProduct, makeStore } from "./price-helpers.js";

beforeEach(cleanDb);
afterAll(() => prisma.$disconnect());

const hoursAgo = (h: number) => new Date(Date.now() - h * 3_600_000);
const getProduct = (id: string) => request(app).get(`/products/${id}`);

async function oneOffer(slug = "a") {
  const store = await makeStore(slug);
  const product = await makeProduct();
  const offer = await makeOffer(store.id, product.id);
  return { store, product, offer };
}

describe("cari qiymət qaydaları", () => {
  it("UNKNOWN stok daxildir, amma təsdiqlənməyib kimi göstərilir", async () => {
    const { product, offer } = await oneOffer();
    await addPrice(offer.id, "2.00", { availability: "UNKNOWN" });
    const res = await getProduct(product.id);
    expect(res.body.minimum).toEqual({ price: "2.00", stores: ["a"] });
    expect(res.body.offers[0]).toMatchObject({ stockConfirmed: false, stockNote: "stok təsdiqlənməyib" });
  });

  it.each<[string, Partial<Prisma.PriceObservationUncheckedCreateInput>]>([
    ["stokda yoxdur", { availability: "OUT_OF_STOCK" }],
    ["şərtli (üzv) qiymət", { discountCondition: "OBA Plus üzvləri" }],
    ["48 saatdan köhnə", { observedAt: hoursAgo(49), sampleHour: hoursAgo(49) }],
    ["müddəti bitib", { validTo: hoursAgo(1) }],
    ["hələ başlamayıb", { validFrom: hoursAgo(-24) }],
    ["FIXTURE data live rejimdə", { provenance: "FIXTURE" }],
  ])("%s → minimum null", async (_name, extra) => {
    const { product, offer } = await oneOffer();
    await addPrice(offer.id, "2.00", extra);
    const res = await getProduct(product.id);
    expect(res.body.minimum).toBeNull();
    expect(res.body.offers).toEqual([]);
  });

  it("son müşahidə 'bitib'dirsə, köhnə qiymət istifadə olunmur", async () => {
    const { product, offer } = await oneOffer();
    await addPrice(offer.id, "2.00", { observedAt: hoursAgo(5), sampleHour: hoursAgo(5) });
    await addPrice(offer.id, "2.00", { availability: "OUT_OF_STOCK" });
    expect((await getProduct(product.id)).body.minimum).toBeNull();
  });

  it("son müşahidənin provenance-i uyğun deyilsə, köhnə qiymətə qayıdılmır", async () => {
    const { product, offer } = await oneOffer();
    await addPrice(offer.id, "2.00", { observedAt: hoursAgo(5), sampleHour: hoursAgo(5) });
    await addPrice(offer.id, "1.00", { provenance: "FIXTURE" });
    expect((await getProduct(product.id)).body.minimum).toBeNull();
  });

  it("THIRD_PARTY (Bravo/Wolt) qiyməti kataloqda görünür və məhsul minimumuna daxildir", async () => {
    const store = await makeStore("bravo");
    const product = await makeProduct();
    const offer = await makeOffer(store.id, product.id, "THIRD_PARTY");
    await addPrice(offer.id, "1.00");
    const catalog = await request(app).get("/products");
    expect(catalog.body.data[0].prices).toMatchObject([
      { store: { slug: "bravo" }, channel: "THIRD_PARTY", price: "1.00" },
    ]);
    expect((await getProduct(product.id)).body.minimum.price).toBe("1.00");
  });

  it("demo rejimi yalnız FIXTURE datanı görür", async () => {
    const { product, offer } = await oneOffer();
    await addPrice(offer.id, "2.00", { provenance: "FIXTURE" });
    expect(await findCurrentOffers([product.id], "demo")).toHaveLength(1);
    expect(await findCurrentOffers([product.id], "live")).toHaveLength(0);
  });

  it("bərabər minimumda bütün marketlər, bir marketdə ən ucuz offer", async () => {
    const product = await makeProduct();
    const a = await makeStore("a");
    const b = await makeStore("b");
    const c = await makeStore("c");
    await addPrice((await makeOffer(a.id, product.id)).id, "3.00");
    await addPrice((await makeOffer(a.id, product.id, "PDF")).id, "2.00");
    await addPrice((await makeOffer(b.id, product.id)).id, "2.00");
    await addPrice((await makeOffer(c.id, product.id)).id, "2.50");

    const res = await getProduct(product.id);
    expect(res.body.offers).toHaveLength(3);
    expect(res.body.minimum).toEqual({ price: "2.00", stores: ["a", "b"] });
  });

  it("deaktiv market cari nəticədən çıxır", async () => {
    const { store, product, offer } = await oneOffer();
    await addPrice(offer.id, "2.00");
    await prisma.store.update({ where: { id: store.id }, data: { isActive: false } });
    expect((await getProduct(product.id)).body.minimum).toBeNull();
  });
});

describe("son bilinən qiymət (yalnız göstəriş)", () => {
  it("təzə qiymət yoxdursa köhnəsi lastKnown-da görünür, amma minimum null qalır", async () => {
    const { product, offer } = await oneOffer();
    await addPrice(offer.id, "3.50", { observedAt: hoursAgo(100), sampleHour: hoursAgo(100), oldPrice: "5.00" });
    const res = await getProduct(product.id);
    expect(res.body.offers).toEqual([]);
    expect(res.body.minimum).toBeNull();
    expect(res.body.lastKnown).toHaveLength(1);
    expect(res.body.lastKnown[0]).toMatchObject({ price: "3.50" });
    expect(res.body.lastKnown[0].oldPrice).toBeNull(); // köhnə qiymət endirim kimi göstərilmir
    const list = await request(app).get("/products");
    expect(list.body.data[0].prices).toEqual([]);
    expect(list.body.data[0].lastKnown[0]).toMatchObject({ price: "3.50" });
  });

  it("təzə qiymət varsa lastKnown boşdur", async () => {
    const { product, offer } = await oneOffer();
    await addPrice(offer.id, "2.00");
    const res = await getProduct(product.id);
    expect(res.body.lastKnown).toEqual([]);
    const list = await request(app).get("/products");
    expect(list.body.data[0].lastKnown).toEqual([]);
  });

  it("stokda olmayan və ya şərtli qiymət köhnə kimi də göstərilmir", async () => {
    const { product, offer } = await oneOffer();
    await addPrice(offer.id, "3.50", { availability: "OUT_OF_STOCK", observedAt: hoursAgo(100), sampleHour: hoursAgo(100) });
    const res = await getProduct(product.id);
    expect(res.body.lastKnown).toEqual([]);
  });
});

describe("qiymət tarixçəsi", () => {
  const history = (id: string, from: string, to: string) =>
    request(app).get(`/products/${id}/price-history`).query({ from, to });

  it("[from, to) intervalı, artan sıra; deaktivasiyadan sonra da qalır", async () => {
    const { product, offer } = await oneOffer();
    for (const day of ["03", "01", "02"]) {
      const at = new Date(`2026-12-${day}T00:00:00Z`);
      await addPrice(offer.id, `${Number(day)}.00`, { observedAt: at, sampleHour: at });
    }
    await prisma.product.update({ where: { id: product.id }, data: { isActive: false } });

    const res = await history(product.id, "2026-12-01T00:00:00Z", "2026-12-03T00:00:00Z");
    expect(res.status).toBe(200);
    expect(res.body.data.map((r: { price: string }) => r.price)).toEqual(["1.00", "2.00"]);
  });

  it.each([
    ["90 gündən uzun", "2026-01-01T00:00:00Z", "2026-04-02T00:00:00Z"],
    ["tərs", "2026-12-10T00:00:00Z", "2026-12-01T00:00:00Z"],
    ["boş", "2026-12-01T00:00:00Z", "2026-12-01T00:00:00Z"],
  ])("%s interval → 400", async (_name, from, to) => {
    const { product } = await oneOffer();
    expect((await history(product.id, from, to)).status).toBe(400);
  });
});

describe("GET /deals", () => {
  it("yalnız cari şərtsiz endirimləri qaytarır", async () => {
    const store = await makeStore("a");
    const add = async (extra: Partial<Prisma.PriceObservationUncheckedCreateInput>) => {
      const offer = await makeOffer(store.id, (await makeProduct()).id);
      await addPrice(offer.id, "2.00", extra);
    };
    await add({ oldPrice: "3.00" });
    await add({}); // endirim yoxdur
    await add({ oldPrice: "3.00", discountCondition: "kartla" });

    const res = await request(app).get("/deals");
    expect(res.body.total).toBe(1);
    expect(res.body.data[0]).toMatchObject({ price: "2.00", oldPrice: "3.00" });
  });

  it("minDiscount: yalnız ən azı o qədər faiz endirimli olanlar; səhv dəyər 400", async () => {
    const store = await makeStore("a");
    for (const [price, old] of [["2.00", "4.00"], ["2.00", "3.00"], ["2.00", "2.50"]]) {
      await addPrice((await makeOffer(store.id, (await makeProduct()).id)).id, price, { oldPrice: old });
    }
    expect((await request(app).get("/deals?minDiscount=50")).body.total).toBe(1);
    expect((await request(app).get("/deals?minDiscount=30")).body.total).toBe(2);
    expect((await request(app).get("/deals")).body.total).toBe(3);
    expect((await request(app).get("/deals?minDiscount=0")).status).toBe(400);
  });

  it("store: yalnız seçilmiş marketin endirimləri; minDiscount ilə birlikdə işləyir", async () => {
    const [a, b] = [await makeStore("a"), await makeStore("b")];
    for (const [store, old] of [[a, "4.00"], [a, "2.50"], [b, "4.00"]] as const) {
      await addPrice((await makeOffer(store.id, (await makeProduct()).id)).id, "2.00", { oldPrice: old });
    }
    const res = await request(app).get("/deals?store=a");
    expect(res.body.total).toBe(2);
    expect(res.body.data.map((d: { store: { slug: string } }) => d.store.slug)).toEqual(["a", "a"]);
    expect((await request(app).get("/deals?store=a&minDiscount=50")).body.total).toBe(1);
    expect((await request(app).get("/deals?store=yoxdur")).body.total).toBe(0);
    expect((await request(app).get("/deals?store=A%20B")).status).toBe(400);
  });
});

describe("bir market eyni malı bir neçə dəfə yazıbsa", () => {
  const price = (store: string, value: string, old: string | null = null): CurrentPrice => ({
    productId: "p",
    offerId: `${store}-${value}`,
    channel: "WEB",
    store: { id: store, slug: store, name: store },
    price: new Db.Decimal(value),
    oldPrice: old ? new Db.Decimal(old) : null,
    stockConfirmed: false,
    observedAt: new Date(),
    sourceUrl: "https://example.com",
  });
  const shown = (offers: CurrentPrice[], store: string) =>
    cheapestPerStore(offers).filter((o) => o.store.id === store).map((o) => o.price.toFixed(2));

  it("başqa marketlərin qiymətinə yaxın olan qalır, köhnə ucuz elan gizlənir", () => {
    const offers = [price("a", "7.00"), price("a", "13.99"), price("b", "13.50"), price("c", "14.20")];
    expect(shown(offers, "a")).toEqual(["13.99"]);
  });

  it("endirimli qiymət yox, endirimsiz qiymət tutuşdurulur", () => {
    const offers = [price("a", "9.00", "14.00"), price("a", "10.00"), price("b", "11.00", "14.10")];
    expect(shown(offers, "a")).toEqual(["9.00"]);
  });

  it("başqa market yoxdursa ən ucuzu qalır", () => {
    expect(shown([price("a", "13.99"), price("a", "12.75")], "a")).toEqual(["12.75"]);
  });
});

describe("böyük kataloq (PostgreSQL-in 32 767 parametr həddi)", () => {
  it("33 000 təkliflə endirimlər, məhsullar və kateqoriyalar işləyir", async () => {
    const store = await makeStore("a");
    await prisma.$executeRaw`
      WITH p AS (
        INSERT INTO "Product" ("id", "name", "brand", "packSize", "packUnit", "category")
        SELECT gen_random_uuid(), 'Mal ' || g, 'M', 1, 'EA', 'diger' FROM generate_series(1, 33000) g
        RETURNING "id"
      ), o AS (
        INSERT INTO "StoreOffer" ("id", "storeId", "productId", "sourceKey", "rawName", "sourceUrl", "channel", "lastSeenAt")
        SELECT gen_random_uuid(), ${store.id}::uuid, "id", "id"::text, 'Mal', 'https://example.com', 'WEB', NOW() FROM p
        RETURNING "id"
      )
      INSERT INTO "PriceObservation" ("id", "offerId", "currentPrice", "oldPrice", "availability", "observedAt", "sampleHour", "provenance")
      SELECT gen_random_uuid(), "id", 1, 2, 'IN_STOCK', NOW(), DATE_TRUNC('hour', NOW()), 'LIVE' FROM o`;
    // Autovacuum yazı zamanı cədvəli boş sayıb pis plan seçdirə bilər, ona görə statistika yenilənir.
    await prisma.$executeRaw`ANALYZE "Product", "StoreOffer", "PriceObservation"`;

    const deals = await request(app).get("/deals?limit=2");
    expect(deals.status).toBe(200);
    expect(deals.body.total).toBe(33_000);

    for (const sortBy of ["popular", "name"]) {
      const products = await request(app).get(`/products?priced=true&sortBy=${sortBy}&limit=2`);
      expect(products.status).toBe(200);
      expect(products.body.total).toBe(33_000);
      expect(products.body.data).toHaveLength(2);
    }

    const categories = await request(app).get("/categories");
    expect(categories.body.data).toMatchObject([{ slug: "diger", count: 33_000 }]);
  }, 60_000);
});
