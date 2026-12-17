import { z } from "zod";
import { SourceError } from "./fetch-from-source.js";
import { sizeFromName } from "./size-from-name.js";
import type { StoreAdapter } from "./store-adapter.js";

const VENUE_SLUG = "bravo-hypermarket-koroglu";
export const bravoVenueUrl = `https://wolt.com/az/aze/baku/venue/${VENUE_SLUG}`;
const ASSORTMENT_URL =
  `https://consumer-api.wolt.com/consumer-api/consumer-assortment/v1/venues/slug/${VENUE_SLUG}/assortment`;

const categorySchema = z.object({
  slug: z.string().min(1),
  get subcategories() {
    return z.array(categorySchema).optional();
  },
});
const assortmentSchema = z.object({ categories: z.array(categorySchema).min(1) });
const categoryPageSchema = z.object({
  items: z.array(z.unknown()),
  metadata: z.object({ next_page_token: z.string().min(1).nullable() }),
});
const productSchema = z.object({
  id: z.string().min(1),
  name: z.string().trim().min(1),
  price: z.number().int().positive(),
  original_price: z.number().int().nullish(),
  images: z.array(z.object({ url: z.string() })).optional(),
  barcode_gtin: z.string().nullish(),
  sell_by_weight_config: z.object({ price_per_kg: z.number().int().positive() }).nullish(),
});

function categorySlugs(category: z.infer<typeof categorySchema>): string[] {
  return [category.slug, ...(category.subcategories ?? []).flatMap(categorySlugs)];
}

function parseOffer(raw: unknown) {
  const parsed = productSchema.safeParse(raw);
  if (!parsed.success) return {};

  const product = parsed.data;
  const imageUrl = product.images?.[0]?.url;
  const byWeight = product.sell_by_weight_config != null;
  return {
    sourceKey: product.id,
    rawName: product.name,
    rawSize: byWeight ? "1 kq" : sizeFromName(product.name),
    rawGtin: product.barcode_gtin?.trim() || undefined,
    // Wolt məhsul ID-sindən kanonik səhifəyə yönləndirir.
    sourceUrl: `${bravoVenueUrl}/itemid-${encodeURIComponent(product.id)}`,
    imageUrl: imageUrl && URL.parse(imageUrl)?.protocol === "https:" ? imageUrl : undefined,
    // Wolt qiymətləri qəpiklə verir. Çəkili məhsulun qiyməti 1 kq üçündür.
    currentPrice: (product.price / 100).toFixed(2),
    oldPrice: product.original_price && product.original_price > product.price
      ? (product.original_price / 100).toFixed(2)
      : undefined,
    availability: "UNKNOWN",
  };
}

type Get = Parameters<StoreAdapter["fetchPage"]>[1];
type Walk = {
  categories: string[];
  index: number;
  nextToken: string | null;
  tokens: Set<string>;
  seenItems: Set<string>;
};

// importFromStore hər import üçün ayrıca get funksiyası yaradır.
const walks = new WeakMap<Get, Walk>();

async function readJson(get: Get, url: URL): Promise<unknown> {
  url.searchParams.set("language", "az");
  const response = await get(url.href);
  try {
    return await response.json();
  } catch {
    throw new SourceError("Wolt cavabı JSON formatında oxunmadı");
  }
}

export const bravoAdapter: StoreAdapter = {
  storeSlug: "bravo",
  channel: "THIRD_PARTY",
  provenance: "LIVE",
  allowedHosts: ["consumer-api.wolt.com", "wolt.com"],
  async fetchPage(page, get) {
    if (page === 1) {
      const result = assortmentSchema.safeParse(await readJson(get, new URL(ASSORTMENT_URL)));
      if (!result.success) throw new SourceError("Wolt kataloqunda kateqoriyalar tapılmadı");
      const categories = [...new Set(result.data.categories.flatMap(categorySlugs))];
      walks.set(get, { categories, index: 0, nextToken: null, tokens: new Set(), seenItems: new Set() });
      return { offers: [], hasMore: true };
    }

    const walk = walks.get(get);
    if (!walk) throw new SourceError("Wolt kataloqunun gəzintisi başladılmayıb");
    const slug = walk.categories[walk.index];
    const url = new URL(`${ASSORTMENT_URL}/categories/slug/${encodeURIComponent(slug)}`);
    if (walk.nextToken) url.searchParams.set("page_token", walk.nextToken);

    const result = categoryPageSchema.safeParse(await readJson(get, url));
    if (!result.success) throw new SourceError(`Wolt kateqoriyasının cavabı dəyişib: ${slug}`);
    const { items, metadata } = result.data;
    const nextToken = metadata.next_page_token;
    if (nextToken) {
      if (walk.tokens.has(nextToken)) throw new SourceError(`Wolt səhifə tokeni təkrarlandı: ${slug}`);
      walk.tokens.add(nextToken);
    } else {
      walk.index++;
      walk.tokens.clear();
    }
    walk.nextToken = nextToken;

    const offers = [];
    for (const item of items) {
      const offer = parseOffer(item);
      if (offer.sourceKey) {
        if (walk.seenItems.has(offer.sourceKey)) continue;
        walk.seenItems.add(offer.sourceKey);
      }
      offers.push(offer);
    }
    const hasMore = walk.index < walk.categories.length;
    if (!hasMore) {
      walks.delete(get);
      if (walk.seenItems.size === 0 && offers.length === 0) {
        throw new SourceError("Wolt kataloqunda məhsul tapılmadı");
      }
    }
    return { offers, hasMore };
  },
};
