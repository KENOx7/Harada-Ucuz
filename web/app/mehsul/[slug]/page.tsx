import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ProductView } from "@/components/ProductView";
import { idFromSegment } from "@/lib/format";

const API = process.env.API_ORIGIN ?? "https://harada-ucuz.vercel.app";
const get = async (path: string) => {
  const res = await fetch(`${API}${path}`, { next: { revalidate: 120 } });
  if (res.status === 404 || res.status === 400) return null;
  if (!res.ok) throw new Error(`API ${res.status}`);
  return res.json();
};

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const product = await get(`/products/${idFromSegment((await params).slug)}`).catch(() => null);
  return product ? { title: product.name, description: `${product.name}: marketlərdə qiymət müqayisəsi və qiymət tarixçəsi.` } : { title: "Məhsul tapılmadı" };
}

// Məhsul serverdə hazırlanır (axtarış motoru və paylaşım üçün başlıq hazır olur); səbət düymələri brauzerdə işləyir.
export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const id = idFromSegment((await params).slug);
  const to = new Date();
  const from = new Date(to.getTime() - 89 * 24 * 60 * 60 * 1000);
  from.setMinutes(0, 0, 0);
  to.setMinutes(0, 0, 0);
  const range = new URLSearchParams({ from: from.toISOString(), to: new Date(to.getTime() + 3600_000).toISOString() });
  const [product, past, stores] = await Promise.all([
    get(`/products/${id}`),
    get(`/products/${id}/price-history?${range}`).catch(() => ({ data: [] })),
    get("/stores").catch(() => []),
  ]);
  if (!product) notFound();
  const labels = Object.fromEntries((stores?.data ?? stores).map((s: any) => [s.slug, s.name]));
  // Eyni kateqoriyadan 20 populyar məhsul (slayder üçün), bu məhsulun özü çıxmaq şərti ilə.
  const related = product.category
    ? await get(`/products?${new URLSearchParams({ category: product.category, priced: "true", sortBy: "popular", order: "desc", limit: "21" })}`)
        .then((r) => (r?.data ?? []).filter((p: any) => p.id !== product.id).slice(0, 20))
        .catch(() => [])
    : [];
  return <ProductView product={product} history={past?.data ?? []} labels={labels} related={related} />;
}
