"use client";
import Link from "next/link";
import { useEffect } from "react";
import { discount, formatSize, isWolt, labelOf, money, productPath, shortDate } from "@/lib/format";
import { HistoryChart } from "./HistoryChart";
import { Foot, Icon, Logo, Photo, Price } from "./ui";

function ShelfLabel({ first, offers, gain, stale }: { first: any; offers: any[]; gain: number; stale: boolean }) {
  const off = discount(first);
  const tied = offers.filter((o) => o.price === first.price);
  return (
    <div className={`shelf${stale ? " stale" : ""}`}>
      <div className="shelf-head">
        <span>{stale ? "Köhnə qiymət (yenilənməyib)" : tied.length > 1 ? "Ən ucuz qiymət (eyni)" : "Ən ucuz qiymət"}</span>
        <span>{`${shortDate(first.observedAt)} tarixinə`}</span>
      </div>
      <div className="shelf-main">
        <Price value={first.price} />
        {first.oldPrice || off >= 1 ? (
          <div className="was">{first.oldPrice ? <s>{money(first.oldPrice)}</s> : null}{off >= 1 ? <b>{`−${off}%`}</b> : null}</div>
        ) : null}
      </div>
      <div className="shelf-stores">
        {tied.map((p) => (
          <span key={p.store.slug + p.channel} className="where-chip"><Logo slug={p.store.slug} /><span>{labelOf(p)}</span></span>
        ))}
      </div>
      {stale ? (
        <div className="shelf-save"><Icon name="warn" size={15} />Bu qiymət köhnədir. Marketdə yoxla, yenilənəndə avtomatik dəyişəcək.</div>
      ) : gain > 0.004 ? (
        <div className="shelf-save"><Icon name="check" size={15} />{`Ən bahadan ${money(gain)} ucuz`}</div>
      ) : null}
    </div>
  );
}

function StoreRow({ price, best, dim, note }: { price: any; best: boolean; dim: boolean; note: string }) {
  return (
    <div className={`srow${best ? " best" : ""}${dim ? " dim" : ""}`}>
      <div className="who"><Logo slug={price.store.slug} /><div><span>{labelOf(price)}</span><small>{note}</small></div></div>
      <span className="p">{price.oldPrice ? <s>{money(price.oldPrice)}</s> : null}{money(price.price)}</span>
      <a className="go" href={price.sourceUrl} target="_blank" rel="noopener noreferrer" aria-label={`${price.store.name} saytında aç`}><Icon name="external" /></a>
    </div>
  );
}

export function ProductView({ product, history, labels }: { product: any; history: any[]; labels: Record<string, string> }) {
  // Ünvanda həmişə adın yazıldığı təmiz link qalsın (yalnız id ilə açılıbsa düzəldilir).
  useEffect(() => {
    const canonical = productPath(product);
    if (location.pathname !== canonical) history_replace(canonical);
  }, [product]);

  const fresh = product.offers.map((o: any) => ({ ...o, channel: o.channel ?? "WEB" }));
  const stale = !fresh.length && (product.lastKnown?.length ?? 0) > 0;
  const offers = stale ? product.lastKnown.map((o: any) => ({ ...o, oldPrice: null, channel: "WEB" })) : fresh;
  const first = offers[0];
  const last = offers[offers.length - 1];
  const unconfirmed = !stale && offers.some((o: any) => !o.stockConfirmed);
  const gain = first && last ? Number(last.price) - Number(first.price) : 0;
  const off = discount(first);

  return (
    <main className="wrap">
      <Link className="back" href="/"><Icon name="back" />Kataloq</Link>
      <div className="pdp">
        <div className="media">
          <Photo url={product.imageUrl} slug={first?.store?.slug} />
          {off >= 1 ? <span className="badge">{`−${off}%`}</span> : null}
        </div>
        <div className="info">
          <div>
            <h1>{product.name}</h1>
            <p className="sub">{[product.brand !== "Brendsiz" ? product.brand : null, formatSize(product)].filter(Boolean).join(" · ")}</p>
          </div>
          {first ? <ShelfLabel first={first} offers={offers} gain={gain} stale={stale} /> : null}
          <div className="chips-row">{unconfirmed ? <span className="chip warn"><Icon name="warn" size={14} />Stok təsdiqlənməyib</span> : null}</div>
          <div className="panel">
            {offers.length ? (
              <div className="rows">
                {offers.map((o: any) => (
                  <StoreRow key={o.store.slug + o.channel} price={o} best={offers.length > 1 && o.price === first.price} dim={stale} note={`${stale ? "Son qiymət" : "Yenilənib"}: ${shortDate(o.observedAt)}`} />
                ))}
              </div>
            ) : <p className="muted">Hazırda heç bir marketdə təsdiqlənmiş qiymət yoxdur.</p>}
            <p className="hint">Sarı etiket ən ucuz qiymətdir. Stok təsdiqlənməyibsə, markete baxıb yoxla.</p>
          </div>
          <Foot product={{ id: product.id, name: product.name }} />
        </div>
      </div>
      <section className="panel chart-card">
        <h2>Qiymət tarixçəsi</h2>
        <p className="sub">Son 90 gün, hər market öz rəngində</p>
        <HistoryChart rows={history} labels={labels} />
      </section>
    </main>
  );
}

const history_replace = (path: string) => window.history.replaceState(null, "", path);
export { isWolt };
