import type { PackUnit, Prisma, Product } from "../lib/prisma.js";
import { prisma } from "../lib/prisma.js";

// Avtomatik eşləşdirmə yalnız DƏQİQ uyğunluqla işləyir (fuzzy yoxdur).
// Şübhə varsa null qaytarılır və offer ADMIN üçün eşləşməmiş qalır.

export type RawOffer = {
  rawName: string;
  rawBrand?: string | null;
  rawGtin?: string | null;
  rawSize?: string | null;
};

// Böyük-kiçik hərf, artıq boşluq və "3,2" / "3.2" fərqi nəzərə alınmır.
export function normalizeText(value: string) {
  return value
    .normalize("NFC")
    .toLocaleLowerCase("az")
    .replace(/(\d),(\d)/g, "$1.$2")
    .replace(/\s+/g, " ")
    .trim();
}

const UNITS: Record<string, [PackUnit, number]> = {
  kq: ["G", 1000],
  kg: ["G", 1000],
  q: ["G", 1],
  qr: ["G", 1],
  g: ["G", 1],
  gr: ["G", 1],
  l: ["ML", 1000],
  lt: ["ML", 1000],
  litr: ["ML", 1000],
  ml: ["ML", 1],
  ədəd: ["EA", 1],
};

// "1 L" → 1000 ML, "0,5 kq" → 500 G. Anlaşılmayan format ("6x1 L") → null.
// Bazada ölçü tam ədəddir: "22.5 q" → 23. Yuvarlaqlaşma 5%-dən çox dəyişirsə ("1.5 q") → null.
export function parseSize(raw: string) {
  const match = normalizeText(raw).match(/^(\d+(?:\.\d+)?) ?(\p{L}+)\.?$/u);
  const unit = match && UNITS[match[2]];
  if (!unit) return null;

  const [packUnit, factor] = unit;
  const exact = Number(match[1]) * factor;
  const packSize = Math.round(exact);
  if (packSize <= 0 || Math.abs(exact - packSize) / exact > 0.05) return null;
  return { packSize, packUnit };
}

// Nəzarət rəqəmi düz olmalıdır. "2" ilə başlayan mağazadaxili kodlar
// (çəkili mallar) GTIN sayılmır, çünki marketlər arasında unikal deyil.
export function isReliableGtin(code: string) {
  if (!/^(\d{8}|\d{12,14})$/.test(code)) return false;
  const ean13 = code.padStart(14, "0").slice(1);
  if (code.length > 8 && (ean13.startsWith("2") || ean13.startsWith("02"))) return false;

  const digits = [...code].reverse().map(Number);
  const [check, ...rest] = digits;
  const sum = rest.reduce((total, d, i) => total + d * (i % 2 === 0 ? 3 : 1), 0);
  return (10 - (sum % 10)) % 10 === check;
}

export function pickMatch(offer: RawOffer, products: Product[]): string | null {
  const size = offer.rawSize ? parseSize(offer.rawSize) : null;
  // Ölçü yazılıb, amma oxuya bilmiriksə, ziddiyyət olmadığını bilmirik.
  if (offer.rawSize && !size) return null;
  const sameSize = (p: Product) =>
    size !== null && p.packSize === size.packSize && p.packUnit === size.packUnit;

  const gtin = offer.rawGtin && isReliableGtin(offer.rawGtin) ? offer.rawGtin : null;

  // 1) GTIN. Qablaşdırma ziddiyyəti varsa eşləşdirmirik.
  const byGtin = gtin ? products.find((p) => p.gtin === gtin) : undefined;
  if (byGtin) {
    const conflict = size !== null && !sameSize(byGtin);
    return byGtin.isActive && !conflict ? byGtin.id : null;
  }

  // 2) Brend + ad (variantla) + ölçü + vahid; yalnız TƏK namizəd olanda.
  if (!offer.rawBrand || !size) return null;
  const brand = normalizeText(offer.rawBrand);
  const name = normalizeText(offer.rawName);
  const candidates = products.filter(
    (p) =>
      p.isActive &&
      sameSize(p) &&
      normalizeText(p.brand) === brand &&
      normalizeText(`${p.name} ${p.variant ?? ""}`) === name,
  );
  if (candidates.length !== 1) return null;

  // Fərqli GTIN → başqa məhsuldur.
  if (gtin && candidates[0].gtin && candidates[0].gtin !== gtin) return null;
  return candidates[0].id;
}

export async function findMatch(offer: RawOffer, db: Prisma.TransactionClient = prisma) {
  const size = offer.rawSize ? parseSize(offer.rawSize) : null;
  const filters: Prisma.ProductWhereInput[] = [];
  if (offer.rawGtin) filters.push({ gtin: offer.rawGtin });
  if (size) filters.push(size);
  if (filters.length === 0) return null;

  return pickMatch(offer, await db.product.findMany({ where: { OR: filters } }));
}
