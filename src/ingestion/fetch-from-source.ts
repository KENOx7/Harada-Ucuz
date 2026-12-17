import { setTimeout as sleep } from "node:timers/promises";

// Mənbə ilə bağlı gözlənilən xəta; mesajı hesabatda göstərmək təhlükəsizdir.
export class SourceError extends Error {}

const MAX_WAIT_MS = 30_000;

type Options = {
  timeoutMs?: number;
  maxRetries?: number;
  fetchFn?: typeof fetch;
  wait?: (ms: number) => Promise<unknown>;
};

export async function fetchFromSource(url: string, allowedHosts: string[], options: Options = {}) {
  const { timeoutMs = 10_000, maxRetries = 3, fetchFn = fetch, wait = sleep } = options;

  if (!isAllowedUrl(url, allowedHosts)) {
    throw new SourceError("Ünvan icazəli siyahıda deyil");
  }

  for (let attempt = 0; ; attempt++) {
    let res: Response;
    try {
      // redirect: "error" — mənbə bizi icazəsiz host-a yönləndirə bilməz.
      res = await fetchFn(url, {
        redirect: "error",
        signal: AbortSignal.timeout(timeoutMs),
        // Özümüzü gizlətmirik: sayt bu adı görüb bloklaya bilər.
        headers: { "user-agent": "SerfeliSebet-student-project/0.1" },
      });
    } catch {
      throw new SourceError("Mənbəyə qoşulmaq alınmadı və ya vaxt bitdi");
    }
    if (res.ok) return res;
    if (res.status !== 429 || attempt >= maxRetries) {
      throw new SourceError(`Mənbə ${res.status} qaytardı`);
    }

    // 429: mənbənin dediyi qədər, deməyibsə 1, 2, 4 saniyə gözlə.
    const retryAfter = Number(res.headers.get("retry-after"));
    const delay = retryAfter > 0 ? retryAfter * 1000 : 1000 * 2 ** attempt;
    if (delay > MAX_WAIT_MS) throw new SourceError("Mənbə çox uzun gözləmə istəyir (429)");
    await wait(delay);
  }
}

export function isAllowedUrl(url: string, allowedHosts: string[]) {
  const parsed = URL.parse(url);
  return parsed?.protocol === "https:" && allowedHosts.includes(parsed.hostname);
}
