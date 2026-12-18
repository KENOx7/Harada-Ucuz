"use client";
import { useState } from "react";
import { STORE_LOGO, STORE_MONO, colorOf, labelOf } from "@/lib/format";
import { useApp } from "./Provider";

export function Mono({ slug }: { slug: string }) {
  return (
    <i className="mono" style={{ background: colorOf(slug) }}>
      {STORE_MONO[slug] ?? slug.slice(0, 2).toUpperCase()}
    </i>
  );
}

// Marketin öz saytından götürülmüş kiçik loqo; fayl yoxdursa rəngli qısa işarə.
export function Logo({ slug }: { slug: string }) {
  const [broken, setBroken] = useState(false);
  if (!STORE_LOGO[slug] || broken) return <Mono slug={slug} />;
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={`/logos/${STORE_LOGO[slug]}`} alt="" className="logo-img" width={24} height={24} onError={() => setBroken(true)} />;
}

export const Dot = ({ slug }: { slug: string }) => <span className="dot" style={{ background: colorOf(slug) }} />;

// Şəkil yoxdursa (və ya yüklənmirsə) marketin loqosu solğun göstərilir.
export function Photo({ url, className = "img", slug }: { url?: string | null; className?: string; slug?: string | null }) {
  const [broken, setBroken] = useState(false);
  if (!url || broken) {
    return slug && STORE_LOGO[slug] ? (
      <div className={`${className} nophoto`} title="Şəkil yoxdur">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={`/logos/${STORE_LOGO[slug]}`} alt="" className="ghost-logo" />
      </div>
    ) : (
      <div className={`${className} nophoto`}>şəkil yoxdur</div>
    );
  }
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={url} alt="" loading="lazy" className={className} onError={() => setBroken(true)} />;
}

const ICONS: Record<string, string[]> = {
  back: ["M15 18l-6-6 6-6"],
  external: ["M7 17L17 7", "M8 7h9v9"],
  warn: ["M12 3l10 18H2z", "M12 10v5", "M12 18v.01"],
  check: ["M5 13l4 4L19 7"],
};
export const Icon = ({ name, size = 18 }: { name: string; size?: number }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {ICONS[name].map((d) => (
      <path key={d} d={d} />
    ))}
  </svg>
);

export const Price = ({ value, className = "price" }: { value: any; className?: string }) => {
  const [whole, cents] = Number(value).toFixed(2).split(".");
  return (
    <div className={className}>
      <span className="num">{`${whole}.${cents}`}</span>
      <span className="cur">₼</span>
    </div>
  );
};

export function Stepper({ product, quantity, after }: { product: any; quantity: number; after?: () => void }) {
  const { changeQuantity } = useApp();
  const set = async (n: number) => {
    await changeQuantity(product, n);
    after?.();
  };
  return (
    <div className="stepper" role="group" aria-label={`${product.name}: miqdar`}>
      <button aria-label="Azalt" onClick={() => set(quantity - 1)}>−</button>
      <b>{quantity}</b>
      <button aria-label="Artır" disabled={quantity >= 100} onClick={() => set(quantity + 1)}>+</button>
    </div>
  );
}

export function Foot({ product }: { product: { id: string; name: string } }) {
  const { quantityOf, changeQuantity } = useApp();
  const quantity = quantityOf(product.id);
  return (
    <div className="foot">
      {quantity ? <Stepper product={product} quantity={quantity} /> : <button className="solid" onClick={() => changeQuantity(product, 1)}>Səbətə at</button>}
    </div>
  );
}

export const Empty = ({ title, text, children }: { title: string; text: string; children?: React.ReactNode }) => (
  <div className="empty">
    <h2>{title}</h2>
    <p className="muted">{text}</p>
    {children}
  </div>
);

export const Skeletons = ({ n = 8 }: { n?: number }) => (
  <>
    {Array.from({ length: n }, (_, i) => (
      <div key={i} className="card skeleton" aria-hidden="true">
        <i className="s-img" />
        <i className="s-line" />
        <i className="s-line" style={{ width: "60%" }} />
        <i className="s-tag" />
      </div>
    ))}
  </>
);

export { labelOf };
