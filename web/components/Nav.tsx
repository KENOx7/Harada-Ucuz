"use client";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { useApp } from "./Provider";

const svgProps = { fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true } as const;

function Count() {
  const { basket } = useApp();
  const total = basket?.items.length ?? 0;
  return <span className="count" hidden={total === 0}>{total}</span>;
}

function SearchBox() {
  const router = useRouter();
  const params = useSearchParams();
  const pathname = usePathname();
  const [text, setText] = useState(params.get("q") ?? "");
  useEffect(() => setText(pathname === "/" ? (params.get("q") ?? "") : ""), [params, pathname]);
  const search = (value: string) => {
    const query = new URLSearchParams();
    if (value.trim()) query.set("q", value.trim());
    router.push(query.size ? `/?${query}` : "/");
  };
  return (
    <>
      <form className="search" role="search" onSubmit={(e) => { e.preventDefault(); search(text); }}>
        <svg viewBox="0 0 24 24" width={20} height={20} {...svgProps}><circle cx="11" cy="11" r="7" /><path d="M20 20l-4-4" /></svg>
        <input type="search" value={text} onChange={(e) => setText(e.target.value)} placeholder="Məhsul və ya marka axtar" aria-label="Məhsul axtar" autoComplete="off" enterKeyHint="search" />
      </form>
    </>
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
            <svg viewBox="0 0 24 24" width={26} height={26} {...svgProps}><path d="M3 9h18l-2 11H5z" /><path d="M8 9l3-5" /><path d="M16 9l-3-5" /></svg>
            <span>Sərfəli Səbət</span>
          </Link>
          <Suspense fallback={<form className="search" />}>
            <SearchBoxHead />
          </Suspense>
          <nav className="nav" aria-label="Əsas">
            {link("/", "Kataloq")}
            {link("/endirimler", "Endirimlər")}
            {link("/sebet", <>Səbət <Count /></>)}
            {link("/profil", token ? "Hesab" : "Daxil ol")}
          </nav>
          <Link className="quick" href="/sebet" aria-label="Səbətə keç">Səbət <Count /></Link>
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
      {item("/sebet", "Səbət", <span className="ico"><svg viewBox="0 0 24 24" width={24} height={24} {...svgProps}><path d="M3 4h2l2.5 11h10L20 7H6" /><circle cx="9" cy="19" r="1.3" /><circle cx="17" cy="19" r="1.3" /></svg><Count /></span>)}
      {item("/profil", token ? "Hesab" : "Daxil ol", <svg viewBox="0 0 24 24" width={24} height={24} {...svgProps}><circle cx="12" cy="8" r="4" /><path d="M4 21c1-4 4-6 8-6s7 2 8 6" /></svg>)}
    </nav>
  );
}
