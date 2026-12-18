"use client";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { ProductCard } from "./Card";
import { Empty, PagedGrid } from "./Grid";

// Kateqoriya kartları: şəkil əvəzinə emoji, qısa ad.
const CATEGORY_CARD: Record<string, [string, string]> = {
  "meyve-terevez": ["🍎", "Meyvə və tərəvəz"],
  "sud-yumurta": ["🥛", "Süd və yumurta"],
  "et-kolbasa": ["🥩", "Ət və kolbasa"],
  baliq: ["🐟", "Balıq"],
  corek: ["🍞", "Çörək"],
  bakaliya: ["🌾", "Ərzaq"],
  "quru-meyve-qoz": ["🥜", "Quru meyvə"],
  "cay-qehve": ["☕", "Çay və qəhvə"],
  icki: ["🧃", "İçkilər"],
  sirniyyat: ["🍫", "Şirniyyat"],
  donmus: ["🍦", "Dondurulmuş"],
  alkoqol: ["🍷", "Alkoqollu"],
  temizlik: ["🧴", "Təmizlik"],
  gigiyena: ["🧼", "Gigiyena"],
  ushaq: ["🧸", "Uşaq"],
  heyvan: ["🐾", "Ev heyvanları"],
  diger: ["🛒", "Digər"],
};

export function Catalog() {
  const router = useRouter();
  const params = useSearchParams();
  const q = params.get("q") ?? "";
  const category = params.get("kateqoriya") ?? "";
  const multi = params.get("coxmarket") === "1";
  const [categories, setCategories] = useState<any[]>([]);

  // Kateqoriya süzgəci: yalnız hazırda qiyməti olan məhsulu olan kateqoriyalar görünür.
  useEffect(() => {
    api("/categories").then(({ data }) => setCategories(data)).catch(() => {}); // süzgəc olmasa da sayt işləyir
  }, []);

  const go = (next: Record<string, string>) => {
    const query = new URLSearchParams();
    for (const [k, v] of Object.entries({ q, kateqoriya: category, coxmarket: multi ? "1" : "", ...next })) if (v) query.set(k, v);
    router.replace(query.size ? `/?${query}` : "/", { scroll: false });
  };

  const title = q ? `“${q}” üzrə` : category ? (categories.find((c) => c.slug === category)?.name ?? "Məhsullar") : "Populyar məhsullar";
  const apiParams: Record<string, string> = { sortBy: "popular", order: "desc", priced: "true" };
  if (q) apiParams.q = q;
  if (multi) apiParams.multiStore = "true";
  if (category) apiParams.category = category;

  return (
    <>
      {categories.length ? (
        <nav className="wrap cat-cards" aria-label="Kateqoriyalar">
          {categories.map((c) => {
            const [icon, label] = CATEGORY_CARD[c.slug] ?? ["🛒", c.name];
            return (
              <button key={c.slug} type="button" title={c.name} aria-pressed={category === c.slug} onClick={() => go({ kateqoriya: category === c.slug ? "" : c.slug })}>
                <span className="cat-icon" aria-hidden="true">{icon}</span>
                <span className="cat-name">{label}</span>
              </button>
            );
          })}
        </nav>
      ) : null}
      <main className="wrap">
        <div className="head">
          <div><h2 className="title">{title}</h2></div>
          <label className="switch">
            <input type="checkbox" checked={multi} onChange={(e) => go({ coxmarket: e.target.checked ? "1" : "" })} />
            Yalnız 2+ marketdə olanlar
          </label>
        </div>
        <PagedGrid
          path="/products"
          params={apiParams}
          render={(p) => <ProductCard key={p.id} product={p} />}
          summary={(total) => `${total} məhsul, ən çox marketdə olanlar birinci`}
          empty={<Empty title="Heç nə tapılmadı" text="Daha qısa söz yaz, məsələn “süd” və ya “çay”."><button onClick={() => go({ q: "", kateqoriya: "", coxmarket: "" })}>Axtarışı təmizlə</button></Empty>}
        />
      </main>
    </>
  );
}
