"use client";
import Link from "next/link";
import { useRef } from "react";
import { colorOf, count, labelOf, money, productPath } from "@/lib/format";
import { StoreStrip } from "./StoreStrip";
import { Logo, Photo } from "./ui";

// Ana səhifənin başlığı: solda nə etdiyimiz, sağda ipdən asılmış rəf etiketi ("Günün fərqi").
// Etiket açılanda bir dəfə yellənir, siçanla bir az əyilir. Heç bir ağır kitabxana yoxdur: yalnız CSS 3D.
export function Hero({ pick }: { pick: { product: any; multiStoreTotal: number } | null }) {
  const tag = useRef<HTMLAnchorElement>(null);
  const frame = useRef(0);

  const tilt = (e: React.PointerEvent) => {
    if (e.pointerType !== "mouse" || !tag.current) return;
    const box = tag.current.getBoundingClientRect();
    const x = (e.clientX - box.left) / box.width - 0.5;
    const y = (e.clientY - box.top) / box.height - 0.5;
    cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(() => {
      tag.current?.style.setProperty("--ry", `${(x * 16).toFixed(2)}deg`);
      tag.current?.style.setProperty("--rx", `${(-y * 10).toFixed(2)}deg`);
    });
  };
  const rest = () => {
    tag.current?.style.setProperty("--ry", "0deg");
    tag.current?.style.setProperty("--rx", "0deg");
  };

  const p = pick?.product;
  const prices = p?.prices ?? [];
  const low = prices[0];
  const high = prices[prices.length - 1];
  const top = high ? Number(high.price) : 1;

  return (
    <section className="hero">
      <div className="wrap hero-in">
        <div className="hero-copy">
          <h1>Bu gün harada ucuzdur?</h1>
          <p className="hero-lead">Beş marketin onlayn qiymətlərini hər gün yan-yana qoyuruq. Məhsulu tap, ən ucuzunu gör, səbətini qur, hansı marketə getməyin sərfəli olduğunu bil.</p>
          <StoreStrip className="hero-stores" />
          {pick ? <p className="hero-note">{`${count(pick.multiStoreTotal)} məhsul ən azı iki marketdə müqayisə olunur`}</p> : null}
        </div>

        {p && low && high ? (
          <div className="hang" onPointerMove={tilt} onPointerLeave={rest}>
            <span className="hang-string" aria-hidden="true" />
            <Link ref={tag} href={productPath(p)} className="hang-tag" aria-label={`Günün fərqi: ${p.name}, ən ucuz ${money(low.price)}`}>
              <span className="hang-hole" aria-hidden="true" />
              <span className="hang-kicker">Günün fərqi</span>
              <span className="hang-photo"><Photo url={p.imageUrl} slug={low.store.slug} /></span>
              <span className="hang-name">{p.name}</span>
              <span className="hang-price">
                <b>{Number(low.price).toFixed(2)}</b>
                <i>₼</i>
              </span>
              <span className="hang-where"><Logo slug={low.store.slug} />{`Ən ucuz: ${labelOf(low)}`}</span>
              <span className="hang-bars">
                {prices.slice(0, 5).map((x: any) => (
                  <span key={x.store.slug + x.channel} className="hang-bar" style={{ ["--w" as any]: `${Math.max(18, (Number(x.price) / top) * 100)}%`, ["--c" as any]: colorOf(x.store.slug) }}>
                    <span>{x.store.name}</span>
                    <b>{money(x.price)}</b>
                  </span>
                ))}
              </span>
              <span className="hang-gap">{`Ən baha ilə fərq: ${money(Number(high.price) - Number(low.price))}`}</span>
            </Link>
          </div>
        ) : null}
      </div>
    </section>
  );
}
