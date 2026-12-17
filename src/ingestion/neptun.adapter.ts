import { load } from "cheerio";
import { walkCategories } from "./category-walker.js";
import { sizeFromName } from "./size-from-name.js";
import type { StoreAdapter } from "./store-adapter.js";

// neptun.az-ın açıq kateqoriya səhifələri. robots.txt onları və ?page= parametrini
// qadağan etmir (?limit= və ?sort= qadağandır, istifadə olunmur).
const BASE = "https://neptun.az";
// Alkoqol və tütün götürülmür; "ickiler" ümumi səhifəsi boşdur, ona görə alt kateqoriyalar yazılıb.
const CATEGORIES = [
  "sud-mehsullari",
  "erzaq-mehsullari",
  "meyve-terevez-quru-meyveler",
  "et-toyuq-deniz-mehsullari",
  "qastronom",
  "ickiler/cay",
  "ickiler/kofe-kakao",
  "ickiler/meyve-sulari",
  "ickiler/kompotlar",
  "ickiler/sular",
  "ickiler/kolalar",
  "ickiler/soyuq-cay",
  "ickiler/enerji-icecek",
  "sirniyyat-cay-kofe-diabet",
  "yuyucu-temizleyici-vasiteler",
];
const PAGE_SIZE = 12;

// "2.39₼" → "2.39"
const price = (text: string) => text.replace(/[^\d.,]/g, "");

export function parseNeptunPage(html: string) {
  const $ = load(html);
  return $(".product-layout")
    .toArray()
    .map((element) => {
      const card = $(element);
      const link = card.find("h4 a").first();
      const name = link.text().replace(/\s+/g, " ").trim();
      const image = card.find(".product-image-container img").first();
      const box = card.find(".price").first();
      const current = box.find(".price-new").text() || box.text();
      return {
        // Saytın məhsul nömrəsi "səbətə at" düyməsindədir.
        sourceKey: card.html()?.match(/cart\.add\('(\d+)'/)?.[1] ?? card.html()?.match(/product_id=(\d+)/)?.[1],
        rawName: name,
        rawSize: sizeFromName(name),
        sourceUrl: link.attr("href"),
        imageUrl: image.attr("data-src") || image.attr("src") || undefined,
        currentPrice: price(current),
        oldPrice: price(box.find(".price-old").text()) || undefined,
        availability: "UNKNOWN", // siyahı səhifəsi stok göstərmir
      };
    });
}

export const neptunAdapter: StoreAdapter = {
  storeSlug: "neptun",
  channel: "WEB",
  provenance: "LIVE",
  allowedHosts: ["neptun.az"],
  delayMs: 800,
  fetchPage: walkCategories(
    CATEGORIES,
    (category, page) => `${BASE}/${category}${page > 1 ? `?page=${page}` : ""}`,
    (html) => {
      const offers = parseNeptunPage(html);
      return { offers, hasNext: offers.length >= PAGE_SIZE };
    },
  ),
};
