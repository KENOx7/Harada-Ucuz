"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/api";
import { money, productPath } from "@/lib/format";
import { useApp } from "@/components/Provider";
import { Empty, Logo, Photo, Price, Stepper } from "@/components/ui";

// Hər məhsul ən ucuz olduğu marketə yazılır; bərabərlikdə artıq çox məhsulu olan market seçilir (az dayanacaq).
function plan(items: any[]) {
  const weight = new Map<string, number>();
  for (const item of items) for (const s of item.stores) weight.set(s.store, (weight.get(s.store) ?? 0) + 1);
  const groups = new Map<string | null, any[]>();
  for (const item of items) {
    const slug = item.stores.length ? [...item.stores].sort((a: any, b: any) => weight.get(b.store)! - weight.get(a.store)! || a.store.localeCompare(b.store))[0].store : null;
    groups.set(slug, [...(groups.get(slug) ?? []), item]);
  }
  return groups;
}

export default function Page() {
  const { token, ready, basket, loadBasket, authed } = useApp();
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState("");
  const count = basket?.items.map((i: any) => `${i.productId}:${i.quantity}`).join(",") ?? "";

  const load = useCallback(async () => {
    try {
      const current = (await loadBasket()) ?? null;
      if (!current || !current.items.length) return setData({ empty: true });
      const [compare, stores, ...products] = await Promise.all([
        authed(`/me/baskets/${current.id}/compare`),
        api("/stores").catch(() => []),
        ...current.items.map((i: any) => api(`/products/${i.productId}`).catch(() => null)),
      ]);
      setData({
        compare,
        names: new Map((stores.data ?? stores).map((s: any) => [s.slug, s.name])),
        info: new Map(current.items.map((item: any, i: number) => [item.productId, products[i]])),
        quantities: new Map(current.items.map((i: any) => [i.productId, i.quantity])),
        size: current.items.length,
      });
    } catch (err: any) {
      setError(err.message);
    }
  }, [loadBasket, authed]);

  useEffect(() => {
    if (ready && token) load();
  }, [ready, token, load]);

  if (!ready) return <main className="wrap" />;
  if (!token) return <main className="wrap"><Empty title="Səbətin hələ yoxdur" text="Səbət qurmaq və marketləri müqayisə etmək üçün daxil ol."><Link className="btn solid" href="/giris">Daxil ol</Link></Empty></main>;
  if (error) return <main className="wrap"><Empty title="Səhifə yüklənmədi" text={error}><button onClick={() => { setError(""); load(); }}>Yenidən yoxla</button></Empty></main>;
  if (!data) return <main className="wrap"><div className="empty"><p className="muted">Yüklənir…</p></div></main>;
  if (data.empty) return <main className="wrap"><Empty title="Səbətin boşdur" text="Məhsul axtar və “Səbətə at” düyməsini bas, hamısının harada ən ucuz olduğunu göstərərik."><Link className="btn solid" href="/">Məhsula bax</Link></Empty></main>;

  const { compare, names, info, quantities, size } = data;
  const nameOf = (slug: string) => names.get(slug) ?? slug;
  const complete = compare.fullStore.filter((s: any) => s.complete).sort((a: any, b: any) => Number(a.total) - Number(b.total));
  const bestFull = complete[0];
  const saving = bestFull && compare.split.total ? Number(bestFull.total) - Number(compare.split.total) : 0;
  const groups = plan(compare.split.items);
  const totalText = compare.split.total ?? bestFull?.total;

  const line = (item: any) => {
    const product = { id: item.productId, name: item.name };
    return (
      <div className="line" key={item.productId}>
        <Photo url={info.get(item.productId)?.imageUrl} />
        <div className="what">
          <Link href={productPath(product)}>{item.name}</Link>
          <span>{item.unitPrice ? `${money(item.unitPrice)} × ${item.quantity}` : "Qiyməti tapılmadı"}</span>
        </div>
        <div className="ctrl">
          {item.lineTotal ? <span className="sum">{money(item.lineTotal)}</span> : null}
          <Stepper product={product} quantity={quantities.get(item.productId)} after={load} />
        </div>
      </div>
    );
  };

  return (
    <main className="wrap" data-count={count}>
      <div className="head"><div><h2 className="title">Səbətim</h2><span className="sub">{`${size} məhsul`}</span></div></div>
      <div className="basket">
        <div className="summary">
          <section className="panel plan">
            <h2>Hər məhsulu ən ucuz marketdən al</h2>
            {compare.split.total ? (
              <div>
                <div className="tag big"><Price value={compare.split.total} /><div className="store"><span>{`${groups.size} marketdən`}</span></div></div>
                {saving > 0.004 ? <span className="gain">{`Qənaət: ${money(saving)} (bir marketdən almağa görə)`}</span> : null}
              </div>
            ) : <p className="muted">Bəzi məhsulların bu gün heç bir marketdə qiyməti yoxdur, ona görə ümumi məbləğ hesablanmır.</p>}
          </section>
          <section className="panel">
            <h2>Hamısını bir marketdən al</h2>
            <div className="totals">
              {[...complete, ...compare.fullStore.filter((s: any) => !s.complete && s.missingItems.length < size)].map((s: any) => (
                <div key={s.store} className={`srow${s === bestFull && complete.length > 1 ? " best" : ""}`}>
                  <div className="who"><Logo slug={s.store} /><div><span>{nameOf(s.store)}</span>{s.complete ? null : <small>{`${s.missingItems.length} məhsul yoxdur`}</small>}</div></div>
                  {s.complete ? <span className="p">{money(s.total)}</span> : <span className="muted">—</span>}
                </div>
              ))}
            </div>
            <p className="hint">Yol və çatdırılma xərci daxil deyil. Stok təsdiqlənməyib.</p>
          </section>
        </div>
        {[...groups].sort((a, b) => Number(a[0] === null) - Number(b[0] === null)).map(([slug, items]) => (
          <section className="group" key={slug ?? "none"}>
            <header>
              <span className="who">{slug ? <Logo slug={slug} /> : null}{slug ? `${nameOf(slug)}-dən al` : "Heç bir marketdə tapılmadı"}</span>
              {slug ? <span>{money(items.reduce((sum: number, i: any) => sum + Number(i.lineTotal ?? 0), 0))}</span> : null}
            </header>
            {items.map(line)}
          </section>
        ))}
      </div>
      {totalText ? <div className="sticky-total"><span>{compare.split.total ? "Ən ucuz alış" : "Bir marketdən"}</span><b>{money(totalText)}</b></div> : null}
    </main>
  );
}
