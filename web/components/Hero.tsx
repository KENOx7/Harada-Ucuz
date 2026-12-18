"use client";
import Link from "next/link";
import { useRef } from "react";
import { colorOf, count, money, productPath } from "@/lib/format";
import { Festive, HatWord } from "./Festive";
import { StoreStrip } from "./StoreStrip";
import { Logo, Photo } from "./ui";

// Ana səhifənin başlığı: solda nə etdiyimiz, sağda ipdən asılmış rəf etiketi ("Günün ən böyük endirimi").
// Etiket açılanda bir dəfə yellənir, siçanla bir az əyilir. Heç bir ağır kitabxana yoxdur: yalnız CSS 3D.
export function Hero({ pick, total }: { pick: { deal: any; product: any } | null; total: number | null }) {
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

  const deal = pick?.deal;
  const percent = deal ? Math.round((1 - Number(deal.price) / Number(deal.oldPrice)) * 100) : 0;
  // Eyni məhsulun başqa marketlərdəki təzə qiymətləri (endirimli marketdən başqa).
  const others = (pick?.product?.offers ?? []).filter((o: any) => o.store.slug !== deal?.store.slug).slice(0, 3);
  const top = Math.max(Number(deal?.oldPrice ?? 1), ...others.map((o: any) => Number(o.price)));

  return (
    <section className="hero">
      <Festive />
      <div className="wrap hero-in">
        <div className="hero-copy">
          <h1>Bu <HatWord>gün</HatWord> harada ucuzdur?</h1>
          <p className="hero-lead">Beş marketin onlayn qiymətlərini hər gün yan-yana qoyuruq. Məhsulu tap, ən ucuzunu gör, səbətini qur, hansı marketə getməyin sərfəli olduğunu bil.</p>
          <StoreStrip className="hero-stores" />
          {total ? <p className="hero-note">{`${count(total)} məhsul ən azı iki marketdə müqayisə olunur`}</p> : null}
        </div>

        {deal ? (
          <div className="hang" onPointerMove={tilt} onPointerLeave={rest}>
            <span className="hang-string" aria-hidden="true" />
            <Link ref={tag} href={productPath(deal.product)} className="hang-tag" aria-label={`Günün ən böyük endirimi: ${deal.product.name}, ${percent}% endirimlə ${money(deal.price)}`}>
              <span className="hang-hole" aria-hidden="true" />
              <span className="hang-kicker">Günün ən böyük endirimi</span>
              <span className="hang-photo">
                <Photo url={deal.imageUrl} slug={deal.store.slug} />
                <span className="hang-stamp">{`−${percent}%`}</span>
              </span>
              <span className="hang-name">{deal.product.name}</span>
              <span className="hang-row">
                <span className="hang-price">
                  <b>{Number(deal.price).toFixed(2)}</b>
                  <i>₼</i>
                </span>
                <s>{money(deal.oldPrice)}</s>
              </span>
              <span className="hang-where"><Logo slug={deal.store.slug} />{`${deal.store.name}${deal.store.slug === "bravo" ? " (Wolt)" : ""}`}</span>
              {others.length ? (
                <span className="hang-bars">
                  <span className="hang-bars-title">Başqa marketlərdə</span>
                  {others.map((x: any) => (
                    <span key={x.store.slug + x.channel} className="hang-bar" style={{ ["--w" as any]: `${Math.max(18, (Number(x.price) / top) * 100)}%`, ["--c" as any]: colorOf(x.store.slug) }}>
                      <span>{x.store.name}</span>
                      <b>{money(x.price)}</b>
                    </span>
                  ))}
                </span>
              ) : null}
              <span className="hang-gap">{`${money(Number(deal.oldPrice) - Number(deal.price))} qənaət`}</span>
            </Link>
          </div>
        ) : null}
      </div>
    </section>
  );
}
