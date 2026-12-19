import type { Prisma } from "../lib/prisma.js";
import { ConflictError, NotFoundError } from "../lib/errors.js";
import { isPrismaError } from "../lib/prisma-errors.js";
import { prisma } from "../lib/prisma.js";
import { CATEGORIES } from "./category.service.js";
import { productImages } from "./image.service.js";
import { allowedProvenance, cheapestPerStore, findCurrentOffers, findLastKnownPrices, toPriceDto } from "./pricing.service.js";
import type {
  CreateProductInput,
  ListProductsQuery,
  UpdateProductInput,
} from "../schemas/product.schema.js";

export async function listProducts({ q, brand, multiStore, priced, category, sortBy, order, page, limit }: ListProductsQuery) {
  const idFilters: Set<string>[] = [];
  if (multiStore === "true") idFilters.push(new Set(await multiStoreProductIds()));
  if (priced === "true") idFilters.push(new Set(await pricedProductIds()));
  const allowed = (id: string) => idFilters.every((ids) => ids.has(id));
  const where: Prisma.ProductWhereInput = {
    category,
    isActive: true,
    name: q ? { contains: q, mode: "insensitive" } : undefined,
    brand: brand ? { equals: brand, mode: "insensitive" } : undefined,
  };

  if (sortBy === "popular") {
    const { data, total } = await findByPopularity(where, allowed, order, (page - 1) * limit, limit);
    return { data: await withPrices(data), page, limit, total };
  }

  // On minlərlə id sorğuya parametr kimi sığmır (PostgreSQL həddi 32 767), ona görə süzgəc yaddaşdadır.
  if (idFilters.length) {
    const rows = await prisma.product.findMany({
      where,
      select: { id: true },
      orderBy: [{ [sortBy]: order }, { id: "asc" }],
    });
    const ids = rows.map((p) => p.id).filter(allowed);
    const data = await findInOrder(ids.slice((page - 1) * limit, page * limit));
    return { data: await withPrices(data), page, limit, total: ids.length };
  }

  const [data, total] = await prisma.$transaction([
    prisma.product.findMany({
      where,
      // id ikinci açardır ki, eyni adlı məhsullar səhifələr arasında yer dəyişməsin.
      orderBy: [{ [sortBy]: order }, { id: "asc" }],
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.product.count({ where }),
  ]);

  return { data: await withPrices(data), page, limit, total };
}

// "Populyar": əvvəlcə neçə marketdə təzə qiyməti var, sonra neçə marketdə ümumiyyətlə var
// (qiymətlər köhnələndə sıra pozulmasın), sonra neçə səbətdə var.
// Eyni olanlar əlifba sırası ilə. order=desc → ən populyar birinci.
async function findByPopularity(
  where: Prisma.ProductWhereInput,
  allowed: (id: string) => boolean,
  order: "asc" | "desc",
  skip: number,
  take: number,
) {
  const all = await prisma.product.findMany({
    where,
    select: { id: true },
    orderBy: [{ name: "asc" }, { id: "asc" }],
  });
  const matching = all.filter((p) => allowed(p.id));
  const storeCounts = await prisma.$queryRaw<{ productId: string; fresh: number; total: number }[]>`
    SELECT o."productId",
      COUNT(DISTINCT o."storeId") FILTER (WHERE EXISTS (
        SELECT 1 FROM "PriceObservation" p
        WHERE p."offerId" = o."id" AND p."observedAt" > NOW() - INTERVAL '48 hours'))::int AS fresh,
      COUNT(DISTINCT o."storeId")::int AS total
    FROM "StoreOffer" o
    WHERE o."productId" IS NOT NULL
    GROUP BY o."productId"`;
  const basketCounts = await prisma.basketItem.groupBy({ by: ["productId"], _count: { _all: true } });

  const stores = new Map(storeCounts.map((r) => [r.productId, r.fresh]));
  const totals = new Map(storeCounts.map((r) => [r.productId, r.total]));
  const baskets = new Map(basketCounts.map((r) => [r.productId, r._count._all]));
  const direction = order === "desc" ? 1 : -1;
  // sort stabildir: bərabər olanlarda əlifba sırası qalır.
  matching.sort(
    (a, b) =>
      direction *
      ((stores.get(b.id) ?? 0) - (stores.get(a.id) ?? 0) ||
        (totals.get(b.id) ?? 0) - (totals.get(a.id) ?? 0) ||
        (baskets.get(b.id) ?? 0) - (baskets.get(a.id) ?? 0)),
  );

  const ids = matching.slice(skip, skip + take).map((p) => p.id);
  return { data: await findInOrder(ids), total: matching.length };
}

// Bir səhifənin məhsulları, verilən id sırası ilə.
async function findInOrder(ids: string[]) {
  const found = await prisma.product.findMany({ where: { id: { in: ids } } });
  const byId = new Map(found.map((p) => [p.id, p]));
  return ids.flatMap((id) => byId.get(id) ?? []);
}

async function multiStoreProductIds() {
  const rows = await prisma.$queryRaw<{ productId: string }[]>`
    SELECT "productId" FROM "StoreOffer"
    WHERE "productId" IS NOT NULL
    GROUP BY "productId"
    HAVING COUNT(DISTINCT "storeId") > 1`;
  return rows.map((r) => r.productId);
}

// Qiyməti olan məhsullar: köhnə (48 saatdan çox) qiymət də sayılır, sayt onu "köhnə qiymət" kimi göstərir.
// Müqayisə və səbət yenə yalnız təzə qiymətlə işləyir (findCurrentOffers).
async function pricedProductIds() {
  const allowed = [...allowedProvenance()];
  const rows = await prisma.$queryRaw<{ productId: string }[]>`
    SELECT DISTINCT o."productId"
    FROM "StoreOffer" o
    JOIN "Store" s ON s."id" = o."storeId" AND s."isActive"
    JOIN LATERAL (
      SELECT p.* FROM "PriceObservation" p WHERE p."offerId" = o."id" ORDER BY p."observedAt" DESC LIMIT 1
    ) l ON TRUE
    WHERE o."productId" IS NOT NULL
      AND l."provenance"::text = ANY(${allowed})
      AND l."availability"::text <> 'OUT_OF_STOCK'
      AND l."discountCondition" IS NULL
      AND (l."validFrom" IS NULL OR l."validFrom" <= NOW())
      AND (l."validTo" IS NULL OR l."validTo" > NOW())`;
  return rows.map((r) => r.productId);
}

// Siyahıda göstərmək üçün bir şəkil və hər marketin cari qiyməti.
async function withPrices<T extends { id: string }>(products: T[]) {
  const ids = products.map((p) => p.id);
  const prices = cheapestPerStore(await findCurrentOffers(ids, undefined, { includeThirdParty: true }));
  const images = await productImages(ids);
  const withoutFresh = ids.filter((id) => !prices.some((p) => p.productId === id));
  const lastKnown = await findLastKnownPrices(withoutFresh);

  return products.map((product) => ({
    ...product,
    imageUrl: images.get(product.id) ?? null,
    prices: prices.filter((p) => p.productId === product.id).map((p) => ({ ...toPriceDto(p), channel: p.channel })),
    // Təzə qiymət yoxdursa, son bilinən qiymət (köhnə, tarixi ilə). Müqayisəyə daxil deyil.
    lastKnown: lastKnown.filter((p) => p.productId === product.id).map(({ productId: _id, ...rest }) => rest),
  }));
}

// Kateqoriyalar və hər birində hazırda qiyməti olan məhsulların sayı (saytın süzgəci üçün).
export async function listCategories() {
  const priced = new Set(await pricedProductIds());
  const products = await prisma.product.findMany({ where: { isActive: true }, select: { id: true, category: true } });
  const byCategory = new Map<string | null, number>();
  for (const { id, category } of products) {
    if (priced.has(id)) byCategory.set(category, (byCategory.get(category) ?? 0) + 1);
  }
  return CATEGORIES.map((c) => ({ ...c, count: byCategory.get(c.slug) ?? 0 })).filter((c) => c.count > 0);
}

export async function getActiveProduct(id: string) {
  const product = await prisma.product.findFirst({ where: { id, isActive: true } });
  if (!product) throw new NotFoundError("Məhsul tapılmadı");
  return product;
}

export async function createProduct(data: CreateProductInput) {
  try {
    return await prisma.product.create({ data });
  } catch (err) {
    if (isPrismaError(err, "P2002")) throw new ConflictError("Bu GTIN artıq mövcuddur");
    throw err;
  }
}

export async function updateProduct(id: string, data: UpdateProductInput) {
  try {
    return await prisma.product.update({ where: { id }, data });
  } catch (err) {
    if (isPrismaError(err, "P2025")) throw new NotFoundError("Məhsul tapılmadı");
    if (isPrismaError(err, "P2002")) throw new ConflictError("Bu GTIN artıq mövcuddur");
    throw err;
  }
}
