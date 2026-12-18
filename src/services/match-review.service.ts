import { AppError, ConflictError, NotFoundError } from "../lib/errors.js";
import { prisma, type Prisma } from "../lib/prisma.js";
import type { Pagination } from "../schemas/common.schema.js";
import { categorize } from "./category.service.js";
import type { GroupDecisionInput, ListMatchesQuery, VerdictInput } from "../schemas/match.schema.js";
import { compareNames, nameWords } from "./auto-match.service.js";
import { parseSize } from "./matching.service.js";

const offerView = {
  select: {
    id: true,
    productId: true,
    rawName: true,
    rawSize: true,
    imageUrl: true,
    sourceUrl: true,
    store: { select: { name: true } },
    observations: { orderBy: { observedAt: "desc" }, take: 1, select: { currentPrice: true, oldPrice: true } },
  },
} as const;

type OfferRow = Prisma.StoreOfferGetPayload<typeof offerView>;

const offerDto = (o: OfferRow) => ({
  name: o.rawName,
  size: o.rawSize,
  store: o.store.name,
  // Endirimli qiymət müqayisəni çaşdırır: adi (endirimsiz) qiymət göstərilir.
  price: (o.observations[0]?.oldPrice ?? o.observations[0]?.currentPrice)?.toFixed(2) ?? null,
  imageUrl: o.imageUrl,
  sourceUrl: o.sourceUrl,
});

