import request from "supertest";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { app } from "../src/app.js";
import { signToken } from "../src/lib/jwt.js";
import { prisma } from "../src/lib/prisma.js";
import { cleanDb, createOffer, observation } from "./helpers.js";

const someId = "11111111-1111-4111-8111-111111111111";
const adminAuth = `Bearer ${signToken({ sub: someId, role: "ADMIN" })}`;
const userAuth = `Bearer ${signToken({ sub: someId, role: "USER" })}`;

const adminPost = (url: string, body: object) =>
  request(app).post(url).set("Authorization", adminAuth).send(body);
const adminPatch = (url: string, body: object) =>
  request(app).patch(url).set("Authorization", adminAuth).send(body);

const product = { name: "Süd 3.2%", brand: "Milla", packSize: 1000, packUnit: "ML" as const };

beforeEach(cleanDb);
afterAll(() => prisma.$disconnect());

describe("admin icazəsi", () => {
  it("token yoxdur → 401, USER → 403, heç nə yaranmır", async () => {
    expect((await request(app).post("/admin/products").send(product)).status).toBe(401);
    const asUser = await request(app).post("/admin/products").set("Authorization", userAuth).send(product);
    expect(asUser.status).toBe(403);
    expect(await prisma.product.count()).toBe(0);
  });
});

describe("null simvolu", () => {
  it("query-də → 400, 500 yox", async () => {
    expect((await request(app).get("/products?q=%00")).status).toBe(400);
  });

  it("body-də → 400, heç nə yazılmır", async () => {
    const res = await adminPost("/admin/products", { ...product, name: "a\u0000b" });
    expect(res.status).toBe(400);
    expect(await prisma.product.count()).toBe(0);
  });
});

describe("marketlər", () => {
  const store = { slug: "bazarstore", name: "Bazarstore", baseUrl: "https://bazarstore.az" };

  it("ADMIN yaradır, təkrar slug → 409", async () => {
    expect((await adminPost("/admin/stores", store)).status).toBe(201);
    expect((await adminPost("/admin/stores", store)).status).toBe(409);
  });

  it("deaktiv market siyahıdan çıxır, tarixçə qalır", async () => {
    const { store, offer } = await createOffer();
    await prisma.priceObservation.create({ data: observation(offer.id) });
    expect((await request(app).get("/stores")).body).toHaveLength(1);

    expect((await adminPatch(`/admin/stores/${store.id}`, { isActive: false })).status).toBe(200);

    expect((await request(app).get("/stores")).body).toHaveLength(0);
    expect(await prisma.priceObservation.count()).toBe(1);
  });

  it("olmayan market → 404, boş body → 400", async () => {
    expect((await adminPatch(`/admin/stores/${someId}`, { name: "X" })).status).toBe(404);
    expect((await adminPatch(`/admin/stores/${someId}`, {})).status).toBe(400);
  });
});

describe("məhsullar", () => {
  async function seedProducts() {
    // createdAt açıq verilir: eyni millisaniyədə yaranan məhsullar sıralamanı təsadüfi edirdi.
    const rows = [["Çay", "Azercay"], ["Süd", "Milla"], ["Qatıq", "Milla"], ["Un", "Bismak"]];
    for (const [i, [name, brand]] of rows.entries()) {
      await prisma.product.create({ data: { ...product, name, brand, createdAt: new Date(Date.UTC(2026, 0, 1 + i)) } });
    }
  }
  const names = (body: { data: { name: string }[] }) => body.data.map((p) => p.name);

  it("pagination işləyir", async () => {
    await seedProducts();
    const res = await request(app).get("/products?page=2&limit=3");
    expect(res.body).toMatchObject({ page: 2, limit: 3, total: 4 });
    expect(res.body.data).toHaveLength(1);
  });

  it("q və brand filtrləri böyük-kiçik hərfə baxmır", async () => {
    await seedProducts();
    expect(names((await request(app).get("/products?q=qat")).body)).toEqual(["Qatıq"]);
    expect((await request(app).get("/products?brand=milla")).body.total).toBe(2);
  });

  it("createdAt üzrə azalan sıralayır", async () => {
    await seedProducts();
    const res = await request(app).get("/products?sortBy=createdAt&order=desc");
    expect(names(res.body)[0]).toBe("Un");
  });

  it.each(["limit=101", "limit=0", "page=0", "sortBy=gtin", "order=random"])(
    "%s → 400",
    async (query) => {
      expect((await request(app).get(`/products?${query}`)).status).toBe(400);
    },
  );

  it("deaktiv məhsul siyahıda və detalda görünmür", async () => {
    const created = await adminPost("/admin/products", product);
    expect(created.status).toBe(201);
    expect((await request(app).get(`/products/${created.body.id}`)).status).toBe(200);

    await adminPatch(`/admin/products/${created.body.id}`, { isActive: false });

    expect((await request(app).get(`/products/${created.body.id}`)).status).toBe(404);
    expect((await request(app).get("/products")).body.total).toBe(0);
  });

  it("təkrar GTIN → 409", async () => {
    await adminPost("/admin/products", { ...product, gtin: "4760000000001" });
    const res = await adminPost("/admin/products", { ...product, gtin: "4760000000001" });
    expect(res.status).toBe(409);
  });

  it("səhv id formatı → 400", async () => {
    expect((await request(app).get("/products/abc")).status).toBe(400);
  });
});

