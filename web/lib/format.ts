// Server və brauzer eyni yazsın deyə (toLocaleString fərqli ola bilər): 12 345
export const count = (n: any) => String(Math.round(Number(n))).replace(/\B(?=(\d{3})+(?!\d))/g, "\u202f");
export const money = (value: any) => `${Number(value).toFixed(2)}\u00a0₼`; // qırılmayan boşluq: ₼ tək başına aşağı sətrə düşmür

// Hər marketin öz rəngi var: kartda, qrafikdə və səbətdə eyni rəng onu tanıdır.
const STORE_COLOR: Record<string, string> = { bravo: "#159947", araz: "#b36b00", bazarstore: "#2b2f36", oba: "#1769d1", neptun: "#b5338a" };
export const STORE_MONO: Record<string, string> = { bravo: "BR", araz: "AR", bazarstore: "BZ", oba: "OB", neptun: "NE" };
export const STORE_LOGO: Record<string, string> = { bazarstore: "bazarstore.png", araz: "araz.png", oba: "oba.ico", neptun: "neptun.png", bravo: "bravo.png" };
export const colorOf = (slug: string) => STORE_COLOR[slug] ?? "#7a8780";

const AZ: Record<string, string> = { ə: "e", ı: "i", ö: "o", ü: "u", ş: "s", ç: "c", ğ: "g", İ: "i" };
export const slugOf = (name: string) =>
  String(name ?? "")
    .replace(/[əıöüşçğİ]/gi, (ch) => AZ[ch] ?? AZ[ch.toLowerCase()] ?? ch)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60)
    .replace(/-+$/, "");
export const productPath = (product: { id: string; name: string }) => `/mehsul/${[slugOf(product.name), product.id].filter(Boolean).join("-")}`;
const UUID_END = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const idFromSegment = (segment = "") => segment.match(UUID_END)?.[0] ?? segment;

export function formatSize(product: any) {
  const { packSize: n, packUnit: unit } = product;
  if (!n) return "";
  if (unit === "G") return n >= 1000 ? `${n / 1000} kq` : `${n} q`;
  if (unit === "ML") return n >= 1000 ? `${n / 1000} l` : `${n} ml`;
  return `${n} ədəd`;
}

const MONTHS = ["yanvar", "fevral", "mart", "aprel", "may", "iyun", "iyul", "avqust", "sentyabr", "oktyabr", "noyabr", "dekabr"];
// Server (UTC) və brauzer eyni gün/ayı göstərsin deyə Bakı vaxtı ilə hesablanır.
const BAKU = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Baku", day: "numeric", month: "numeric" });
export const shortDate = (value: any) => {
  const parts = BAKU.formatToParts(new Date(value));
  const day = parts.find((p) => p.type === "day")!.value;
  const month = Number(parts.find((p) => p.type === "month")!.value);
  return `${day} ${MONTHS[month - 1]}`;
};
export const isWolt = (price: any) => price.channel === "THIRD_PARTY";
export const labelOf = (price: any) => (isWolt(price) ? `${price.store.name} (Wolt)` : price.store.name);
export function discount(price: any) {
  if (!price?.oldPrice) return 0;
  return Math.round((1 - Number(price.price) / Number(price.oldPrice)) * 100);
}
