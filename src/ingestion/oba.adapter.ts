import { load } from "cheerio";
import { walkCategories } from "./category-walker.js";
import { sizeFromName } from "./size-from-name.js";
import type { StoreAdapter } from "./store-adapter.js";

// oba.az-ın açıq kataloq səhifəsi (robots.txt yalnız /wp-admin/ qadağan edir).
// Saytda SKU və ayrıca məhsul səhifəsi yoxdur, ona görə açar kimi məhsulun adı götürülür.
const CATALOG = "https://oba.az/products/";
// Bir sorğuya 24 məhsul gəlir. Saytın öz düyməsi 30 addımla gedib bəzilərini buraxır.
const PAGE_SIZE = 24;

function size(name: string) {
  // "ALMA, kq" → çəki ilə satılır; "1.82-2 kq" → dəqiq ölçü bilinmir.
  if (/,\s*(kq|kg)$/i.test(name)) return "1 kq";
  if (/\d\s*-\s*\d+([.,]\d+)?\s*(kq|kg|qr|gr|q|ml|l)$/i.test(name)) return undefined;
  return sizeFromName(name);
}

export function parseObaPage(html: string) {
  const $ = load(html);
  return $("a:has(h3):has(.price-color)")
    .toArray()
    .map((element) => {
      const card = $(element);
      const name = card.find("h3").first().text().replace(/\s+/g, " ").replace(/ ,/g, ",").trim();
      const image = card.find("figure img").attr("src");
      return {
        sourceKey: name.toLowerCase(),
        rawName: name,
        rawSize: size(name),
        sourceUrl: CATALOG,
        // "Logoba" faylı şəkil yoxdur deməkdir.
        imageUrl: image?.startsWith("https://") && !image.includes("/Logoba") ? image : undefined,
        currentPrice: card.find(".price-color span").first().text().trim(),
        availability: "UNKNOWN", // sayt stok göstərmir
      };
    });
}

export const obaAdapter: StoreAdapter = {
  storeSlug: "oba",
  channel: "WEB",
  provenance: "LIVE",
  allowedHosts: ["oba.az"],
  delayMs: 800,
  fetchPage: walkCategories(
    ["all"],
    (_category, page) => `${CATALOG}?type=&sort=a&start=${(page - 1) * PAGE_SIZE}&brand=&filter=`,
    (html) => {
      const offers = parseObaPage(html);
      return { offers, hasNext: offers.length >= PAGE_SIZE };
    },
  ),
};
