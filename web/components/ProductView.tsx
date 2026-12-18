"use client";
import Link from "next/link";
import { useEffect } from "react";
import { CATEGORY_CARD } from "@/lib/categories";
import { discount, formatSize, isWolt, labelOf, money, productPath, shortDate } from "@/lib/format";
import { Festive } from "./Festive";
import { HistoryChart } from "./HistoryChart";
import { Rail } from "./Rail";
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

function StoreRow({ price, best, dim, note, top }: { price: any; best: boolean; dim: boolean; note: string; top: number }) {
  return (
    <div className={`srow${best ? " best" : ""}${dim ? " dim" : ""}`} style={{ ["--w" as any]: `${Math.max(12, (Number(price.price) / top) * 100)}%` }}>
      <div className="who"><Logo slug={price.store.slug} /><div><span>{labelOf(price)}</span><small>{note}</small></div></div>
      <span className="p">{price.oldPrice ? <s>{money(price.oldPrice)}</s> : null}{money(price.price)}</span>
      <a className="go" href={price.sourceUrl} target="_blank" rel="noopener noreferrer" aria-label={`${price.store.name} saytında aç`}><Icon name="external" /></a>
    </div>
  );
}

// Tarixçədən qısa xülasə: 90 gündə ən aşağı və ən yüksək qiymət, marketlər arası fərq.
function Facts({ offers, history, labels }: { offers: any[]; history: any[]; labels: Record<string, string> }) {
  const low = history.reduce((a: any, r: any) => (!a || Number(r.price) < Number(a.price) ? r : a), null);
  const high = history.reduce((a: any, r: any) => (!a || Number(r.price) > Number(a.price) ? r : a), null);
  const spread = offers.length > 1 ? Number(offers[offers.length - 1].price) - Number(offers[0].price) : 0;
  const items = [
    { label: "Marketlər", value: String(offers.length), note: offers.length > 1 ? "təzə qiyməti olan" : "yalnız birində var" },
    { label: "Marketlər arası fərq", value: spread > 0.004 ? money(spread) : "—", note: spread > 0.004 ? "ən ucuz ilə ən baha arası" : "qiymətlər eynidir" },
    low ? { label: "90 gündə ən aşağı", value: money(low.price), note: `${labels[low.store] ?? low.store}, ${shortDate(low.observedAt)}` } : null,
    high ? { label: "90 gündə ən yüksək", value: money(high.price), note: `${labels[high.store] ?? high.store}, ${shortDate(high.observedAt)}` } : null,
  ].filter(Boolean) as { label: string; value: string; note: string }[];
  return (
    <dl className="facts">
      {items.map((f) => (
        <div key={f.label}>
          <dt>{f.label}</dt>
          <dd>{f.value}</dd>
          <small>{f.note}</small>
        </div>
      ))}
    </dl>
  );
}

export function ProductView({ product, history, labels, related = [] }: { product: any; history: any[]; labels: Record<string, string>; related?: any[] }) {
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
  const [emoji, catName] = CATEGORY_CARD[product.category] ?? [];
  const top = last ? Number(last.price) : 1;

  return (
    <main className="pdp-page">
      <section className="pdp-band">
        <Festive />
        <div className="wrap">
          <nav className="crumbs" aria-label="Yol">
            <Link href="/"><Icon name="back" />Kataloq</Link>
            {catName ? <Link href={`/?kateqoriya=${product.category}`}>{`${emoji} ${catName}`}</Link> : null}
          </nav>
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
              {first ? <ShelfLabel first={first} offers={offers} gain={gain} stale={stale} /> : <p className="muted">Hazırda heç bir marketdə təsdiqlənmiş qiymət yoxdur.</p>}
              <div className="chips-row">{unconfirmed ? <span className="chip warn"><Icon name="warn" size={14} />Stok təsdiqlənməyib, marketə baxıb yoxla</span> : null}</div>
              <Foot product={{ id: product.id, name: product.name }} />
            </div>
          </div>
        </div>
      </section>

      <div className="wrap pdp-body">
        <div className="pdp-cols">
          <section className="panel">
            <h2 className="panel-title">Marketlərdə qiymət</h2>
            {offers.length ? (
              <div className="rows">
                {offers.map((o: any) => (
                  <StoreRow key={o.store.slug + o.channel} price={o} top={top} best={offers.length > 1 && o.price === first.price} dim={stale} note={`${stale ? "Son qiymət" : "Yenilənib"}: ${shortDate(o.observedAt)}`} />
                ))}
              </div>
            ) : <p className="muted">Hazırda heç bir marketdə qiymət yoxdur.</p>}
            <p className="hint">Sarı etiket ən ucuz qiymətdir. Ox düyməsi marketin öz səhifəsini açır.</p>
          </section>
          <section className="panel">
            <h2 className="panel-title">Qısa xülasə</h2>
            <Facts offers={offers} history={history} labels={labels} />
          </section>
        </div>

        <section className="panel chart-card">
          <h2>Qiymət tarixçəsi</h2>
          <p className="sub">Son 90 gün, hər market öz rəngində</p>
          <HistoryChart rows={history} labels={labels} />
        </section>

        {related.length ? <Rail title={catName ? `${catName}: digər məhsullar` : "Oxşar məhsullar"} sub="Bu kateqoriyada ən çox marketdə satılanlar" items={related} /> : null}
      </div>
    </main>
  );
}

const history_replace = (path: string) => window.history.replaceState(null, "", path);
export { isWolt };
