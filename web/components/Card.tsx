"use client";
import Link from "next/link";
import { colorOf, discount, labelOf, isWolt, money, productPath, shortDate } from "@/lib/format";
import { Foot, Logo, Photo, Price } from "./ui";

// Ən ucuz qiyməti təklif edən BÜTÜN marketlər (bərabərlikdə hamısı) şəklin üstündə göstərilir.
function TopRow({ list, off }: { list: any[]; off: number }) {
  return (
    <div className="top">
      <div className={`where${list.length > 1 ? " multi" : ""}`}>
        {list.slice(0, 3).map((p) => (
          <span key={p.store.slug} className="where-chip" title={labelOf(p)}>
            <Logo slug={p.store.slug} />
            <span>{labelOf(p)}</span>
          </span>
        ))}
      </div>
      {off >= 1 ? <span className="badge">{`−${off}%`}</span> : null}
    </div>
  );
}

export function CardTag({ best, lead, stale = false }: { best: any; lead: string; stale?: boolean }) {
  return (
    <div className={`shelf-mini${stale ? " stale" : ""}`}>
      <div className="lead">{lead}</div>
      <div className="row">
        <Price value={best.price} />
        {best.oldPrice ? <s>{money(best.oldPrice)}</s> : null}
      </div>
    </div>
  );
}

// Digər marketlər: hər biri ən ucuzdan nə qədər bahadır; zolağın uzunluğu qiymətlə mütənasibdir.
function Ladder({ best, rest, prices }: { best: any; rest: any[]; prices: any[] }) {
  const top = Number(prices[prices.length - 1].price);
  return (
    <ul className="ladder">
      {rest.slice(0, 2).map((p) => {
        const extra = Number(p.price) - Number(best.price);
        return (
          <li key={p.store.slug + p.channel}>
            <span className="who">
              <Logo slug={p.store.slug} />
              <span className="who-text">
                <span className={isWolt(p) ? "wolt" : ""}>{labelOf(p)}</span>
                {extra > 0.004 ? <small>{`${extra.toFixed(2)} ₼ baha`}</small> : null}
              </span>
            </span>
            <span className="val">{money(p.price)}</span>
            <span className="meter" style={{ width: `${Math.max(25, (Number(p.price) / top) * 100)}%`, ["--c" as any]: colorOf(p.store.slug) }} />
          </li>
        );
      })}
      {rest.length > 2 ? <li className="more">{`və daha ${rest.length - 2} market`}</li> : null}
    </ul>
  );
}

function leadText(prices: any[], best: any, tied: any[]) {
  const gap = Math.round((1 - Number(best.price) / Number(prices[prices.length - 1].price)) * 100);
  if (tied.length > 1) return `${tied.length} marketdə eyni qiymət`;
  return gap >= 3 ? `Ən bahadan ${gap}% ucuz` : "Ən ucuz qiymət";
}

export function ProductCard({ product }: { product: any }) {
  // Təzə qiymət yoxdursa, son bilinən (köhnə) qiymət tarixi ilə göstərilir; köhnə qiymət endirim kimi göstərilmir.
  const stale = !product.prices.length && (product.lastKnown?.length ?? 0) > 0;
  const prices = stale ? product.lastKnown.map((p: any) => ({ ...p, oldPrice: null })) : product.prices;
  const best = prices[0];
  const tied = best ? prices.filter((p: any) => p.price === best.price) : [];
  const others = best ? prices.filter((p: any) => !tied.includes(p)) : [];
  return (
    <article className="card">
      <Link href={productPath(product)} aria-label={product.name}>
        <TopRow list={tied} off={discount(best)} />
        <div className="media"><Photo url={product.imageUrl} slug={best?.store?.slug} /></div>
        <div className="name">{product.name}</div>
      </Link>
      {best ? <CardTag best={best} lead={stale ? `${shortDate(best.observedAt)} tarixli qiymət` : leadText(prices, best, tied)} stale={stale} /> : <div className="tag none">Hazırda qiymət yoxdur</div>}
      {best ? (
        <div className="compare">
          {others.length ? <Ladder best={best} rest={others} prices={prices} /> : <p className="alone">{stale ? "Qiymət yenilənəndə burada görünəcək." : "Başqa marketdə təzə qiymət yoxdur."}</p>}
        </div>
      ) : <div className="compare" />}
      <Foot product={{ id: product.id, name: product.name }} />
    </article>
  );
}

export function DealCard({ deal }: { deal: any }) {
  const product = { id: deal.product.id, name: deal.product.name };
  return (
    <article className="card">
      <Link href={productPath(product)} aria-label={product.name}>
        <TopRow list={[{ store: deal.store, channel: "WEB" }]} off={discount(deal)} />
        <div className="media"><Photo url={deal.imageUrl} slug={deal.store?.slug} /></div>
        <div className="name">{product.name}</div>
      </Link>
      <CardTag best={{ price: deal.price, oldPrice: deal.oldPrice }} lead={`${money(Number(deal.oldPrice) - Number(deal.price))} ucuz`} />
      <div className="compare" />
      <Foot product={product} />
    </article>
  );
}
