import { ConflictError, NotFoundError } from "../lib/errors.js";
import { isPrismaError } from "../lib/prisma-errors.js";
import { prisma } from "../lib/prisma.js";
import type {
  CreateOfferInput,
  ListOffersQuery,
  ManualObservationInput,
} from "../schemas/offer.schema.js";
import { findMatch } from "./matching.service.js";

// ADMIN offer-i əl ilə yaradır (adapter olmadan qiymət daxil etmək üçün).
export async function createOffer(input: CreateOfferInput) {
  const store = await prisma.store.findFirst({ where: { id: input.storeId, isActive: true } });
  if (!store) throw new NotFoundError("Aktiv market tapılmadı");
  if (input.productId) await requireActiveProduct(input.productId);

  // productId verilməyibsə dəqiq eşləşdirmə yoxlanır; tapılmasa boş qalır.
  const productId = input.productId ?? (await findMatch(input));

  try {
    return await prisma.storeOffer.create({ data: { ...input, productId, lastSeenAt: new Date() } });
  } catch (err) {
    if (isPrismaError(err, "P2002")) {
      throw new ConflictError("Bu market və kanalda həmin sourceKey artıq var");
    }
    throw err;
  }
}

async function requireActiveProduct(id: string) {
  const product = await prisma.product.findFirst({ where: { id, isActive: true } });
  if (!product) throw new NotFoundError("Aktiv məhsul tapılmadı");
}

export async function listOffers({ unmatched, page, limit }: ListOffersQuery) {
  // unmatched=true → productId boş olanlar; false → uyğunlaşdırılanlar; yoxdursa hamısı.
  const where =
    unmatched === undefined ? {} : { productId: unmatched === "true" ? null : { not: null } };

  const [data, total] = await prisma.$transaction([
    prisma.storeOffer.findMany({
      where,
      include: { store: { select: { slug: true, name: true } } },
      orderBy: [{ lastSeenAt: "desc" }, { id: "asc" }],
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.storeOffer.count({ where }),
  ]);

  return { data, page, limit, total };
}

// ADMIN offer-i əl ilə kanonik məhsula bağlayır.
export async function matchOffer(offerId: string, productId: string) {
  await requireActiveProduct(productId);

  try {
    return await prisma.storeOffer.update({ where: { id: offerId }, data: { productId } });
  } catch (err) {
    if (isPrismaError(err, "P2025")) throw new NotFoundError("Offer tapılmadı");
    throw err;
  }
}

export async function addManualObservation(offerId: string, input: ManualObservationInput) {
  const offer = await prisma.storeOffer.findUnique({ where: { id: offerId } });
  if (!offer) throw new NotFoundError("Offer tapılmadı");

  const observedAt = input.observedAt ?? new Date();
  const sampleHour = new Date(observedAt);
  sampleHour.setUTCMinutes(0, 0, 0);

  try {
    const saved = await prisma.priceObservation.create({
      data: { ...input, offerId, observedAt, sampleHour, provenance: "MANUAL" },
    });
    // lastSeenAt yalnız irəli gedir (keçmiş tarixli qeyd onu geri çəkmir).
    await prisma.storeOffer.updateMany({
      where: { id: offerId, lastSeenAt: { lt: observedAt } },
      data: { lastSeenAt: observedAt },
    });
    return {
      ...saved,
      currentPrice: saved.currentPrice.toFixed(2),
      oldPrice: saved.oldPrice?.toFixed(2) ?? null,
    };
  } catch (err) {
    // Saatda bir müşahidə: ilk yazılış qalır.
    if (isPrismaError(err, "P2002")) {
      throw new ConflictError("Bu saat üçün qiymət artıq yazılıb");
    }
    throw err;
  }
}
