import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { bazarstoreAdapter, parseCategoryPage } from "../src/ingestion/bazarstore.adapter.js";
import { sizeFromName } from "../src/ingestion/size-from-name.js";
import { adapters } from "../src/ingestion/registry.js";
import { disabledAdapters } from "../src/ingestion/disabled-adapters.js";
import { prisma } from "../src/lib/prisma.js";
import { importFromStore } from "../src/services/import.service.js";
import { cleanDb } from "./helpers.js";

// Saytın HTML quruluşunu təqlid edən UYDURMA nümunə (real səhifə kopyalanmayıb).
const card = (id: string, name: string, price: string, extra = "", unit = "/ ədəd") => `
  <article class="pcard product-item" data-product-url="/numune-${id}"
    data-bzdl-item='{"item_id":"${id}","item_name":"${name}","item_brand":"NUMUNE"}'>
    <div class="pinfo"><h3 class="pname"><a href="/numune-${id}">${name}</a></h3></div>
    <div class="prow"><span class="new">${price} &#x20BC;</span><span class="unit">${unit}</span>${extra}</div>
  </article>`;

const html = `<div class="pgrid">
  ${card("1", "NUMUNE XAMA 180 Q 15%", "1,65", '<s class="old">1,99 &#x20BC;</s>')}
  ${card("2", "NUMUNE ALMA", "2,40", "", "/ kq")}
</div>`;

describe("parseCategoryPage", () => {
  it("ad, kod, brend, ölçü, cari və köhnə qiyməti oxuyur", () => {
    expect(parseCategoryPage(html)[0]).toEqual({
      sourceKey: "1",
      rawName: "NUMUNE XAMA 180 Q 15%",
      rawBrand: "NUMUNE",
      rawSize: "180 Q",
      sourceUrl: "https://bazarstore.az/numune-1",
      currentPrice: "1,65",
      oldPrice: "1,99",
      availability: "UNKNOWN",
    });
  });

  it("kq ilə satılan malda ölçü 1 kq-dır, köhnə qiymət yoxdur", () => {
    expect(parseCategoryPage(html)[1]).toMatchObject({ rawSize: "1 kq", oldPrice: undefined });
  });

  it("məhsul kartı yoxdursa boş siyahı", () => {
    expect(parseCategoryPage("<html><body>texniki işlər</body></html>")).toEqual([]);
  });
});

describe("sizeFromName", () => {
  it.each([
    ["SUD 1 L 3.2%", "1 L"],
    ["QATIQ 500QR", "500QR"],
    ["SU 1,5 LT", "1,5 LT"],
  ])("%s", (name, size) => {
    expect(sizeFromName(name)).toBe(size);
  });

  it.each(["SIRE 6X1 L", "YUMURTA SARI", "DEST 100 Q + 50 Q", "15 LAYLI SALFET"])(
    "əmin deyilsə götürmür: %s",
    (name) => {
      expect(sizeFromName(name)).toBeUndefined();
    },
  );
});

describe("import (şəbəkə əvəzlənib)", () => {
  beforeEach(cleanDb);
  afterEach(() => {
    adapters.clear();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });
  afterAll(() => prisma.$disconnect());

  it("defolt olaraq bağlıdır", () => {
    expect(adapters.has("bazarstore")).toBe(false);
    expect(disabledAdapters.has("bazarstore")).toBe(true);
  });

  it("açıq olanda LIVE qiymət yazır və yalnız bazarstore.az-a sorğu göndərir", async () => {
    const fetchSpy = vi.fn(async (_url: string) => new Response(html));
    vi.stubGlobal("fetch", fetchSpy);
    const store = await prisma.store.create({
      data: { slug: "bazarstore", name: "Bazarstore", baseUrl: "https://bazarstore.az" },
    });
    const disabled = disabledAdapters.get("bazarstore")!;
    disabledAdapters.delete("bazarstore");
    adapters.set("bazarstore", bazarstoreAdapter);

    try {
      const report = await importFromStore(store.id, { maxItems: 2 });

      expect(report).toMatchObject({ status: "ok", saved: 2, rejected: 0, truncated: true });
      expect(fetchSpy).toHaveBeenCalledTimes(1);
      expect(new URL(fetchSpy.mock.calls[0][0]).hostname).toBe("bazarstore.az");
      const prices = await prisma.priceObservation.findMany({ orderBy: { currentPrice: "asc" } });
      expect(prices.map((p) => [p.currentPrice.toFixed(2), p.provenance])).toEqual([
        ["1.65", "LIVE"],
        ["2.40", "LIVE"],
      ]);
    } finally {
      disabledAdapters.set("bazarstore", disabled);
    }
  });
});
