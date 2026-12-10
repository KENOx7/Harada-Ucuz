import { prisma } from "../src/lib/prisma.js";
import { seedAdmin } from "../src/services/admin-seed.service.js";

try {
  const admin = await seedAdmin({
    email: process.env.ADMIN_EMAIL ?? "",
    password: process.env.ADMIN_PASSWORD ?? "",
  });
  console.log(`ADMIN hazırdır: ${admin.email}`);
} finally {
  await prisma.$disconnect();
}
