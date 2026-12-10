import { Prisma } from "./prisma.js";

// P2002 = unique pozuntusu, P2003 = əlaqəli qeyd yoxdur, P2025 = qeyd tapılmadı.
export function isPrismaError(err: unknown, code: "P2002" | "P2003" | "P2025") {
  return err instanceof Prisma.PrismaClientKnownRequestError && err.code === code;
}