export async function listMatches({ status, kind, page, limit }: ListMatchesQuery) {
  const verdict = status === "pending" ? null : status === "correct" ? ("CORRECT" as const) : ("WRONG" as const);
  const where = { verdict, kind };
  const [rows, total] = await prisma.$transaction([
    prisma.matchReview.findMany({
      where,
      include: { offer: offerView, otherOffer: offerView },
      // Əvvəlcə şübhəlilər (ən oxşar olan yuxarıda).
      orderBy: [{ kind: "desc" }, { score: "desc" }, { id: "asc" }],
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.matchReview.count({ where }),
  ]);

  return {
    data: rows.map((r) => ({
      id: r.id,
      kind: r.kind,
      score: r.score,
      verdict: r.verdict,
      note: r.note,
      offer: offerDto(r.offer),
      otherOffer: offerDto(r.otherOffer),
    })),
    page,
    limit,
    total,
  };
}

// AUTO + WRONG      → təklif ayrılır, öz məhsulunu alır.
// SUGGESTED + CORRECT → təklif digərinin məhsuluna köçürülür.
// Qalan hallarda yalnız qərar yadda saxlanır.
export function decideMatch(id: string, { verdict, note }: VerdictInput) {
  return prisma.$transaction(async (tx) => {
    // verdict: null şərti eyni qeydə iki dəfə qərar verilməsinin qarşısını alır.
    const { count } = await tx.matchReview.updateMany({
      where: { id, verdict: null },
      data: { verdict, note, reviewedAt: new Date() },
    });
    const review = await tx.matchReview.findUnique({
      where: { id },
      include: { offer: true, otherOffer: true },
    });
    if (!review) throw new NotFoundError("Uyğunlaşdırma tapılmadı");
    if (count === 0) throw new ConflictError("Bu uyğunlaşdırmaya artıq qərar verilib");

    const { offer, otherOffer } = review;

    if (review.kind === "AUTO" && verdict === "WRONG") {
      const size = offer.rawSize ? parseSize(offer.rawSize) : null;
      const product = await tx.product.create({
        data: {
          name: offer.rawName,
          brand: offer.rawBrand ?? "Brendsiz",
          category: categorize([offer.rawName]),
          ...(size ?? { packSize: 1, packUnit: "EA" as const }),
        },
      });
      await tx.storeOffer.update({ where: { id: offer.id }, data: { productId: product.id } });
    }

    if (review.kind === "SUGGESTED" && verdict === "CORRECT" && otherOffer.productId) {
      if (offer.productId && offer.productId !== otherOffer.productId) {
        await mergeProducts(tx, [offer.productId], otherOffer.productId);
      }
    }

    return { id, verdict };
  });
}

// İki məhsulun eyni mal olduğu təsdiqlənibsə, BÜTÜN təklifləri birinə keçir,
// boş qalanlar kataloqdan gizlədilir.
async function mergeProducts(tx: Prisma.TransactionClient, from: string[], into: string) {
  await tx.storeOffer.updateMany({ where: { productId: { in: from } }, data: { productId: into } });
  await tx.product.updateMany({ where: { id: { in: from } }, data: { isActive: false } });
}

// Bağlı şübhəli cütlər bir qrup olur: eyni mal 3-5 marketdədirsə, ADMIN-ə bir dəfə soruşulur.
// Qrupdakı hər kəs hər kəslə uyğun ola bilməlidir: ümumi ad ("Brest-Litovsk pendir")
// "Holland" ilə "Cedar"ı bir sualda birləşdirməməlidir.
export async function listMatchGroups({ page, limit }: Pagination) {
  const side = { select: { productId: true, product: { select: { name: true } } } } as const;
  const reviews = await prisma.matchReview.findMany({
    where: { kind: "SUGGESTED", verdict: null },
    select: { id: true, score: true, note: true, offer: side, otherOffer: side },
    orderBy: [{ score: "desc" }, { id: "asc" }],
  });
  const scores = new Map(reviews.map((r) => [r.id, r.score]));

  const words = new Map<string, string[]>();
  const compatible = (ids: string[]) =>
    ids.every((a, i) => ids.slice(i + 1).every((b) => compareNames(words.get(a)!, words.get(b)!) !== "different"));

  type Group = { reviewIds: string[]; productIds: Set<string> };
  const groups = new Set<Group>();
  const groupsOf = new Map<string, Set<Group>>();
  const add = (group: Group, productId: string) => {
    group.productIds.add(productId);
    groupsOf.set(productId, (groupsOf.get(productId) ?? new Set()).add(group));
  };

  for (const r of reviews) {
    const [a, b] = [r.offer.productId, r.otherOffer.productId];
    if (!a || !b || a === b) continue;
    words.set(a, nameWords(r.offer.product!.name));
    words.set(b, nameWords(r.otherOffer.product!.name));
    // Biri artıq birləşdirildikdən sonra cüt mənasını itirə bilər.
    // Qeydi olan cüt əllə əlavə edilib, o həmişə göstərilir.
    if (!r.note && !compatible([a, b])) continue;

    const group: Group = { reviewIds: [r.id], productIds: new Set() };
    add(group, a);
    add(group, b);
    // Toxunan qruplardan uyğun olanlar bu qrupa qatılır.
    for (const other of new Set([...groupsOf.get(a)!, ...groupsOf.get(b)!])) {
      if (other === group || !compatible([...new Set([...group.productIds, ...other.productIds])])) continue;
      group.reviewIds.push(...other.reviewIds);
      for (const id of other.productIds) {
        groupsOf.get(id)!.delete(other);
        add(group, id);
      }
      groups.delete(other);
    }
    groups.add(group);
  }

  const pageGroups = [...groups].slice((page - 1) * limit, page * limit);
  const offers = await prisma.storeOffer.findMany({
    where: { productId: { in: pageGroups.flatMap((g) => [...g.productIds]) } },
    ...offerView,
    orderBy: { id: "asc" },
  });

  return {
    data: pageGroups.map((g) => ({
      reviewIds: g.reviewIds,
      // Qrupdakı cütlərin ən aşağı və ən yuxarı oxşarlıq faizi.
      minScore: Math.min(...g.reviewIds.map((id) => scores.get(id)!)),
      maxScore: Math.max(...g.reviewIds.map((id) => scores.get(id)!)),
      products: [...g.productIds].map((productId) => ({
        productId,
        offers: offers.filter((o) => o.productId === productId).map(offerDto),
      })),
    })),
    page,
    limit,
    total: groups.size,
  };
}

// Seçilən məhsullar birləşir. Cütün iki tərəfi də seçilibsə "düz", yalnız biri
// seçilibsə (və ya heç nə seçilməyibsə) "səhv"; toxunulmayan cütlər siyahıda qalır.
export function decideMatchGroup({ reviewIds, productIds }: GroupDecisionInput) {
  return prisma.$transaction(async (tx) => {
    const reviews = await tx.matchReview.findMany({
      where: { id: { in: reviewIds }, kind: "SUGGESTED", verdict: null },
      include: { offer: { select: { productId: true } }, otherOffer: { select: { productId: true } } },
    });
    if (reviews.length !== new Set(reviewIds).size) {
      throw new ConflictError("Siyahı dəyişib, səhifəni yeniləyin");
    }
    const known = new Set(reviews.flatMap((r) => [r.offer.productId, r.otherOffer.productId]));
    if (!productIds.every((id) => known.has(id))) {
      throw new AppError(400, "VALIDATION_ERROR", "Seçilən məhsul bu qrupda deyil");
    }

    const selected = new Set<string | null>(productIds);
    for (const r of reviews) {
      const sides = Number(selected.has(r.offer.productId)) + Number(selected.has(r.otherOffer.productId));
      if (selected.size && sides === 0) continue;
      await tx.matchReview.update({
        where: { id: r.id },
        data: { verdict: sides === 2 ? "CORRECT" : "WRONG", reviewedAt: new Date() },
      });
    }

    if (productIds.length < 2) return { merged: 0 };
    // Səbətdə olan məhsul varsa o qalır ki, istifadəçinin səbəti pozulmasın.
    const inBasket = await tx.basketItem.findFirst({ where: { productId: { in: productIds } } });
    const target = inBasket?.productId ?? productIds[0];
    const others = productIds.filter((id) => id !== target);
    await mergeProducts(tx, others, target);
    return { merged: others.length };
  });
}