describe("offer uyğunlaşdırma", () => {
  it("unmatched filtri və ADMIN təsdiqi", async () => {
    const { offer, product } = await createOffer();
    await prisma.storeOffer.update({ where: { id: offer.id }, data: { productId: null } });

    const unmatched = await request(app).get("/admin/offers?unmatched=true").set("Authorization", adminAuth);
    expect(unmatched.body.total).toBe(1);

    const res = await adminPatch(`/admin/offers/${offer.id}/match`, { productId: product.id });
    expect(res.status).toBe(200);
    expect(res.body.productId).toBe(product.id);

    const after = await request(app).get("/admin/offers?unmatched=true").set("Authorization", adminAuth);
    expect(after.body.total).toBe(0);
  });

  it("olmayan offer və ya məhsul → 404", async () => {
    const { offer, product } = await createOffer();
    expect((await adminPatch(`/admin/offers/${someId}/match`, { productId: product.id })).status).toBe(404);
    expect((await adminPatch(`/admin/offers/${offer.id}/match`, { productId: someId })).status).toBe(404);
  });
});

describe("offer yaratma", () => {
  async function offerBody() {
    const { store } = await createOffer();
    return {
      storeId: store.id,
      sourceKey: "manual-1",
      rawName: "MILLA SUD 1L",
      sourceUrl: "https://example.com/milla",
      channel: "MANUAL",
    };
  }

  it("ADMIN offer yaradır və dərhal ona qiymət yaza bilir", async () => {
    const created = await adminPost("/admin/offers", await offerBody());
    expect(created.status).toBe(201);
    expect(created.body.productId).toBeNull();

    const price = await adminPost(`/admin/offers/${created.body.id}/observations`, {
      currentPrice: "2.50",
      availability: "UNKNOWN",
    });
    expect(price.status).toBe(201);
  });

  it("təkrar sourceKey → 409", async () => {
    const body = await offerBody();
    await adminPost("/admin/offers", body);
    expect((await adminPost("/admin/offers", body)).status).toBe(409);
  });

  it("olmayan və ya deaktiv market, olmayan məhsul → 404", async () => {
    const body = await offerBody();
    expect((await adminPost("/admin/offers", { ...body, storeId: someId })).status).toBe(404);
    expect((await adminPost("/admin/offers", { ...body, productId: someId })).status).toBe(404);
    await prisma.store.update({ where: { id: body.storeId }, data: { isActive: false } });
    expect((await adminPost("/admin/offers", body)).status).toBe(404);
  });

  it("səhv body → 400, USER → 403", async () => {
    const body = await offerBody();
    expect((await adminPost("/admin/offers", { ...body, sourceUrl: "abc" })).status).toBe(400);
    const asUser = await request(app).post("/admin/offers").set("Authorization", userAuth).send(body);
    expect(asUser.status).toBe(403);
  });
});

describe("manual qiymət", () => {
  const body = { currentPrice: "2.5", oldPrice: "3.00", availability: "UNKNOWN" };
  const url = (id: string) => `/admin/offers/${id}/observations`;

  it("MANUAL kimi saxlanır, saat UTC-yə yuvarlaqlaşır", async () => {
    const { offer } = await createOffer();
    const res = await adminPost(url(offer.id), { ...body, observedAt: "2026-12-10T14:35:20+04:00" });
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({
      provenance: "MANUAL",
      currentPrice: "2.50",
      oldPrice: "3.00",
      sampleHour: "2026-12-10T10:00:00.000Z",
    });
  });

  it("eyni saatda ikinci yazılış → 409, birincisi qalır", async () => {
    const { offer } = await createOffer();
    await adminPost(url(offer.id), { ...body, observedAt: "2026-12-10T10:05:00Z" });
    const second = await adminPost(url(offer.id), {
      ...body,
      currentPrice: "1.00",
      observedAt: "2026-12-10T10:55:00Z",
    });
    expect(second.status).toBe(409);
    const saved = await prisma.priceObservation.findMany();
    expect(saved).toHaveLength(1);
    expect(saved[0].currentPrice.toFixed(2)).toBe("2.50");
  });

  it.each([
    ["sıfır qiymət", { currentPrice: "0" }],
    ["mənfi qiymət", { currentPrice: "-1" }],
    ["3 onluq", { currentPrice: "1.999" }],
    ["rəqəm tipi", { currentPrice: 2.5 }],
    ["oldPrice böyük deyil", { oldPrice: "2.50" }],
    ["gələcək tarix", { observedAt: "2999-01-01T00:00:00Z" }],
    ["tərs validity", { validFrom: "2026-12-10T00:00:00Z", validTo: "2026-12-01T00:00:00Z" }],
  ])("%s → 400", async (_name, change) => {
    const { offer } = await createOffer();
    expect((await adminPost(url(offer.id), { ...body, ...change })).status).toBe(400);
    expect(await prisma.priceObservation.count()).toBe(0);
  });

  it("olmayan offer → 404", async () => {
    expect((await adminPost(url(someId), body)).status).toBe(404);
  });
});
