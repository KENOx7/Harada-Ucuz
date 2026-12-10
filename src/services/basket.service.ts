import { NotFoundError, UnauthorizedError } from "../lib/errors.js";
import { isPrismaError } from "../lib/prisma-errors.js";
import { prisma } from "../lib/prisma.js";
import type { BasketInput } from "../schemas/basket.schema.js";

// Sahiblik həmişə DB sorğusunun where-ində userId ilə yoxlanır.
// Başqasının səbəti "yoxdur" kimi görünür (404).
const notFound = () => new NotFoundError("Səbət tapılmadı");

const withItems = {
  items: {
    select: {
      productId: true,
      quantity: true,
      product: { select: { name: true, brand: true, isActive: true } },
    },
    orderBy: { productId: "asc" },
  },
} as const;

export function listBaskets(userId: string) {
  return prisma.basket.findMany({ where: { userId }, orderBy: { createdAt: "asc" } });
}

export async function createBasket(userId: string, { name }: BasketInput) {
  try {
    return await prisma.basket.create({ data: { userId, name } });
  } catch (err) {
    // Token hələ etibarlıdır, amma istifadəçi silinib.
    if (isPrismaError(err, "P2003")) throw new UnauthorizedError("Belə istifadəçi yoxdur");
    throw err;
  }
}

export async function getBasket(userId: string, id: string) {
  const basket = await prisma.basket.findFirst({ where: { id, userId }, include: withItems });
  if (!basket) throw notFound();
  return basket;
}

export async function renameBasket(userId: string, id: string, { name }: BasketInput) {
  const { count } = await prisma.basket.updateMany({ where: { id, userId }, data: { name } });
  if (count === 0) throw notFound();
  return getBasket(userId, id);
}

export async function deleteBasket(userId: string, id: string) {
  const { count } = await prisma.basket.deleteMany({ where: { id, userId } });
  if (count === 0) throw notFound();
}

// Idempotent: eyni sorğu təkrar gələndə yeni item yaranmır, miqdar həmin dəyər olur.
export function setItem(userId: string, basketId: string, productId: string, quantity: number) {
  return prisma.$transaction(async (tx) => {
    // FOR UPDATE: sahiblik yoxlaması ilə yazılış arasında səbət silinə bilməz,
    // eyni səbətə paralel PUT-lar isə növbə ilə işləyir.
    const owned = await tx.$queryRaw<unknown[]>`
      SELECT 1 FROM "Basket"
      WHERE "id" = ${basketId}::uuid AND "userId" = ${userId}::uuid
      FOR UPDATE`;
    if (owned.length === 0) throw notFound();

    const product = await tx.product.findFirst({ where: { id: productId, isActive: true } });
    if (!product) throw new NotFoundError("Məhsul tapılmadı");

    return tx.basketItem.upsert({
      where: { basketId_productId: { basketId, productId } },
      create: { basketId, productId, quantity },
      update: { quantity },
    });
  });
}

export async function removeItem(userId: string, basketId: string, productId: string) {
  const { count } = await prisma.basketItem.deleteMany({
    where: { basketId, productId, basket: { userId } },
  });
  if (count === 0) throw new NotFoundError("Səbətdə belə məhsul tapılmadı");
}
