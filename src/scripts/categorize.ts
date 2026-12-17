// Bütün məhsullara kateqoriya təyin edir (ad qaydalarına görə, src/services/category.service.ts).
//   npm run categorize            → yalnız kateqoriyası boş olanlar
//   npm run categorize -- --all   → hamısını yenidən hesablayır (qaydalar dəyişəndə)
import { prisma } from "../lib/prisma.js";
import { categorize } from "../services/category.service.js";

const all = process.argv.includes("--all");

try {
  const products = await prisma.product.findMany({
    where: all ? {} : { category: null },
    select: { id: true, name: true, category: true, offers: { select: { rawName: true } } },
  });
  const byCategory = new Map<string, string[]>();
  for (const p of products) {
    const slug = categorize([p.name, ...p.offers.map((o) => o.rawName)]);
    if (slug === p.category) continue;
    byCategory.set(slug, [...(byCategory.get(slug) ?? []), p.id]);
  }
  let changed = 0;
  for (const [slug, ids] of byCategory) {
    for (let i = 0; i < ids.length; i += 5000) {
      const { count } = await prisma.product.updateMany({ where: { id: { in: ids.slice(i, i + 5000) } }, data: { category: slug } });
      changed += count;
    }
  }
  console.log(`Baxıldı: ${products.length}, dəyişdi: ${changed}`);
  console.table([...byCategory].map(([category, ids]) => ({ category, products: ids.length })));
} finally {
  await prisma.$disconnect();
}
