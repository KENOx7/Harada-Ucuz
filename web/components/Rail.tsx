"use client";
import { useRef } from "react";
import { ProductCard } from "./Card";

// Üfüqi slayder: telefonda barmaqla sürüşür, kompüterdə oxlarla. Kartlar adi məhsul kartıdır.
export function Rail({ title, sub, items }: { title: string; sub?: string; items: any[] }) {
  const track = useRef<HTMLDivElement>(null);
  const move = (dir: number) => {
    const el = track.current;
    if (el) el.scrollBy({ left: dir * el.clientWidth * 0.85, behavior: "smooth" });
  };
  return (
    <section className="rail" aria-label={title}>
      <div className="rail-head">
        <div>
          <h2>{title}</h2>
          {sub ? <p className="sub">{sub}</p> : null}
        </div>
        <div className="rail-nav">
          <button type="button" aria-label="Geri" onClick={() => move(-1)}>‹</button>
          <button type="button" aria-label="İrəli" onClick={() => move(1)}>›</button>
        </div>
      </div>
      <div className="rail-track" ref={track}>
        {items.map((p) => (
          <div className="rail-item" key={p.id}>
            <ProductCard product={p} />
          </div>
        ))}
      </div>
    </section>
  );
}
