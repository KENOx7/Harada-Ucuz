import bcrypt from "bcrypt";
import { prisma } from "../lib/prisma.js";
import { adminSeedSchema, type AdminSeedInput } from "../schemas/admin-seed.schema.js";

// İlk ADMIN-i yaradır. İkinci dəfə işə salmaq heç nəyi dəyişmir.
export async function seedAdmin(input: AdminSeedInput) {
  const { email, password } = adminSeedSchema.parse(input);

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    // Adi istifadəçini səssizcə ADMIN etmirik.
    if (existing.role !== "ADMIN") {
      throw new Error("Bu email ilə USER artıq mövcuddur; başqa ADMIN_EMAIL seç.");
    }
    return existing;
  }

  return prisma.user.create({
    data: { email, passwordHash: await bcrypt.hash(password, 12), role: "ADMIN" },
  });
}
