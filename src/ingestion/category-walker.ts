import { setTimeout as sleep } from "node:timers/promises";
import { SourceError } from "./fetch-from-source.js";
import type { StoreAdapter } from "./store-adapter.js";

// Bir kateqoriya açılmasa, o ötürülür və növbətiyə keçilir: əvvəl bütün import dayanırdı və
// Neptunun axırıncı bölmələri heç vaxt çəkilmirdi. Ardıcıl 3 kateqoriya açılmasa, sayt işləmir deməkdir.
const MAX_FAILED_IN_A_ROW = 3;

type Options = {
  retryWaitMs?: number;
  // Kateqoriyanın 2-ci səhifəsindən başlayaraq eyni vaxtda çəkilən səhifələrin sayı (yavaş saytlar üçün).
  // 1-ci səhifə həmişə tək gedir: kiçik kateqoriyalarda artıq sorğu olmasın.
  parallel?: number;
};

// Kateqoriyaları bir-bir, hər birini axırıncı səhifəsinə qədər gəzir.
// Import hər dəfə 1-ci səhifədən başladığı üçün mövqe orada sıfırlanır.
export function walkCategories(
  categories: string[],
  urlFor: (category: string, page: number) => string,
  parse: (html: string, page: number) => { offers: unknown[]; hasNext: boolean },
  { retryWaitMs = 5000, parallel = 1 }: Options = {},
): StoreAdapter["fetchPage"] {
  let index = 0;
  let categoryPage = 1;
  let failedInARow = 0;

  // Yüzlərlə səhifədən biri kəsilsə, bütün import dayanmasın: 3 cəhd.
  async function load(url: string, get: (url: string) => Promise<Response>) {
    for (let attempt = 1; ; attempt++) {
      try {
        return await (await get(url)).text();
      } catch {
        if (attempt === 3) throw new SourceError("Mənbə ilə bağlantı 3 dəfə kəsildi");
        await sleep(retryWaitMs * attempt);
      }
    }
  }

  return async (page, get) => {
    if (page === 1) {
      index = 0;
      categoryPage = 1;
      failedInARow = 0;
    }
    const category = categories[index];
    const pages = Array.from({ length: categoryPage === 1 ? 1 : parallel }, (_, i) => categoryPage + i);
    const nextCategory = () => {
      index++;
      categoryPage = 1;
    };

    let parsed: ReturnType<typeof parse>[];
    try {
      const htmls = await Promise.all(pages.map((p) => load(urlFor(category, p), get)));
      parsed = htmls.map((html, i) => parse(html, pages[i]));
    } catch (err) {
      if (!(err instanceof SourceError) || page === 1 || ++failedInARow === MAX_FAILED_IN_A_ROW) throw err;
      const error = `${category}, səhifə ${categoryPage}: ${err.message}`;
      nextCategory();
      return { offers: [], hasMore: index < categories.length, error };
    }
    failedInARow = 0;

    const offers = parsed.flatMap((p) => p.offers);
    // Sayt dəyişibsə səssizcə "uğurlu, 0 məhsul" deməyək.
    if (page === 1 && offers.length === 0) {
      throw new SourceError("Səhifədə məhsul tapılmadı (sayt quruluşu dəyişib?)");
    }

    if (parsed.every((p) => p.hasNext && p.offers.length > 0)) categoryPage += pages.length;
    else nextCategory();
    return { offers, hasMore: index < categories.length };
  };
}
