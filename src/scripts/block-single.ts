// Yalnız bir marketdə olan məhsulların təkliflərini bloklayır ki, import onları hər dəfə çəkməsin.
//   npm run block:single            → quru rejim: neçə təklif bloklanacağını göstərir, heç nə dəyişmir
//   npm run block:single -- --apply → bloklayır (heç nə silinmir; geri qaytarmaq: --unblock-all)
// Əvvəlcə adminin yoxlama səhifəsində gözləyən cütləri həll et.
import { prisma } from "../lib/prisma.js";
import { blockSingleOffers, unblockMatchedOffers } from "../services/offer-block.service.js";

const args = new Set(process.argv.slice(2));

try {
  if (args.has("--unblock-all")) {
    const { count } = await prisma.storeOffer.updateMany({ where: { ignoredAt: { not: null } }, data: { ignoredAt: null } });
    console.log(`Blok götürüldü: ${count} təklif`);
  } else {
    const apply = args.has("--apply");
    const pending = await prisma.matchReview.count({ where: { verdict: null } });
    if (pending > 0) console.log(`Diqqət: admində hələ ${pending} yoxlanmamış cüt var, onların təklifləri bloklanmır.`);
    const rows = await blockSingleOffers(apply);
    console.table(rows);
    const total = rows.reduce((sum, r) => sum + r.blocked, 0);
    console.log(apply ? `Bloklandı: ${total} təklif.` : `Quru rejim: ${total} təklif bloklanacaq. Tətbiq etmək üçün: npm run block:single -- --apply`);
    if (apply) console.log(`Bloku açılan: ${await unblockMatchedOffers()}`);
  }
} finally {
  await prisma.$disconnect();
}
