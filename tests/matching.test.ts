import request from "supertest";
import { afterAll, afterEach, beforeEach, describe, expect, it } from "vitest";
import { app } from "../src/app.js";
import type { Prisma, Product } from "../src/generated/prisma/client.js";
import { adapters } from "../src/ingestion/registry.js";
import { signToken } from "../src/lib/jwt.js";
import { prisma } from "../src/lib/prisma.js";
import { isReliableGtin, parseSize, pickMatch } from "../src/services/matching.service.js";
import { fixtureAdapter, fixtureOffer } from "./fixture-adapter.js";
import { cleanDb } from "./helpers.js";
import { makeStore } from "./price-helpers.js";

// Nəzarət rəqəmi düzgün olan uydurma GTIN-lər.
const GTIN = "4760000000016";
const OTHER_GTIN = "4760000000023";

const product = (extra: Partial<Product> = {}): Product => ({
  id: "p1",
  name: "Süd",
  brand: "Milla",
  variant: "3.2%",
  packSize: 1000,
  packUnit: "ML",
  gtin: GTIN,
  isActive: true,
  category: null,
  createdAt: new Date(),
  ...extra,
});

const offer = { rawName: "SÜD  3,2%", rawBrand: "milla", rawSize: "1 L" };

describe("parseSize", () => {
  it.each([
    ["1 L", 1000, "ML"],
    ["500ml", 500, "ML"],
    ["0,5 kq", 500, "G"],
    ["70 qr", 70, "G"],
    ["10 ədəd", 10, "EA"],
    ["22.5 q", 23, "G"],
  ])("%s", (raw, packSize, packUnit) => {
    expect(parseSize(raw)).toEqual({ packSize, packUnit });
  });

  it.each(["6x1 L", "böyük", "0 q", "1.5 q", "1 metr"])("anlaşılmır: %s", (raw) => {
    expect(parseSize(raw)).toBeNull();
  });
});

describe("isReliableGtin", () => {
  it("düzgün nəzarət rəqəmi qəbul edilir", () => {
    expect(isReliableGtin(GTIN)).toBe(true);
  });

  it.each([
    ["səhv nəzarət rəqəmi", "4760000000014"],
    ["mağazadaxili kod (2 ilə başlayır)", "2000000000008"],
    ["qısa kod", "30015541x"],
  ])("%s rədd edilir", (_name, code) => {
    expect(isReliableGtin(code)).toBe(false);
  });
});

describe("pickMatch: GTIN", () => {
  it("eyni GTIN, ad fərqli olsa da eşləşir", () => {
    expect(pickMatch({ rawName: "başqa yazılış", rawGtin: GTIN }, [product()])).toBe("p1");
  });

  it.each(["2 L", "1 kq", "6x1 L"])("qablaşdırma ziddiyyəti (%s) → eşləşmir", (rawSize) => {
    expect(pickMatch({ ...offer, rawGtin: GTIN, rawSize }, [product()])).toBeNull();
  });

  it("deaktiv məhsula eşləşmir", () => {
    expect(pickMatch({ ...offer, rawGtin: GTIN }, [product({ isActive: false })])).toBeNull();
  });
});

describe("pickMatch: brend + ad + variant + ölçü", () => {
  it("dəqiq və tək namizəd eşləşir", () => {
    expect(pickMatch(offer, [product()])).toBe("p1");
  });

  it.each([
    ["başqa brend", { brand: "Azersud" }],
    ["başqa variant", { variant: "1.5%" }],
    ["başqa ölçü", { packSize: 500 }],
    ["başqa vahid", { packUnit: "G" as const }],
    ["oxşar, amma fərqli ad (fuzzy yoxdur)", { name: "Südü" }],
  ])("%s → eşləşmir", (_name, extra) => {
    expect(pickMatch(offer, [product(extra)])).toBeNull();
  });

  it("iki namizəd varsa (qeyri-müəyyən) eşləşmir", () => {
    expect(pickMatch(offer, [product(), product({ id: "p2", gtin: null })])).toBeNull();
  });

  it.each(["rawBrand", "rawSize"])("%s yoxdursa eşləşmir", (field) => {
    expect(pickMatch({ ...offer, [field]: undefined }, [product()])).toBeNull();
  });

  it("fərqli GTIN-li məhsula eşləşmir", () => {
    expect(pickMatch({ ...offer, rawGtin: OTHER_GTIN }, [product()])).toBeNull();
  });
});

describe("eşləşdirmə bazada", () => {
  const adminAuth = `Bearer ${signToken({ sub: "11111111-1111-4111-8111-111111111111", role: "ADMIN" })}`;
  const data: Prisma.ProductCreateInput = {
    name: "Süd",
    brand: "Milla",
    variant: "3.2%",
    packSize: 1000,
    packUnit: "ML",
    gtin: GTIN,
  };

  beforeEach(cleanDb);
  afterEach(() => adapters.clear());
  afterAll(() => prisma.$disconnect());

  it("import dəqiq uyğunu bağlayır, qalanını unmatched saxlayır", async () => {
    const milk = await prisma.product.create({ data });
    const store = await makeStore("fixture-market");
    adapters.set(
      "fixture-market",
      fixtureAdapter([
        [
          fixtureOffer("by-gtin", { rawGtin: GTIN }),
          fixtureOffer("by-identity", offer),
          fixtureOffer("other-size", { ...offer, rawSize: "2 L" }),
        ],
      ]),
    );

    await request(app).post(`/admin/stores/${store.id}/import`).set("Authorization", adminAuth);

    const saved = await prisma.storeOffer.findMany({ orderBy: { sourceKey: "asc" } });
    expect(saved.map((o) => [o.sourceKey, o.productId])).toEqual([
      ["by-gtin", milk.id],
      ["by-identity", milk.id],
      ["other-size", null],
    ]);
  });

  it("əl ilə yaradılan offer də avtomatik eşləşir", async () => {
    const milk = await prisma.product.create({ data });
    const store = await makeStore("a");

    const res = await request(app)
      .post("/admin/offers")
      .set("Authorization", adminAuth)
      .send({ ...offer, storeId: store.id, sourceKey: "1", sourceUrl: "https://example.com/1", channel: "MANUAL" });

    expect(res.body.productId).toBe(milk.id);
  });
});
