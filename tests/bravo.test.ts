import { expect, it, vi } from "vitest";
import { bravoAdapter, bravoVenueUrl } from "../src/ingestion/bravo.adapter.js";
import { isAllowedUrl } from "../src/ingestion/fetch-from-source.js";
import { normalizedOfferSchema } from "../src/schemas/ingestion.schema.js";

const product = {
  id: "sku-1",
  name: "Məhsul 500 qr",
  price: 199,
  original_price: 249,
  images: [{ url: "https://imageproxy.wolt.com/assets/example" }],
};

function categoryPage(items: unknown[], nextPageToken: string | null = null) {
  return Response.json({ items, metadata: { next_page_token: nextPageToken } });
}

it("walks empty parent categories, URL-encodes the Wolt cursor and deduplicates products", async () => {
  const token = "a+b/=";
  const get = vi.fn<(url: string) => Promise<Response>>()
    .mockResolvedValueOnce(Response.json({
      categories: [{ slug: "parent", subcategories: [{ slug: "child" }] }],
    }))
    .mockResolvedValueOnce(categoryPage([]))
    .mockResolvedValueOnce(categoryPage([product], token))
    .mockResolvedValueOnce(categoryPage([
      product,
      { ...product, id: "sku-2", original_price: 199, sell_by_weight_config: { price_per_kg: 199 } },
    ]));

  expect(await bravoAdapter.fetchPage(1, get)).toEqual({ offers: [], hasMore: true });
  expect(await bravoAdapter.fetchPage(2, get)).toEqual({ offers: [], hasMore: true });
  const first = await bravoAdapter.fetchPage(3, get);
  expect(first.hasMore).toBe(true);
  expect(first.offers).toEqual([expect.objectContaining({
    sourceKey: "sku-1",
    rawName: "Məhsul 500 qr",
    rawSize: "500 qr",
    currentPrice: "1.99",
    oldPrice: "2.49",
    imageUrl: product.images[0].url,
    sourceUrl: `${bravoVenueUrl}/itemid-sku-1`,
  })]);
  const last = await bravoAdapter.fetchPage(4, get);
  expect(last).toEqual({
    offers: [expect.objectContaining({ sourceKey: "sku-2", rawSize: "1 kq", oldPrice: undefined })],
    hasMore: false,
  });
  const urls = get.mock.calls.map(([url]) => new URL(url));
  expect(urls[1].pathname).toMatch(/\/categories\/slug\/parent$/);
  expect(urls[2].pathname).toMatch(/\/categories\/slug\/child$/);
  expect(urls[3].searchParams.get("page_token")).toBe(token);
  expect(urls.every((url) => url.searchParams.get("language") === "az" &&
    isAllowedUrl(url.href, bravoAdapter.allowedHosts))).toBe(true);
  const offer = normalizedOfferSchema.parse(first.offers[0]);
  expect(isAllowedUrl(offer.sourceUrl, bravoAdapter.allowedHosts)).toBe(true);
});

it("fails explicitly when Wolt repeats a pagination token", async () => {
  const get = vi.fn<(url: string) => Promise<Response>>()
    .mockResolvedValueOnce(Response.json({ categories: [{ slug: "child" }] }))
    .mockResolvedValueOnce(categoryPage([product], "same"))
    .mockResolvedValueOnce(categoryPage([], "same"));

  await bravoAdapter.fetchPage(1, get);
  await bravoAdapter.fetchPage(2, get);
  await expect(bravoAdapter.fetchPage(3, get)).rejects.toThrow("Wolt səhifə tokeni təkrarlandı");
});
