import { load } from "cheerio";
import { walkCategories } from "./category-walker.js";
import { sizeFromName } from "./size-from-name.js";
import type { StoreAdapter } from "./store-adapter.js";

// bazarstore.az-ın açıq kateqoriya səhifələri (robots.txt onları qadağan etmir).
// Qiymətlər ONLAYN mağazanın qiymətləridir, rəf qiyməti ilə fərqlənə bilər.
const BASE = "https://bazarstore.az";
const CATEGORIES = [
  "sud-seher-yemeyi",
  "temel-qida",
  "ickiler",
  "atisdirmaliq",
  "meyve-terevez",
  "et-toyuq-baliq",
  "tort-bismeler-corek",
  "deterjan-temizlik",
  "baxim-kosmetik-sagliq",
  "usaq-bezi",
  "usaq-baxim-mehsullari",
  "usaq-qidasi",
  "diyetik-mehsullar",
  "heyvan-yemleri",
];

// "1,65 ₼" → "1,65". Düzgünlüyü sonra Zod yoxlayır.
const priceText = (value: string) => value.replace(/[^\d.,]/g, "");

export function parseCategoryPage(html: string) {
  const $ = load(html);

  return $("article.product-item")
    .toArray()
    .map((element) => {
      const card = $(element);
      let info: { item_id?: string; item_brand?: string } = {};
      try {
        info = JSON.parse(card.attr("data-bzdl-item") ?? "{}");
      } catch {
        // sourceKey boş qalır və təklif hesabatda "rədd edildi" kimi görünür.
      }

      const name = card.find(".pname").text().trim();
      const path = card.attr("data-product-url");
      const oldPrice = priceText(card.find(".prow s.old").text());
      // "/ kq" → qiymət 1 kiloqram üçündür.
      const perKg = card.find(".prow .unit").text().includes("kq");

      return {
        sourceKey: info.item_id,
        rawName: name,
        rawBrand: info.item_brand || undefined,
        rawSize: perKg ? "1 kq" : sizeFromName(name),
        sourceUrl: path ? new URL(path, BASE).href : undefined,
        imageUrl: card.find(".pimg img").attr("src") || undefined,
        currentPrice: priceText(card.find(".prow .new").text()),
        oldPrice: oldPrice || undefined,
        // Siyahı səhifəsində stok göstərilmir.
        availability: "UNKNOWN",
      };
    });
}

export const bazarstoreAdapter: StoreAdapter = {
  storeSlug: "bazarstore",
  channel: "WEB",
  provenance: "LIVE",
  allowedHosts: ["bazarstore.az"],
  delayMs: 800,
  timeoutMs: 30_000,
  fetchPage: walkCategories(
    CATEGORIES,
    (category, page) => `${BASE}/${category}?pagesize=20&pagenumber=${page}`,
    (html, page) => ({
      offers: parseCategoryPage(html),
      // Səhifədə növbəti səhifəyə link varsa davam edirik.
      hasNext: new RegExp(`pagenumber=${page + 1}(?!\\d)`).test(html),
    }),
  ),
};
