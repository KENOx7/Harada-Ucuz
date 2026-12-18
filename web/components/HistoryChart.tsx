"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { colorOf, money, shortDate } from "@/lib/format";
import { Dot } from "./ui";

function niceStep(range: number) {
  const raw = range / 4;
  const pow = 10 ** Math.floor(Math.log10(raw));
  const f = raw / pow;
  return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * pow;
}

const T = 18, B = 36;
const DAY = 86400000;

// Qiymət tarixçəsi: pilləli xətt (qiymət dəyişənə qədər sabitdir), hər marketin son qiyməti sağda etiketlə,
// üstünə gələndə həmin günün bütün qiymətləri.
export function HistoryChart({ rows, labels }: { rows: any[]; labels: Record<string, string> }) {
  const [hover, setHover] = useState<{ t: number; px: number } | null>(null);
  const ref = useRef<SVGSVGElement>(null);
  const box = useRef<HTMLDivElement>(null);
  // Qrafik konteynerin real enində çəkilir (1 vahid = 1 piksel): telefonda yazılar kiçilmir, hündürlük artır.
  const [W, setW] = useState(720);
  useEffect(() => {
    if (!box.current) return;
    const watcher = new ResizeObserver(([e]) => setW(Math.max(240, Math.round(e.contentRect.width))));
    watcher.observe(box.current);
    return () => watcher.disconnect();
  }, []);
  const narrow = W < 520;
  const H = narrow ? 300 : 300;
  const L = narrow ? 38 : 50;
  const R = narrow ? 52 : 70;
  const pill = narrow ? 44 : 54;
  const nameOf = (slug: string) => labels[slug] ?? slug;

  const model = useMemo(() => {
    const byStore = new Map<string, Map<number, number>>();
    for (const r of rows) {
      const t = new Date(r.observedAt).getTime();
      const points = byStore.get(r.store) ?? new Map<number, number>();
      const v = Number(r.price);
      points.set(t, Math.min(points.get(t) ?? v, v));
      byStore.set(r.store, points);
    }
    const series = [...byStore].map(([slug, points]) => {
      const list = [...points].sort((a, b) => a[0] - b[0]);
      return { slug, points: list, last: list[list.length - 1][1] };
    });
    const all = series.flatMap((s) => s.points);
    const times = new Set(all.map((p) => p[0]));
    if (times.size < 2) return null;
    const t0 = Math.min(...times);
    // 5 dəqiqəyə yuvarlaqlanır ki, server və brauzer eyni qrafiki çəksin.
    const t1 = Math.max(Math.max(...times), Math.ceil(Date.now() / 300_000) * 300_000);
    const vals = all.map((p) => p[1]);
    const step = niceStep(Math.max(Math.max(...vals) - Math.min(...vals), 0.2));
    const lo = Math.max(0, Math.floor((Math.min(...vals) - step * 0.3) / step) * step);
    const hi = Math.ceil((Math.max(...vals) + step * 0.3) / step) * step;
    return { series, t0, t1, step, lo, hi };
  }, [rows]);

  if (!model) return <p className="muted">Tarixçə yığılır: bu məhsul üçün hələ bir neçə ölçmə yoxdur. Qiymətlər yeniləndikcə xətt çəkiləcək.</p>;

  const { series, t0, t1, step, lo, hi } = model;
  const x = (t: number) => L + ((t - t0) / (t1 - t0)) * (W - L - R);
  const y = (v: number) => T + (1 - (v - lo) / (hi - lo)) * (H - T - B);

  const grid = [];
  for (let v = lo; v <= hi + step / 100; v += step) grid.push(v);

  // Tarix oxu: günlərlə, 6-dan çox yazı olmasın.
  const days = Math.max(1, Math.round((t1 - t0) / DAY));
  const dayStep = [1, 2, 3, 7, 14, 30].find((d) => days / d <= (narrow ? 3 : 6)) ?? 30;
  const ticks: number[] = [];
  const first = new Date(t0);
  first.setHours(0, 0, 0, 0);
  for (let t = first.getTime(); t <= t1; t += dayStep * DAY) if (t >= t0 - DAY / 2) ticks.push(t);

  // Ən ucuz market üstdə və qalınla çəkilir.
  const cheapest = Math.min(...series.map((s) => s.last));
  const drawn = [...series].sort((a, b) => b.last - a.last).map((s) => {
    const path: string[] = [];
    const marks: [number, number][] = [];
    let prev: number | null = null;
    for (const [t, v] of s.points) {
      if (prev === null) path.push(`${x(t)},${y(v)}`);
      else if (v !== prev) path.push(`${x(t)},${y(prev)}`, `${x(t)},${y(v)}`);
      if (prev === null || v !== prev) marks.push([t, v]);
      prev = v;
    }
    path.push(`${x(t1)},${y(prev as number)}`);
    return { s, path: path.join(" "), marks, top: s.last === cheapest };
  });

  // Sağdakı son qiymət etiketləri; üst-üstə düşməsin deyə aralanır.
  const tags = series.map((s) => ({ s, y: y(s.last) })).sort((a, b) => a.y - b.y);
  for (let i = 1; i < tags.length; i++) tags[i].y = Math.max(tags[i].y, tags[i - 1].y + 17);
  const overflow = tags.length ? tags[tags.length - 1].y - (H - B) : 0;
  if (overflow > 0) for (const tag of tags) tag.y -= overflow;

  const valueAt = (s: (typeof series)[number], t: number) => {
    let v: number | null = null;
    for (const [pt, pv] of s.points) if (pt <= t) v = pv;
    return v;
  };
  const onMove = (clientX: number) => {
    const box = ref.current!.getBoundingClientRect();
    const px = Math.min(Math.max(((clientX - box.left) / box.width) * W, L), W - R);
    setHover({ t: t0 + ((px - L) / (W - L - R)) * (t1 - t0), px });
  };
  const list = hover ? series.map((s) => ({ s, v: valueAt(s, hover.t) })).filter((r) => r.v !== null).sort((a, b) => (a.v as number) - (b.v as number)) : [];
  const left = hover ? (hover.px / W) * 100 : 0;

  return (
    <div>
      <div className="chart-wrap" ref={box}>
        <svg ref={ref} className="chart" width={W} height={H} viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Qiymət tarixçəsi">
          {grid.map((v) => (
            <g key={v}>
              <line x1={L} x2={W - R} y1={y(v)} y2={y(v)} stroke="#e3eae5" strokeWidth={1} />
              <text x={L - 10} y={y(v) + 4} textAnchor="end">{v.toFixed(2)}</text>
            </g>
          ))}
          {ticks.map((t) => {
            const px = Math.min(Math.max(x(t), L), W - R);
            return (
              <g key={t}>
                <line x1={px} x2={px} y1={H - B} y2={H - B + 5} stroke="#c3cfc7" />
                <text x={px} y={H - 12} textAnchor="middle">{shortDate(t)}</text>
              </g>
            );
          })}
          {drawn.map(({ s, path, marks, top }) => (
            <g key={s.slug}>
              <polyline points={path} fill="none" stroke={colorOf(s.slug)} strokeWidth={top ? 3.5 : 2.2} strokeLinejoin="round" strokeLinecap="round" opacity={top ? 1 : 0.85} />
              {marks.map(([t, v]) => <circle key={t} cx={x(t)} cy={y(v)} r={top ? 4.5 : 3.5} fill={colorOf(s.slug)} stroke="#fff" strokeWidth={2} />)}
            </g>
          ))}
          {tags.map((tag) => (
            <g key={tag.s.slug}>
              <rect x={W - R + 6} y={tag.y - 8} width={pill} height={16} rx={8} fill={colorOf(tag.s.slug)} />
              <text x={W - R + 6 + pill / 2} y={tag.y + 4} textAnchor="middle" className="tag">{tag.s.last.toFixed(2)}</text>
            </g>
          ))}
          {hover ? <line x1={x(hover.t)} x2={x(hover.t)} y1={T} y2={H - B} stroke="#8fa097" strokeDasharray="3 3" /> : null}
          <rect x={L} y={T} width={W - L - R} height={H - T - B} fill="transparent" onPointerMove={(e) => onMove(e.clientX)} onPointerLeave={() => setHover(null)} />
        </svg>
        {hover ? (
          <div className="chart-tip" style={left > 60 ? { right: `${100 - left + 2}%` } : { left: `${left + 2}%` }}>
            <b>{shortDate(hover.t)}</b>
            {list.map((r) => (
              <div key={r.s.slug}><Dot slug={r.s.slug} /><span>{nameOf(r.s.slug)}</span><strong>{money(r.v)}</strong></div>
            ))}
          </div>
        ) : null}
      </div>
      <div className="legend">
        {[...series].sort((a, b) => a.last - b.last).map((s) => <span key={s.slug}><Dot slug={s.slug} />{nameOf(s.slug)}</span>)}
      </div>
    </div>
  );
}
