// Marketlərdən datanı çəkir, sonra uyğunlaşdırma botunu işə salır.
//   npm run import:source                  → aktiv edilmiş bütün mənbələr
//   npm run import:source -- bazarstore    → yalnız biri
import { env } from "../lib/env.js";
import { bravoVenueUrl } from "../ingestion/bravo.adapter.js";
import { prisma } from "../lib/prisma.js";
import { runAutoMatch } from "../services/auto-match.service.js";
import { importFromStore } from "../services/import.service.js";
import { unblockMatchedOffers } from "../services/offer-block.service.js";

const stores: Record<string, { name: string; baseUrl: string }> = {
  bazarstore: { name: "Bazarstore", baseUrl: "https://bazarstore.az" },
  araz: { name: "Araz", baseUrl: "https://www.arazmarket.az" },
  oba: { name: "OBA", baseUrl: "https://oba.az" },
  neptun: { name: "Neptun", baseUrl: "https://neptun.az" },
  bravo: { name: "Bravo", baseUrl: bravoVenueUrl },
};

const requested = process.argv.slice(2);
const slugs = requested.length ? requested : env.ENABLED_SOURCES;
if (slugs.length === 0 || slugs.some((s) => !stores[s] || !env.ENABLED_SOURCES.includes(s))) {
  throw new Error(`.env-də ENABLED_SOURCES siyahısına mənbəni əlavə et. Mənbələr: ${Object.keys(stores).join(", ")}`);
}

try {
  // Fərqli saytlardır, ona görə eyni vaxtda çəkilir (hər sayta sorğular fasiləli gedir).
  await Promise.all(
    slugs.map(async (slug) => {
      const store = await prisma.store.upsert({
        where: { slug },
        create: { slug, ...stores[slug] },
        update: {},
      });
      // Tam kataloq: ən çox 3000 səhifə (təkcə Neptun ~950-dir).
      console.log(await importFromStore(store.id, { maxItems: 20_000 }, 3000));
    }),
  );
  console.log("Uyğunlaşdırma:", await runAutoMatch());
  console.log("Bloku açılan təkliflər:", await unblockMatchedOffers());
} finally {
  await prisma.$disconnect();
}
