// Kateqoriya ikonları: emoji əvəzinə eyni üslubda xətti rəsmlər (hər cihazda eyni görünür).
const P: Record<string, string[]> = {
  "meyve-terevez": ["M12 7c-3-2.5-8-1-8 4.5C4 17 7.5 21 12 19.5 16.5 21 20 17 20 11.5 20 6 15 4.5 12 7z", "M12 7c0-2 1-3.5 3-4.5", "M12 7c-1.2-1.6-3-2-4.5-1.6"],
  "sud-yumurta": ["M8 3h8", "M9 3v3l-3 4v10a1 1 0 0 0 1 1h10a1 1 0 0 0 1-1V10l-3-4V3", "M6 13h12"],
  "et-kolbasa": ["M5 15c-2.5-4 0-10 6-10 5 0 9 3.5 9 8 0 4-3.5 6.5-8 6.5-3 0-5.5-1.5-7-4.5z", "M11 10.5a2 2 0 1 0 0 .01"],
  baliq: ["M3 12c3-4.5 7-6 11-6 3.5 0 6 2.5 7 6-1 3.5-3.5 6-7 6-4 0-8-1.5-11-6z", "M3 12l-1-3.5M3 12l-1 3.5", "M16.5 10.5v.01"],
  corek: ["M4 12c0-4 3.5-7 8-7s8 3 8 7v5a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z", "M9 9.5v4M12 9v5M15 9.5v4"],
  bakaliya: ["M6 4h12l1 4v11a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V8z", "M5 8h14", "M10 13h4"],
  "quru-meyve-qoz": ["M12 3c4.5 0 7 3.5 7 8.5S16 21 12 21s-7-4.5-7-9.5S7.5 3 12 3z", "M12 3v18", "M8 9c2 .5 2 2 4 2M16 14c-2 .5-2-1-4-1"],
  "cay-qehve": ["M4 9h13v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5z", "M17 11h1.5a2.5 2.5 0 0 1 0 5H17", "M8 2.5c-.8 1 .8 2 0 3.5M12 2.5c-.8 1 .8 2 0 3.5"],
  icki: ["M8 3h8l-1 4v1.5a4 4 0 0 1 2 3.5v8a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1v-8a4 4 0 0 1 2-3.5V7z", "M7 14h10"],
  sirniyyat: ["M7 9h10l-1.5 11a1 1 0 0 1-1 1h-5a1 1 0 0 1-1-1z", "M6 9c0-3.5 2.5-6 6-6s6 2.5 6 6", "M9.5 14h5"],
  donmus: ["M12 2v20M3.5 7l17 10M20.5 7l-17 10", "M9.5 3.5L12 6l2.5-2.5M9.5 20.5L12 18l2.5 2.5"],
  alkoqol: ["M7 3h10l-.5 6a4.5 4.5 0 0 1-9 0z", "M12 13.5V20M8.5 21h7", "M7.4 7h9.2"],
  temizlik: ["M9 3h5v3H9z", "M8 6h7l1.5 3.5V20a1 1 0 0 1-1 1h-8a1 1 0 0 1-1-1V9.5z", "M14 6l3-2", "M9 13h5"],
  gigiyena: ["M4 10a3 3 0 0 1 3-3h10a3 3 0 0 1 3 3v6a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3z", "M8 7c.5-2 2-3 4-3s3.5 1 4 3", "M9 13h.01M12 13h.01M15 13h.01"],
  ushaq: ["M9 4h6v3l2 3v9a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2v-9l2-3z", "M10 2h4v2h-4z", "M7 13h10"],
  heyvan: ["M8 7.5a1.6 1.6 0 1 0 0 .01M16 7.5a1.6 1.6 0 1 0 0 .01M4.5 12a1.5 1.5 0 1 0 0 .01M19.5 12a1.5 1.5 0 1 0 0 .01", "M12 11.5c3 0 5.5 3.5 5.5 6 0 2-2 2.5-3 2.5s-1.5-.7-2.5-.7-1.5.7-2.5.7-3-.5-3-2.5c0-2.5 2.5-6 5.5-6z"],
  diger: ["M3 4h2l2.4 11.2a1 1 0 0 0 1 .8h9.2a1 1 0 0 0 1-.8L20 8H6", "M9 20h.01M17 20h.01"],
};

export function CategoryIcon({ slug, size = 30 }: { slug: string; size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {(P[slug] ?? P.diger).map((d) => <path key={d} d={d} />)}
    </svg>
  );
}
