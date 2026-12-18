// Hər market adapteri yalnız bu interfeysi yerinə yetirir.
export interface StoreAdapter {
  // Bazadakı Store.slug ilə eyni olmalıdır.
  storeSlug: string;
  // MANUAL yoxdur: o yalnız ADMIN-in əl ilə daxil etdiyi data üçündür.
  channel: "WEB" | "PDF" | "THIRD_PARTY";
  provenance: "LIVE" | "FIXTURE";
  // Sorğu göndərilə bilən yeganə host-lar.
  allowedHosts: string[];
  // İki səhifə arasında gözləmə (default 1 saniyə).
  delayMs?: number;
  // Bir sorğunun vaxt limiti (default 10 saniyə). Yavaş saytlar üçün artırılır.
  timeoutMs?: number;
  // `get` yeganə şəbəkə yoludur: allowlist, timeout və 429 backoff orada tətbiq olunur.
  // offers hələ yoxlanmayıb; çərçivə hər birini Zod ilə yoxlayır.
  // error: bir hissə alınmadı, amma import davam edir (nəticə "partial" olur).
  fetchPage(
    page: number,
    get: (url: string) => Promise<Response>,
  ): Promise<{ offers: unknown[]; hasMore: boolean; error?: string }>;
}
