import { Suspense } from "react";
import { Catalog } from "@/components/Catalog";
import { Hero } from "@/components/Hero";

const API = process.env.API_ORIGIN ?? "https://harada-ucuz-api.vercel.app";

const get = async (path: string) => {
  const res = await fetch(`${API}${path}`, { next: { revalidate: 600 } });
  if (!res.ok) throw new Error(`API ${res.status}`);
  return res.json();
};
const off = (d: any) => 1 - Number(d.price) / Number(d.oldPrice);

// "Günün ən böyük endirimi": əvvəl 50%-dən böyük endirimlər; yoxdursa 40%, sonra 30%.
// Uyğun gələnlərdən hər açılışda təsadüfi biri seçilir. Siyahı 10 dəqiqə yaddaşda qalır.
async function pickDeal() {
  try {
    for (const min of [50, 40, 30]) {
      const { data } = await get(`/deals?minDiscount=${min}&limit=100`);
      const pool = data.filter((d: any) => d.imageUrl && d.oldPrice && off(d) >= min / 100 - 1e-9 && off(d) < 0.9);
      if (!pool.length) continue;
      const deal = pool[Math.floor(Math.random() * pool.length)];
      const product = await get(`/products/${deal.product.id}`).catch(() => null);
      return { deal, product };
    }
  } catch {}
  return null;
}

async function multiStoreTotal() {
  try {
    const query = new URLSearchParams({ multiStore: "true", priced: "true", limit: "1" });
    return (await get(`/products?${query}`)).total as number;
  } catch {
    return null;
  }
}

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  // Axtarış nəticəsində başlıq göstərilmir: nəticələr dərhal görünsün.
  const searching = Boolean((await searchParams).q);
  const [pick, total] = searching ? [null, null] : await Promise.all([pickDeal(), multiStoreTotal()]);
  return (
    <>
      {searching ? null : <Hero pick={pick} total={total} />}
      <Suspense>
        <Catalog />
      </Suspense>
    </>
  );
}
