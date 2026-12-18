import { Suspense } from "react";
import { Catalog } from "@/components/Catalog";
import { Hero } from "@/components/Hero";

const API = process.env.API_ORIGIN ?? "https://harada-ucuz-api.vercel.app";

// "Günün fərqi": ən çox marketdə satılan məhsullar arasından ən ucuz ilə ən baha qiymət arasında fərqi ən böyük olanı.
// Serverdə hazırlanır və 10 dəqiqə yaddaşda qalır: ana səhifənin ilk görünən hissəsi JavaScript gözləmir.
async function pickOfTheDay() {
  try {
    const query = new URLSearchParams({ multiStore: "true", priced: "true", sortBy: "popular", order: "desc", limit: "60" });
    const res = await fetch(`${API}/products?${query}`, { next: { revalidate: 600 } });
    if (!res.ok) return null;
    const { data, total } = await res.json();
    const scored = data
      .filter((p: any) => p.imageUrl && p.prices.length >= 3)
      .map((p: any) => {
        const low = Number(p.prices[0].price);
        const high = Number(p.prices[p.prices.length - 1].price);
        return { p, gap: high - low, share: 1 - low / high };
      })
      .filter((x: any) => x.share < 0.6) // çox böyük fərq çox vaxt səhv uyğunlaşmadır
      .sort((a: any, b: any) => b.share - a.share);
    return scored[0] ? { product: scored[0].p, multiStoreTotal: total as number } : null;
  } catch {
    return null;
  }
}

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  // Axtarış nəticəsində başlıq göstərilmir: nəticələr dərhal görünsün.
  const searching = Boolean((await searchParams).q);
  const pick = searching ? null : await pickOfTheDay();
  return (
    <>
      {searching ? null : <Hero pick={pick} />}
      <Suspense>
        <Catalog />
      </Suspense>
    </>
  );
}
