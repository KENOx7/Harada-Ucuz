"use client";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { DealCard } from "@/components/Card";
import { Empty, PagedGrid } from "@/components/Grid";
import { STORES } from "@/components/StoreStrip";

// Seçim ünvanda qalır (/endirimler?market=bravo): link paylaşmaq və geri qayıtmaq işləsin.
function Deals() {
  const router = useRouter();
  const wanted = useSearchParams().get("market");
  const current = STORES.find(([slug]) => slug === wanted);
  const pick = (slug?: string) => router.push(slug ? `/endirimler?market=${slug}` : "/endirimler", { scroll: false });
  return (
    <>
      <div className="store-pick" role="group" aria-label="Market seçimi">
        <button type="button" aria-pressed={!current} onClick={() => pick()}>Hamısı</button>
        {STORES.map(([slug, name, file]) => (
          <button key={slug} type="button" aria-pressed={slug === current?.[0]} onClick={() => pick(slug)}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`/logos/${file}`} alt="" width={30} height={30} />
            {name}
          </button>
        ))}
      </div>
      <PagedGrid
        path="/deals"
        params={current ? { store: current[0] } : {}}
        render={(d) => <DealCard key={`${d.product.id} ${d.store.slug} ${d.price} ${d.sourceUrl}`} deal={d} />}
        summary={(total) => `${current ? `${current[1]}: ` : ""}${total} endirimli təklif, ən təzələri birinci`}
        empty={<Empty title={current ? `${current[1]} marketində hazırda endirim yoxdur` : "Hazırda endirim yoxdur"} text="Qiymətlər yenilənəndə burada görünəcək." />}
      />
    </>
  );
}

export default function Page() {
  return (
    <main className="wrap">
      <div className="head"><div><h2 className="title">Endirimlər</h2></div></div>
      <Suspense>
        <Deals />
      </Suspense>
    </main>
  );
}
