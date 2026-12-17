// Uyğunlaşdırma botunu ayrıca işə salır: npm run match
import { prisma } from "../lib/prisma.js";
import { runAutoMatch } from "../services/auto-match.service.js";

try {
  console.log(await runAutoMatch());
} finally {
  await prisma.$disconnect();
}
