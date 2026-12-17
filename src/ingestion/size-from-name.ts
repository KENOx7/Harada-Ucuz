// Məhsulun adından ölçünü tapır. Əmin deyiliksə undefined qaytarır.
//   "AZERSÜD XAMA 180 Q 15%" → "180 Q"
//   "Salfet 70əd", "TUALET KAĞIZI 8 Lİ" → "70 ədəd", "8 ədəd"
export function sizeFromName(name: string) {
  // "(1x48)" və sondakı "1X12" qutuda neçə ədəd olduğunu bildirir, məhsulun ölçüsü deyil.
  const clean = name
    .replace(/\(\s*\d+\s*[x×*]\s*\d+\s*\)/gi, " ")
    .replace(/\s1\s*[x×*]\s*\d+\s*$/i, " ")
    .trim();
  // "6X1 L" kimi dəstlərdə ölçü götürülmür.
  if (/\d\s*[x×*]\s*\d/i.test(clean)) return undefined;

  const sizes = clean.match(/\d+(?:[.,]\d+)?\s*(?:KQ|KG|QR|GR|Q|G|ML|LT|L)(?!\p{L})/giu);
  // İki fərqli ölçü yazılıbsa hansının düz olduğunu bilmirik.
  if (sizes) return sizes.length === 1 ? sizes[0] : undefined;

  // Çəki və həcm yoxdursa, say ilə satılan mal ola bilər.
  const counts = [...clean.matchAll(/(?<![\d.,+])(\d+)\s*-?\s*(?:ƏDƏD|ƏD|ADET|Lİ|LI|LÜ|LU)(?![\p{L}\d])/giu)];
  if (counts.length === 1) return `${counts[0][1]} ədəd`;
  if (counts.length === 0 && /\sƏDƏD$/iu.test(clean)) return "1 ədəd";
  return undefined;
}
