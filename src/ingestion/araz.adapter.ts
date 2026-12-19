import { z } from "zod";
import { walkCategories } from "./category-walker.js";
import { SourceError } from "./fetch-from-source.js";
import { sizeFromName } from "./size-from-name.js";
import type { StoreAdapter } from "./store-adapter.js";

// arazmarket.az-ın açıq kateqoriya səhifələri. Saytın /api/ ünvanları robots.txt-də
// qadağandır, onlara toxunulmur: məlumat səhifənin öz HTML-inin içindədir.
// Sayt özü yazır ki, onlayn və mağaza qiymətləri fərqlənə bilər.
const BASE = "https://www.arazmarket.az/az";
// Sıralama verilməyəndə səhifələr üst-üstə düşür: eyni məhsul iki dəfə gəlir, başqası heç gəlmir
// (43 məhsuldan 30-u). Əlifba sırası ilə hamısı bir dəfə gəlir, ona görə əsas bölmələr kifayətdir.
const SORT = "sort_field=title&sort_dir=asc";
// Spirtli içki, tütün, ev əşyaları, xırdavat və dəftərxana götürülmür.
const CATEGORIES = [
  "ag-et-mehsullari-65",
  "et-mehsullari-4139",
  "baliq-mehsullari-170",
  "usaq-qidasi-ve-qulluq-vasiteleri-207",
  "temizlik-322",
  "sirniyyat-605",
  "sud-ve-emal-olunmus-et-mehsullari-884",
  "saglam-yasam-1140",
  "meyve-terevez-bitkiler-1325",
  "quru-qida-1446",
  "kosmetika-ve-qulluq-vasiteleri-1838",
  "konservlesdirilmis-mehsullar-1869",
  "ketrinq-take-away-1879",
  "heyvan-yemekleri-ve-qulluq-mehsullari-1913",
  "donmus-2386",
  "corek-ve-mayali-memulatlar-2489",
  "araz-un-memulatlari-2533",
  "yumurta-4151",
  "quru-meyve-ve-cerezler-1",
  "spirtsiz-ickiler-1027",
];

const productSchema = z.object({
  title: z.string(),
  slug: z.string(),
  barcode: z.string(), // Araz-ın daxili məhsul kodu (GTIN deyil)
  sales_price: z.string(),
  discount_price: z.string(),
  is_discount: z.boolean(),
  images: z.array(z.string()).optional(),
});

// Next.js səhifə məlumatını self.__next_f.push([1,"..."]) hissələrində göndərir.
function pageData(html: string) {
  const chunks = html.matchAll(/self\.__next_f\.push\(\[1,("(?:[^"\\]|\\.)*")\]\)/g);
  return [...chunks].map((match) => JSON.parse(match[1]) as string).join("");
}

// text[start] "[" simvoludur; onu bağlayan "]"-ə qədər olan JSON massivini oxuyur.
function readArray(text: string, start: number): unknown[] {
  let depth = 0;
  let inString = false;
  for (let i = start; i < text.length; i++) {
    const char = text[i];
    if (inString) {
      if (char === "\\") i++;
      else if (char === '"') inString = false;
    } else if (char === '"') inString = true;
    else if (char === "[") depth++;
    else if (char === "]" && --depth === 0) return JSON.parse(text.slice(start, i + 1));
  }
  throw new SourceError("Səhifə məlumatı yarımçıqdır");
}

export function parseArazPage(html: string) {
  const data = pageData(html);
  const marker = '"data":{"products":';
  const found = data.indexOf(marker);
  // Sayt dəyişibsə səssizcə "uğurlu, 0 məhsul" deməyək.
  if (found === -1) throw new SourceError("Səhifədə məhsul siyahısı tapılmadı (sayt quruluşu dəyişib?)");

  return readArray(data, found + marker.length).map((raw) => {
    const product = productSchema.safeParse(raw);
    // Gözlənilməz forma: təklif hesabatda "rədd edildi" kimi görünür.
    if (!product.success) return {};

    const { title, slug, barcode, sales_price, discount_price, is_discount, images } = product.data;
    const name = title.trim();
    return {
      sourceKey: barcode,
      rawName: name,
      // Ölçü adın içindədir; "... KQ" ilə bitən mal kiloqramla satılır.
      rawSize: sizeFromName(name) ?? (/\skq$/i.test(name) ? "1 kq" : undefined),
      sourceUrl: `${BASE}/products/${encodeURIComponent(slug)}`,
      // Bir şəkil kifayətdir.
      imageUrl: images?.[0]?.startsWith("https://") ? images[0] : undefined,
      currentPrice: is_discount ? discount_price : sales_price,
      oldPrice: is_discount ? sales_price : undefined,
      availability: "UNKNOWN", // sayt stok göstərmir
    };
  });
}

export const arazAdapter: StoreAdapter = {
  storeSlug: "araz",
  channel: "WEB",
  provenance: "LIVE",
  allowedHosts: ["www.arazmarket.az"],
  delayMs: 800,
  fetchPage: walkCategories(
    CATEGORIES,
    (category, page) => `${BASE}/categories/${category}?${SORT}&page=${page}`,
    (html, page) => ({
      offers: parseArazPage(html),
      hasNext: page < Number(pageData(html).match(/"last_page":(\d+)/)?.[1] ?? 1),
    }),
  ),
};
