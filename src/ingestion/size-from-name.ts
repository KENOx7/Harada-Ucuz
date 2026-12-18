// Məhsulun adından ölçünü tapır. Əmin deyiliksə undefined qaytarır.
//   "AZERSÜD XAMA 180 Q 15%" → "180 Q"
//   "Salfet 70əd", "TUALET KAĞIZI 8 Lİ" → "70 ədəd", "8 ədəd"
export function sizeFromName(name: string) {
  // "(1x48)" və sondakı "1X12" qutuda neçə ədəd olduğunu bildirir, məhsulun ölçüsü deyil.
  const clean = name
    .replace(/\(\s*\d+\s*[x×*]\s*\d+\s*\)/gi, " ")
    .replace(/\s1\s*[x×*]\s*\d+\s*$/i, " ")
    .trim();
  if (/\d\s*[x×*]\s*\d/i.test(clean)) return multipackSize(clean);

  const sizes = clean.match(/\d+(?:[.,]\d+)?\s*(?:KQ|KG|QR|GR|Q|G|ML|LT|L)(?!\p{L})/giu);
  // İki fərqli ölçü yazılıbsa hansının düz olduğunu bilmirik.
  if (sizes) return sizes.length === 1 ? sizes[0] : undefined;

  // Çəki və həcm yoxdursa, say ilə satılan mal ola bilər.
  const counts = [...clean.matchAll(/(?<![\d.,+])(\d+)\s*-?\s*(?:ƏDƏD|ƏD|ADET|RULON|PCS|Lİ|LI|LÜ|LU)(?![\p{L}\d])/giu)];
  if (counts.length === 1) return `${counts[0][1]} ədəd`;
  if (counts.length === 0 && /\sƏDƏD$/iu.test(clean)) return "1 ədəd";
  // Rəqəmsiz "... KG" kiloqramla satılan maldır: "PENDIR SEBA AG KG", bitişik yazılan "Armud Düşeskq".
  if (counts.length === 0 && /\p{L}\s*(?:KQ|KG)\.?$/iu.test(clean)) return "1 kq";
  if (counts.length === 0 && PIECE.test(clean.toLocaleLowerCase("az"))) return "1 ədəd";
  return undefined;
}

// Ölçüsü yazılmayan, amma həmişə bir-bir satılan mallar. Saç boyasını tonun nömrəsi ayırır, o, adda qalır.
const PIECE = /siqaret|di[sş] f[ıi]r[cç]as|sa[cç] boya/;

// Kiçik paketlərdən ibarət qutu ("25X1.5GR" çay, "8X20GR" pendir) bütöv satılır: ümumi çəki götürülür.
// İri ölçüdə ("6X1 L", "10x250 qr") rəqəm bəzən topdan satış qutusunu bildirir, ona görə ölçü götürülmür.
const MAX_SMALL_PACK = 60;
function multipackSize(name: string) {
  const packs = [...name.matchAll(/(?<![\d.,x×*])(\d+)\s*[x×*]\s*(\d+(?:[.,]\d+)?)\s*(QR|GR|Q|G|ML)(?!\p{L})/giu)];
  const measures = name.match(/\d\s*(?:KQ|KG|QR|GR|Q|G|ML|LT|L)(?!\p{L})/giu) ?? [];
  if (packs.length !== 1 || measures.length !== 1) return undefined;
  const [, count, each, unit] = packs[0];
  const one = Number(each.replace(",", "."));
  if (one > MAX_SMALL_PACK) return undefined;
  return `${Math.round(Number(count) * one * 10) / 10} ${unit}`;
}
