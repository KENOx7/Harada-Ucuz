"use client";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { api } from "@/lib/api";
import { money, productPath } from "@/lib/format";
import { useApp } from "./Provider";
import { Photo } from "./ui";

const svgProps = { fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true } as const;

const BasketIcon = ({ size = 20 }: { size?: number }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} {...svgProps}><path d="M3 4h2l2.5 11h10L20 7H6" /><circle cx="9" cy="19" r="1.3" /><circle cx="17" cy="19" r="1.3" /></svg>
);

function Count() {
  const { basket } = useApp();
  const total = basket?.items.length ?? 0;
  return <span className="count" hidden={total === 0}>{total}</span>;
}

const POPULAR = ["süd", "çay", "yağ", "yoqurt", "pendir", "makaron", "düyü", "çips"];

// Axtarış sətrinə basanda populyar sözlər, yazanda isə uyğun məhsullar açılır.
function SearchBox() {
  const router = useRouter();
  const params = useSearchParams();
  const pathname = usePathname();
  const [text, setText] = useState(params.get("q") ?? "");
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<any[]>([]);
  useEffect(() => setText(pathname === "/" ? (params.get("q") ?? "") : ""), [params, pathname]);
  useEffect(() => setOpen(false), [pathname, params]);

  const word = text.trim();
  useEffect(() => {
    if (word.length < 2) return setItems([]);
    const mine = new AbortController();
    const timer = setTimeout(() => {
      api(`/products?${new URLSearchParams({ q: word, limit: "5", priced: "true", sortBy: "popular", order: "desc" })}`)
        .then((res) => !mine.signal.aborted && setItems(res.data))
        .catch(() => {});
    }, 250);
    return () => { clearTimeout(timer); mine.abort(); };
  }, [word]);

  const search = (value: string) => {
    const query = new URLSearchParams();
    if (value.trim()) query.set("q", value.trim());
    setOpen(false);
    router.push(query.size ? `/?${query}` : "/");
  };
  return (
    <div className="search-box" onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && setOpen(false)}>
      <form className="search" role="search" onSubmit={(e) => { e.preventDefault(); search(text); (document.activeElement as HTMLElement)?.blur(); }}>
        <svg viewBox="0 0 24 24" width={20} height={20} {...svgProps}><circle cx="11" cy="11" r="7" /><path d="M20 20l-4-4" /></svg>
        <input type="search" value={text} onChange={(e) => { setText(e.target.value); setOpen(true); }} onFocus={() => setOpen(true)} onKeyDown={(e) => e.key === "Escape" && setOpen(false)} placeholder="Məhsul və ya marka axtar" aria-label="Məhsul axtar" autoComplete="off" enterKeyHint="search" />
      </form>
      {open ? (
        <div className="suggest" role="listbox">
          {word.length < 2 ? (
            <>
              <p className="suggest-title">Populyar axtarışlar</p>
              <div className="suggest-words">
                {POPULAR.map((w) => <button key={w} type="button" onClick={() => search(w)}>{w}</button>)}
              </div>
            </>
          ) : (
            <>
              {items.map((p) => (
                <Link key={p.id} href={productPath(p)} className="suggest-item" onClick={() => setOpen(false)}>
                  <Photo url={p.imageUrl} slug={p.prices[0]?.store?.slug} className="suggest-img" />
                  <span className="suggest-text">
                    <span>{p.name}</span>
                    {p.prices.length > 1 ? <small>{`${p.prices.length} marketdə`}</small> : p.prices[0] ? <small>{p.prices[0].store.name}</small> : null}
                  </span>
                  {p.prices[0] ? <b>{money(p.prices[0].price)}</b> : null}
                </Link>
              ))}
              <button type="button" className="suggest-all" onClick={() => search(word)}>{`“${word}” üzrə hamısına bax`}</button>
            </>
          )}
        </div>
      ) : null}
    </div>
  );
}

export function Header() {
  const { token } = useApp();
  const pathname = usePathname();
  const on = (p: string) => (p === "/" ? pathname === "/" : pathname.startsWith(p));
  const link = (href: string, label: React.ReactNode) => (
    <Link href={href} aria-current={on(href) ? "page" : undefined}>{label}</Link>
  );
  return (
    <>
      <header className="bar">
        <div className="wrap bar-in">
          <Link className="logo" href="/" aria-label="Sərfəli Səbət, ana səhifə">
            <svg viewBox="0 0 24 24" width={28} height={28} {...svgProps}><path d="M3.5 12.2V4.5a1 1 0 0 1 1-1h7.7l8.6 8.6a1.4 1.4 0 0 1 0 2l-6.7 6.7a1.4 1.4 0 0 1-2 0z" fill="currentColor" stroke="none" /><circle cx="8.2" cy="8.2" r="1.7" fill="#0c3a44" stroke="none" /></svg>
            <span>Sərfəli Səbət</span>
          </Link>
          <Suspense fallback={<div className="search-box"><form className="search" /></div>}>
            <SearchBoxHead />
          </Suspense>
          <nav className="nav" aria-label="Əsas">
            {link("/", "Kataloq")}
            {link("/endirimler", "Endirimlər")}
            {link("/sebet", <><BasketIcon />Səbət <Count /></>)}
            {link("/profil", token ? "Hesab" : "Daxil ol")}
          </nav>
          <Link className="quick" href="/sebet" aria-label="Səbətə keç"><BasketIcon />Səbət <Count /></Link>
        </div>
      </header>
    </>
  );
}

// Axtarış sətri başlıqda, sürətli düymələr onun altında.
function SearchBoxHead() {
  return <SearchBox />;
}

export function TabBar() {
  const { token } = useApp();
  const pathname = usePathname();
  const item = (href: string, label: string, icon: React.ReactNode) => (
    <Link href={href} aria-current={(href === "/" ? pathname === "/" : pathname.startsWith(href)) ? "page" : undefined}>
      {icon}
      <span>{label}</span>
    </Link>
  );
  return (
    <nav className="tabbar" aria-label="Naviqasiya">
      {item("/", "Ana səhifə", <svg viewBox="0 0 24 24" width={24} height={24} {...svgProps}><path d="M3 11l9-8 9 8" /><path d="M5 10v10h14V10" /></svg>)}
      {item("/endirimler", "Endirimlər", <svg viewBox="0 0 24 24" width={24} height={24} {...svgProps}><path d="M20 12l-8 8-9-9V3h8z" /><circle cx="7.5" cy="7.5" r="1.2" /></svg>)}
      {item("/sebet", "Səbət", <span className="ico"><BasketIcon size={24} /><Count /></span>)}
      {item("/profil", token ? "Hesab" : "Daxil ol", <svg viewBox="0 0 24 24" width={24} height={24} {...svgProps}><circle cx="12" cy="8" r="4" /><path d="M4 21c1-4 4-6 8-6s7 2 8 6" /></svg>)}
    </nav>
  );
}
