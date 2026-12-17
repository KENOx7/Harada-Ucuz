import { prisma } from "../lib/prisma.js";

// Məhsulun şəkli onun istənilən marketdəki offer-indən götürülür.
// Bir neçə marketdə şəkil varsa, bu ardıcıllıqla seçilir; siyahıda olmayanlar sonda.
const IMAGE_PRIORITY = ["araz", "bravo", "bazarstore"];

const rank = (slug: string) => {
  const index = IMAGE_PRIORITY.indexOf(slug);
  return index === -1 ? IMAGE_PRIORITY.length : index;
};

export async function productImages(productIds: string[]) {
  const offers = await prisma.storeOffer.findMany({
    where: { productId: { in: productIds }, imageUrl: { not: null } },
    select: { productId: true, imageUrl: true, store: { select: { slug: true } } },
    orderBy: { id: "asc" },
  });
  offers.sort((a, b) => rank(a.store.slug) - rank(b.store.slug));

  const images = new Map<string, string>();
  for (const offer of offers) {
    if (!images.has(offer.productId!)) images.set(offer.productId!, offer.imageUrl!);
  }
  return images;
}
