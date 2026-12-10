import request from "supertest";
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { app } from "../src/app.js";
import { adapters } from "../src/ingestion/registry.js";
import { signToken } from "../src/lib/jwt.js";
import { prisma } from "../src/lib/prisma.js";
import { fixtureAdapter, fixtureOffer } from "./fixture-adapter.js";
import { cleanDb } from "./helpers.js";

const someId = "11111111-1111-4111-8111-111111111111";
const adminAuth = `Bearer ${signToken({ sub: someId, role: "ADMIN" })}`;
const userAuth = `Bearer ${signToken({ sub: someId, role: "USER" })}`;

let storeId: string;

const runImport = (body?: object, id = storeId) =>
  request(app).post(`/admin/stores/${id}/import`).set("Authorization", adminAuth).send(body);

const use = (...args: Parameters<typeof fixtureAdapter>) =>
  adapters.set("fixture-market", fixtureAdapter(...args));

beforeEach(async () => {
  await cleanDb();
  const store = await prisma.store.create({
    data: { slug: "fixture-market", name: "FIXTURE Market", baseUrl: "https://fixture.example.com" },
  });
  storeId = store.id;
});
afterEach(() => {
  adapters.clear();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});
afterAll(() => prisma.$disconnect());

// Saatın ortasına sabitləyirik ki, test saat sərhədinə düşməsin.
function freezeMidHour() {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date().setUTCMinutes(30, 0, 0));
}

describe("import icazəsi", () => {
  it("token yoxdur → 401, USER → 403, heç nə yazılmır", async () => {
    use([[fixtureOffer("a")]]);
    const url = `/admin/stores/${storeId}/import`;
    expect((await request(app).post(url)).status).toBe(401);
    expect((await request(app).post(url).set("Authorization", userAuth)).status).toBe(403);
    expect(await prisma.storeOffer.count()).toBe(0);
  });

  it("allowlist-də adapter yoxdur → 409", async () => {
    const res = await runImport();
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe("NO_APPROVED_ADAPTER");
  });

  it("olmayan və ya deaktiv market → 404", async () => {
    use([[fixtureOffer("a")]]);
    expect((await runImport({}, someId)).status).toBe(404);
    await prisma.store.update({ where: { id: storeId }, data: { isActive: false } });
    expect((await runImport()).status).toBe(404);
  });

  it.each([{ maxItems: 0 }, { maxItems: 501 }, { url: "https://evil.example.com" }])(
    "səhv body %o → 400",
    async (body) => {
      use([[fixtureOffer("a")]]);
      expect((await runImport(body)).status).toBe(400);
    },
  );
});

describe("yazılış", () => {
  it("offer unmatched yaranır, qiymət Decimal, channel və provenance saxlanır", async () => {
    use([[fixtureOffer("a", { currentPrice: "2,49", oldPrice: "3.10", rawBrand: "FIXTURE" })]]);

    const res = await runImport();

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ status: "ok", received: 1, saved: 1, rejected: 0, truncated: false });
    const offer = await prisma.storeOffer.findFirstOrThrow({ include: { observations: true } });
    expect(offer).toMatchObject({ productId: null, channel: "WEB", rawBrand: "FIXTURE" });
    const [saved] = offer.observations;
    expect(saved.currentPrice.toFixed(2)).toBe("2.49");
    expect(saved.oldPrice?.toFixed(2)).toBe("3.10");
    expect(saved.provenance).toBe("FIXTURE");
    expect(saved.sampleHour.getUTCMinutes()).toBe(0);
  });

  it("təkrar import eyni saatda dublikat yaratmır, ilk qiymət qalır", async () => {
    freezeMidHour();
    use([[fixtureOffer("a", { currentPrice: "2.50" })]]);
    await runImport();
    use([[fixtureOffer("a", { currentPrice: "9.99" })]]);

    const res = await runImport();

    expect(res.body).toMatchObject({ saved: 0, duplicates: 1 });
    const observations = await prisma.priceObservation.findMany();
    expect(observations).toHaveLength(1);
    expect(observations[0].currentPrice.toFixed(2)).toBe("2.50");
  });

  it("növbəti saatda yeni müşahidə yazılır", async () => {
    freezeMidHour();
    use([[fixtureOffer("a")]]);
    await runImport();
    vi.setSystemTime(Date.now() - 60 * 60 * 1000);

    expect((await runImport()).body.saved).toBe(1);
    expect(await prisma.priceObservation.count()).toBe(2);
    expect(await prisma.storeOffer.count()).toBe(1);
  });

  it("paralel importlar bir offer və bir müşahidə saxlayır", async () => {
    freezeMidHour();
    use([[fixtureOffer("a"), fixtureOffer("b")]]);

    const results = await Promise.all(Array.from({ length: 4 }, () => runImport()));

    expect(results.map((r) => r.body.rejected)).toEqual([0, 0, 0, 0]);
    expect(results.reduce((sum, r) => sum + r.body.saved, 0)).toBe(2);
    expect(await prisma.storeOffer.count()).toBe(2);
    expect(await prisma.priceObservation.count()).toBe(2);
  });

  it("ADMIN-in etdiyi uyğunlaşdırma təkrar importda qalır", async () => {
    use([[fixtureOffer("a")]]);
    await runImport();
    const product = await prisma.product.create({
      data: { name: "FIXTURE Süd", brand: "FIXTURE", packSize: 1000, packUnit: "ML" },
    });
    await prisma.storeOffer.updateMany({ data: { productId: product.id } });

    await runImport();

    expect((await prisma.storeOffer.findFirstOrThrow()).productId).toBe(product.id);
  });
});

