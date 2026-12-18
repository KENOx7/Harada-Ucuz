"use client";
import { DealCard } from "@/components/Card";
import { Empty, PagedGrid } from "@/components/Grid";

export default function Page() {
  return (
    <main className="wrap">
      <div className="head"><div><h2 className="title">Endirimlər</h2></div></div>
      <PagedGrid
        path="/deals"
        params={{}}
        render={(d) => <DealCard key={d.id ?? d.product.id + d.store.slug} deal={d} />}
        summary={(total) => `${total} endirimli təklif, ən təzələri birinci`}
        empty={<Empty title="Hazırda endirim yoxdur" text="Qiymətlər yenilənəndə burada görünəcək." />}
      />
    </main>
  );
}
