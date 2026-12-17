import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated/prisma/client.js";
import { env } from "./env.js";

// Qalan kod Prisma tiplərini də yalnız buradan import edir.
export { Prisma } from "../generated/prisma/client.js";
export type { Channel, PackUnit, Product } from "../generated/prisma/client.js";

// Bütün layihədə tək Prisma client.
export const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: env.DATABASE_URL }),
});