describe("səhv data", () => {
  it("səhv təkliflər rədd edilir, düzgün olan yazılır", async () => {
    use([
      [
        fixtureOffer("good"),
        fixtureOffer("zero", { currentPrice: "0" }),
        fixtureOffer("number", { currentPrice: 2.5 }),
        fixtureOffer("old", { oldPrice: "1.00" }),
        fixtureOffer("no-stock-field", { availability: undefined }),
        fixtureOffer("foreign", { sourceUrl: "https://evil.example.com/x" }),
        null,
      ],
    ]);

    const res = await runImport();

    expect(res.body).toMatchObject({ status: "partial", received: 7, saved: 1, rejected: 6 });
    expect(res.body.errors).toHaveLength(6);
    expect(res.body.errors[0].sourceKey).toBe("zero");
    expect(await prisma.storeOffer.count()).toBe(1);
  });
});

describe("limit və xətalar", () => {
  it("maxItems-dən artıq yazmır və truncated bildirir", async () => {
    use([[fixtureOffer("a"), fixtureOffer("b")], [fixtureOffer("c")]]);

    const res = await runImport({ maxItems: 1 });

    expect(res.body).toMatchObject({ received: 1, saved: 1, truncated: true });
    expect(await prisma.storeOffer.count()).toBe(1);
  });

  it("bütün səhifələri oxuyur", async () => {
    use([[fixtureOffer("a")], [fixtureOffer("b")]]);
    expect((await runImport()).body).toMatchObject({ saved: 2, truncated: false });
  });

  it("sonsuz səhifələmə 20 səhifədə dayanır", async () => {
    const fetchPage = vi.fn(async () => ({ offers: [], hasMore: true }));
    use([], { fetchPage });

    expect((await runImport()).body.truncated).toBe(true);
    expect(fetchPage).toHaveBeenCalledTimes(20);
  });

  it("mənbə xəta verəndə heç bir müşahidə yazılmır", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("", { status: 500 })));
    use([], {
      async fetchPage(_page, get) {
        await get("https://fixture.example.com/list");
        return { offers: [fixtureOffer("a")], hasMore: false };
      },
    });

    const res = await runImport();

    expect(res.body).toMatchObject({ status: "failed", saved: 0 });
    expect(res.body.errors[0].message).toContain("500");
    expect(await prisma.priceObservation.count()).toBe(0);
  });

  it("ikinci səhifə yıxılsa birinci qalır, daxili xəta mətni sızmır", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    use([], {
      async fetchPage(page) {
        if (page === 2) throw new Error("secret internal detail");
        return { offers: [fixtureOffer("a")], hasMore: true };
      },
    });

    const res = await runImport();

    expect(res.body).toMatchObject({ status: "partial", saved: 1 });
    expect(JSON.stringify(res.body)).not.toContain("secret");
  });
});
