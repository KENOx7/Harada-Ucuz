import bcrypt from "bcrypt";
import { Prisma } from "../generated/prisma/client.js";
import { ConflictError, UnauthorizedError } from "../lib/errors.js";
import { signToken } from "../lib/jwt.js";
import { prisma } from "../lib/prisma.js";
import type { LoginInput, RegisterInput } from "../schemas/auth.schema.js";

// Email tapılmayanda da bcrypt işləsin deyə: cavab vaxtından email-in mövcudluğu bilinməsin.
const dummyHash = bcrypt.hashSync("dummy-password", 12);

export async function register({ email, password }: RegisterInput) {
  const passwordHash = await bcrypt.hash(password, 12);
  try {
    // role yazılmır: bazadakı default həmişə USER-dir. passwordHash geri qaytarılmır.
    return await prisma.user.create({
      data: { email, passwordHash },
      select: { id: true, email: true, role: true, createdAt: true },
    });
  } catch (err) {
    // P2002 = unique pozuntusu. Əvvəlcədən yoxlamaqdan fərqli olaraq paralel sorğularda da işləyir.
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
      throw new ConflictError("Bu email artıq qeydiyyatdan keçib");
    }
    throw err;
  }
}

export async function login({ email, password }: LoginInput) {
  const user = await prisma.user.findUnique({ where: { email } });
  const passwordOk = await bcrypt.compare(password, user?.passwordHash ?? dummyHash);
  if (!user || !passwordOk) throw new UnauthorizedError("Email və ya parol səhvdir");
  return { token: signToken({ sub: user.id, role: user.role }) };
}
