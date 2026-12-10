import type { Prisma } from "../generated/prisma/client.js";
import { ConflictError, NotFoundError } from "../lib/errors.js";
import { isPrismaError } from "../lib/prisma-errors.js";
import { prisma } from "../lib/prisma.js";
import type {
  CreateProductInput,
  ListProductsQuery,
  UpdateProductInput,
} from "../schemas/product.schema.js";

export async function listProducts({ q, brand, sortBy, order, page, limit }: ListProductsQuery) {
  const where: Prisma.ProductWhereInput = {
    isActive: true,
    name: q ? { contains: q, mode: "insensitive" } : undefined,
    brand: brand ? { equals: brand, mode: "insensitive" } : undefined,
  };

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

  return { data, page, limit, total };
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
