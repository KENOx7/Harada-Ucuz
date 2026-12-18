"use client";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { count } from "@/lib/format";
import { ProductCard } from "./Card";
import { CategoryIcon } from "./CategoryIcon";
import { Empty, PagedGrid } from "./Grid";

// Kateqoriya kartları: qısa ad (ikon CategoryIcon-dadır).
const SHORT: Record<string, string> = {
  "meyve-terevez": "Meyvə, tərəvəz", "sud-yumurta": "Süd, yumurta", "et-kolbasa": "Ət, kolbasa", baliq: "Balıq", corek: "Çörək",
  bakaliya: "Ərzaq", "quru-meyve-qoz": "Quru meyvə", "cay-qehve": "Çay, qəhvə", icki: "İçkilər", sirniyyat: "Şirniyyat",
  donmus: "Dondurulmuş", alkoqol: "Alkoqollu", temizlik: "Təmizlik", gigiyena: "Gigiyena", ushaq: "Uşaq", heyvan: "Ev heyvanları", diger: "Digər",
};

// Hər kateqoriyanın öz yumşaq rəng çaları (ikon fonunda).
const HUE: Record<string, number> = {
  "meyve-terevez": 110, "sud-yumurta": 200, "et-kolbasa": 355, baliq: 190, corek: 35, bakaliya: 45, "quru-meyve-qoz": 25, "cay-qehve": 20,
  icki: 170, sirniyyat: 330, donmus: 205, alkoqol: 290, temizlik: 180, gigiyena: 250, ushaq: 50, heyvan: 15, diger: 160,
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
        <nav className="wrap cat-cards" aria-label="Kateqoriyalar" id="kateqoriyalar">
          {categories.map((c) => {
            return (
              <button key={c.slug} type="button" title={c.name} aria-pressed={category === c.slug} onClick={() => go({ kateqoriya: category === c.slug ? "" : c.slug })} style={{ ["--hue" as any]: HUE[c.slug] ?? 160 }}>
                <span className="cat-icon"><CategoryIcon slug={c.slug} /></span>
                <span className="cat-name">{SHORT[c.slug] ?? c.name}</span>
                <span className="cat-count">{count(c.count)}</span>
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
