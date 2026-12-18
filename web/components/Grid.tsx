"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "@/lib/api";
import { Empty, Skeletons } from "./ui";

const PAGE_SIZE = 24;

// Səhifə-səhifə yüklənən siyahı: aşağı çatanda avtomatik, düymə ilə də.
export function PagedGrid({ path, params, render, summary, empty }: { path: string; params: Record<string, string>; render: (item: any) => React.ReactNode; summary: (total: number) => string; empty: React.ReactNode }) {
  const [items, setItems] = useState<any[]>([]);
  const [total, setTotal] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const page = useRef(0);
  const run = useRef(0); // süzgəc dəyişəndə köhnə cavab yeni siyahını pozmasın
  const key = JSON.stringify(params);

  const load = useCallback(async () => {
    const mine = run.current;
    setBusy(true);
    setError("");
    try {
      const query = new URLSearchParams({ ...params, page: String(page.current + 1), limit: String(PAGE_SIZE) });
      const res = await api(`${path}?${query}`);
      if (mine !== run.current) return;
      page.current += 1;
      setItems((old) => [...old, ...res.data]);
      setTotal(res.total);
    } catch (err: any) {
      if (mine === run.current) setError(err.message);
    } finally {
      if (mine === run.current) setBusy(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, path]);

  useEffect(() => {
    run.current++;
    page.current = 0;
    setItems([]);
    setTotal(null);
    load();
  }, [load]);

  const more = useRef<HTMLDivElement>(null);
  const hasMore = total !== null && items.length < total;
  useEffect(() => {
    if (!more.current || !hasMore || error) return;
    const watcher = new IntersectionObserver(([e]) => e.isIntersecting && !busy && load(), { rootMargin: "700px 0px" });
    watcher.observe(more.current);
    return () => watcher.disconnect();
  }, [hasMore, busy, error, load]);

  if (total === 0) return <>{empty}</>;
  return (
    <>
      <span className="sub">{total ? summary(total) : ""}</span>
      <div className="grid">{total === null && !error ? <Skeletons /> : items.map(render)}</div>
      {error ? (
        <div className="more-wrap">
          <p className="error">{`Yüklənmədi: ${error}`}</p>
          <button onClick={load}>Yenidən yoxla</button>
        </div>
      ) : (
        <div className="more-wrap" ref={more} hidden={!hasMore}>
          <button className="solid" disabled={busy} onClick={load}>{busy ? "Yüklənir…" : "Daha çox göstər"}</button>
        </div>
      )}
    </>
  );
}
export { Empty };
