import type { StoreAdapter } from "../src/ingestion/store-adapter.js";

// UYDURMA data; şəbəkəyə çıxmır. Yalnız testlər üçündür.
export function fixtureOffer(sourceKey: string, extra: Record<string, unknown> = {}) {
  return {
    sourceKey,
    rawName: `FIXTURE ${sourceKey}`,
    sourceUrl: `https://fixture.example.com/${sourceKey}`,
    currentPrice: "2.50",
    availability: "UNKNOWN",
    ...extra,
  };
}

// Hər massiv bir səhifədir.
export function fixtureAdapter(pages: unknown[][], extra: Partial<StoreAdapter> = {}): StoreAdapter {
  return {
    storeSlug: "fixture-market",
    channel: "WEB",
    provenance: "FIXTURE",
    allowedHosts: ["fixture.example.com"],
    delayMs: 0,
    async fetchPage(page) {
      return { offers: pages[page - 1] ?? [], hasMore: page < pages.length };
    },
    ...extra,
  };
}
