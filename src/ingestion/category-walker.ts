import { setTimeout as sleep } from "node:timers/promises";
import { SourceError } from "./fetch-from-source.js";
import type { StoreAdapter } from "./store-adapter.js";

// Kateqoriyaları bir-bir, hər birini axırıncı səhifəsinə qədər gəzir.
// Import hər dəfə 1-ci səhifədən başladığı üçün mövqe orada sıfırlanır.
export function walkCategories(
  categories: string[],
  urlFor: (category: string, page: number) => string,
  parse: (html: string, page: number) => { offers: unknown[]; hasNext: boolean },
  retryWaitMs = 5000,
): StoreAdapter["fetchPage"] {
  let index = 0;
  let categoryPage = 1;

  return async (page, get) => {
    if (page === 1) {
      index = 0;
      categoryPage = 1;
    }
    const url = urlFor(categories[index], categoryPage);
    let html: string;
    // Yüzlərlə səhifədən biri kəsilsə, bütün import dayanmasın: 3 cəhd.
    for (let attempt = 1; ; attempt++) {
      try {
        html = await (await get(url)).text();
        break;
      } catch (err) {
        if (attempt === 3) throw new SourceError("Mənbə ilə bağlantı 3 dəfə kəsildi");
        await sleep(retryWaitMs * attempt);
      }
    }
    const { offers, hasNext } = parse(html, categoryPage);
    // Sayt dəyişibsə səssizcə "uğurlu, 0 məhsul" deməyək.
    if (page === 1 && offers.length === 0) {
      throw new SourceError("Səhifədə məhsul tapılmadı (sayt quruluşu dəyişib?)");
    }

    if (hasNext && offers.length > 0) categoryPage++;
    else {
      index++;
      categoryPage = 1;
    }
    return { offers, hasMore: index < categories.length };
  };
}
