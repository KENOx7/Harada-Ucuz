import { env } from "../src/lib/env.js";
import { prisma } from "../src/lib/prisma.js";
import { seedFixtures } from "../src/services/fixture-seed.service.js";

// Uydurma data real (live) bazaya düşməsin.
if (env.DATA_MODE !== "demo") {
  throw new Error("Fixture seed yalnız DATA_MODE=demo olanda işləyir.");
}

try {
  await seedFixtures();
  console.log("FIXTURE (uydurma) test datası əlavə edildi.");
} finally {
  await prisma.$disconnect();
}
