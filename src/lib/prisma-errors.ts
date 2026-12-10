import { Prisma } from "../generated/prisma/client.js";

// P2002 = unique pozuntusu, P2025 = qeyd tapılmadı.
export function isPrismaError(err: unknown, code: "P2002" | "P2025") {
  return err instanceof Prisma.PrismaClientKnownRequestError && err.code === code;
}
