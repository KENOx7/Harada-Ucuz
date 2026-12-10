import { ConflictError, NotFoundError } from "../lib/errors.js";
import { isPrismaError } from "../lib/prisma-errors.js";
import { prisma } from "../lib/prisma.js";
import type { CreateStoreInput, UpdateStoreInput } from "../schemas/store.schema.js";

export function listActiveStores() {
  return prisma.store.findMany({ where: { isActive: true }, orderBy: { name: "asc" } });
}

export async function createStore(data: CreateStoreInput) {
  try {
    return await prisma.store.create({ data });
  } catch (err) {
    if (isPrismaError(err, "P2002")) throw new ConflictError("Bu slug artıq istifadə olunur");
    throw err;
  }
}

// Silmə yoxdur: deaktivasiya (isActive: false) tarixçəni saxlayır.
export async function updateStore(id: string, data: UpdateStoreInput) {
  try {
    return await prisma.store.update({ where: { id }, data });
  } catch (err) {
    if (isPrismaError(err, "P2025")) throw new NotFoundError("Market tapılmadı");
    if (isPrismaError(err, "P2002")) throw new ConflictError("Bu slug artıq istifadə olunur");
    throw err;
  }
}
