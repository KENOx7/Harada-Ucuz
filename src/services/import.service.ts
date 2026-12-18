import { setTimeout as sleep } from "node:timers/promises";
import { disabledAdapters } from "../ingestion/disabled-adapters.js";
import { fetchFromSource, isAllowedUrl, SourceError } from "../ingestion/fetch-from-source.js";
import { adapters } from "../ingestion/registry.js";
import type { StoreAdapter } from "../ingestion/store-adapter.js";
import { AppError, NotFoundError } from "../lib/errors.js";
import { prisma } from "../lib/prisma.js";
import { normalizedOfferSchema, type ImportInput, type NormalizedOffer } from "../schemas/ingestion.schema.js";
import { findMatch } from "./matching.service.js";
import { ignoredSourceKeys, unblockMatchedOffers } from "./offer-block.service.js";

const WRITE_CONCURRENCY = 8;

const MAX_PAGES = 20;
const MAX_ERRORS = 20;

// maxPages yalnız lokal skriptdən dəyişdirilir; API həmişə default limitlə işləyir.
export async function importFromStore(storeId: string, { maxItems }: ImportInput, maxPages = MAX_PAGES) {
  const store = await prisma.store.findFirst({ where: { id: storeId, isActive: true } });
  if (!store) throw new NotFoundError("Aktiv market tapılmadı");

  // Deaktiv siyahı birinci yoxlanır: registry-yə səhvən əlavə olunsa belə işləməz.
  const disabled = disabledAdapters.get(store.slug);
  if (disabled) {
    throw new AppError(409, "ADAPTER_DISABLED", `Adapter deaktivdir (${disabled.status}): ${disabled.reason}`);
  }

  const adapter = adapters.get(store.slug);
  if (!adapter) {
    throw new AppError(409, "NO_APPROVED_ADAPTER", "Bu market üçün təsdiqlənmiş adapter yoxdur");
  }

  const counts = { received: 0, saved: 0, duplicates: 0, rejected: 0, blocked: 0 };
  // Bloklanmış (tək marketdə qalan) təkliflər yenidən yazılmır; yeni təkliflər isə həmişə işlənir.
  const ignored = await ignoredSourceKeys(store.id, adapter.channel);
  const errors: { sourceKey?: string; message: string }[] = [];
  const addError = (message: string, sourceKey?: string) => {
    if (errors.length < MAX_ERRORS) errors.push({ sourceKey, message });
  };
  const get = (url: string) => fetchFromSource(url, adapter.allowedHosts, { timeoutMs: adapter.timeoutMs });

  let hasMore = true;
  let fetchFailed = false;

  for (let page = 1; hasMore && page <= maxPages && counts.received < maxItems; page++) {
    if (page > 1) await sleep(adapter.delayMs ?? 1000);

    let result;
    try {
      result = await adapter.fetchPage(page, get);
    } catch (err) {
      // Uğursuz fetch heç nə yazmır: nə sıfır qiymət, nə "stok bitib".
      fetchFailed = true;
      if (!(err instanceof SourceError)) console.error(err);
      const reason = err instanceof SourceError ? err.message : "gözlənilməz adapter xətası";
      addError(`Səhifə ${page} alınmadı: ${reason}`);
      break;
    }

    if (result.error) {
      fetchFailed = true;
      addError(`Səhifə ${page}: ${result.error}`);
    }

    const observedAt = new Date();
    const batch = result.offers.slice(0, maxItems - counts.received);
    // Bu səhifədən bir hissə limitə görə kənarda qaldı.
    hasMore = result.hasMore || batch.length < result.offers.length;

    const handle = async (raw: (typeof batch)[number]) => {
      counts.received++;
      const parsed = normalizedOfferSchema.safeParse(raw);
      if (!parsed.success) {
        counts.rejected++;
        const issue = parsed.error.issues[0];
        addError(`${issue.path.join(".") || "təklif"}: ${issue.message}`, readSourceKey(raw));
        return;
      }
      if (ignored.has(parsed.data.sourceKey)) {
        counts.blocked++;
        return;
      }
      if (!isAllowedUrl(parsed.data.sourceUrl, adapter.allowedHosts)) {
        counts.rejected++;
        addError("sourceUrl icazəli host-da deyil", parsed.data.sourceKey);
        return;
      }
      try {
        const written = await saveOffer(store.id, adapter, parsed.data, observedAt);
        if (written) counts.saved++;
        else counts.duplicates++;
      } catch (err) {
        console.error(err);
        counts.rejected++;
        addError("Bazaya yazmaq alınmadı", parsed.data.sourceKey);
      }
    };

    // Səhifədəki təkliflər qısa dəstələrlə paralel yazılır (əvvəl bir-bir yazılırdı).
    for (let i = 0; i < batch.length; i += WRITE_CONCURRENCY) {
      await Promise.all(batch.slice(i, i + WRITE_CONCURRENCY).map(handle));
    }
  }

  // Yeni təklif bloklanmış məhsula bağlanıbsa, məhsul artıq 2+ marketdədir: bloku açılır.
  if (counts.saved > 0) await unblockMatchedOffers();

  const failed = fetchFailed || counts.rejected > 0;
  return {
    store: store.slug,
    status: !failed ? "ok" : counts.saved + counts.duplicates > 0 ? "partial" : "failed",
    ...counts,
    // true → limitə çatıldı, mənbədə daha çox data var.
    truncated: !fetchFailed && hasMore,
    errors,
  };
}

function readSourceKey(raw: unknown) {
  const key = (raw as { sourceKey?: unknown } | null)?.sourceKey;
  return typeof key === "string" ? key.slice(0, 200) : undefined;
}

// true → yeni müşahidə yazıldı; false → bu saat üçün artıq var idi.
// skipDuplicates (ON CONFLICT DO NOTHING) paralel importlarda da təhlükəsizdir.
async function saveOffer(storeId: string, adapter: StoreAdapter, offer: NormalizedOffer, observedAt: Date) {
  const sampleHour = new Date(observedAt);
  sampleHour.setUTCMinutes(0, 0, 0);

  const key = { storeId, channel: adapter.channel, sourceKey: offer.sourceKey };
  // productId burada yoxdur: mövcud uyğunlaşdırma (ADMIN-in və ya avtomatik) pozulmur.
  const details = {
    rawName: offer.rawName,
    rawBrand: offer.rawBrand ?? null,
    rawGtin: offer.rawGtin ?? null,
    rawSize: offer.rawSize ?? null,
    sourceUrl: offer.sourceUrl,
    imageUrl: offer.imageUrl ?? null,
    lastSeenAt: observedAt,
  };

  return prisma.$transaction(async (tx) => {
    await tx.storeOffer.createMany({ data: [{ ...key, ...details }], skipDuplicates: true });
    const { id, productId } = await tx.storeOffer.update({
      where: { storeId_channel_sourceKey: key },
      data: details,
    });
    if (!productId) {
      const match = await findMatch(offer, tx);
      if (match) {
        await tx.storeOffer.updateMany({ where: { id, productId: null }, data: { productId: match } });
      }
    }
    const { count } = await tx.priceObservation.createMany({
      data: [
        {
          offerId: id,
          currentPrice: offer.currentPrice,
          oldPrice: offer.oldPrice,
          discountCondition: offer.discountCondition,
          availability: offer.availability,
          validFrom: offer.validFrom,
          validTo: offer.validTo,
          observedAt,
          sampleHour,
          provenance: adapter.provenance,
        },
      ],
      skipDuplicates: true,
    });
    return count === 1;
  });
}
