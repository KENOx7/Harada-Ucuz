import { Prisma } from "../lib/prisma.js";
import { prisma } from "../lib/prisma.js";

// "Bloklamaq" = StoreOffer.ignoredAt doldurmaq. Heç nə silinmir: tarixçə və məhsul qalır,
// sadəcə import bu təklifi yenidən çəkmir. Bloklanan: ən azı iki marketdə olmayan məhsulun təklifi.
// Toxunulmur: admin yoxlamasını gözləyən cütlərdəki təkliflər.

type Counts = { store: string; blocked: number }[];

const singleStoreOffers = Prisma.sql`
  o."ignoredAt" IS NULL
  AND (
    o."productId" IS NULL
    OR (SELECT COUNT(DISTINCT x."storeId") FROM "StoreOffer" x WHERE x."productId" = o."productId") < 2
  )
  AND NOT EXISTS (
    SELECT 1 FROM "MatchReview" r
    WHERE r."verdict" IS NULL AND (r."offerId" = o."id" OR r."otherOfferId" = o."id")
  )`;

// apply=false → yalnız neçə təklifin bloklanacağını sayır.
export async function blockSingleOffers(apply: boolean): Promise<Counts> {
  if (!apply) {
    return prisma.$queryRaw<Counts>`
      SELECT s."slug" AS store, COUNT(*)::int AS blocked
      FROM "StoreOffer" o JOIN "Store" s ON s."id" = o."storeId"
      WHERE ${singleStoreOffers}
      GROUP BY s."slug" ORDER BY s."slug"`;
  }
  return prisma.$queryRaw<Counts>`
    WITH changed AS (
      UPDATE "StoreOffer" o SET "ignoredAt" = NOW()
      WHERE ${singleStoreOffers}
      RETURNING o."storeId")
    SELECT s."slug" AS store, COUNT(*)::int AS blocked
    FROM changed c JOIN "Store" s ON s."id" = c."storeId"
    GROUP BY s."slug" ORDER BY s."slug"`;
}

// Yeni təklif başqa marketdəki bloklanmış məhsula bağlananda, məhsul artıq ən azı 2 marketdədir:
// onun bütün təkliflərinin bloku açılır ki, qiymətlər yenidən yenilənsin.
export async function unblockMatchedOffers() {
  const count = await prisma.$executeRaw`
    UPDATE "StoreOffer" o SET "ignoredAt" = NULL
    WHERE o."ignoredAt" IS NOT NULL
      AND o."productId" IS NOT NULL
      AND (SELECT COUNT(DISTINCT x."storeId") FROM "StoreOffer" x WHERE x."productId" = o."productId") >= 2`;
  return count;
}

// Import üçün: bu marketin bloklanmış mənbə açarları.
export async function ignoredSourceKeys(storeId: string, channel: "WEB" | "PDF" | "MANUAL" | "THIRD_PARTY") {
  const rows = await prisma.storeOffer.findMany({
    where: { storeId, channel, ignoredAt: { not: null } },
    select: { sourceKey: true },
  });
  return new Set(rows.map((r) => r.sourceKey));
}
