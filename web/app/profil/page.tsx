"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useApp } from "@/components/Provider";

export default function Page() {
  const router = useRouter();
  const { token, ready, basket, role, setToken, toast } = useApp();
  useEffect(() => {
    if (ready && !token) router.replace("/giris");
  }, [ready, token, router]);
  if (!token) return <main className="wrap" />;
  const count = basket?.items.length ?? 0;
  return (
    <main className="wrap">
      <div className="account">
        <h2 className="title">Hesabım</h2>
        <Link className="btn" href="/sebet">{`Səbətim${count ? ` (${count} məhsul)` : ""}`}</Link>
        {role === "ADMIN" ? <a className="btn" href="/admin.html">Admin: uyğunlaşdırma yoxlaması</a> : null}
        <button onClick={() => { setToken(null); toast("Hesabdan çıxdın"); router.push("/"); }}>Çıxış</button>
      </div>
    </main>
  );
}
