// Yeni il bəzəyi: papaq, işıq zənciri, qar. Üslubu app/yeni-il.css faylındadır.
// Bayramdan sonra silmək üçün: bu iki faylı və onların çağırışlarını (layout, Hero, ProductView) sil.

/** Sözün son hərfinin sağ üst küncünə 45° əyilmiş papaq. Ölçüsü em ilədir, yazı ilə birlikdə böyüyüb kiçilir. */
export function HatWord({ children }: { children: string }) {
  return (
    <span className="hat-word">
      {children}
      <svg className="hat" viewBox="0 0 120 104" aria-hidden="true">
        <defs>
          <linearGradient id="hat-red" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#ff4b4f" />
            <stop offset=".55" stopColor="#dc1f30" />
            <stop offset="1" stopColor="#a50f24" />
          </linearGradient>
        </defs>
        <path d="M17 80C20 46 36 12 64 9c22-2 38 14 42 37-9-8-17-10-24-7 10 12 17 26 20 41z" fill="url(#hat-red)" />
        <path d="M82 39c-8-7-17-10-26-9 10 3 17 8 22 16 5 9 9 20 11 34h13c-3-15-10-29-20-41z" fill="#8f0c1e" opacity=".45" />
        <path d="M30 70c3-22 12-40 28-50" fill="none" stroke="#fff" strokeOpacity=".28" strokeWidth="5" strokeLinecap="round" />
        <g fill="#a9c0ca">
          <rect x="6" y="75" width="108" height="25" rx="12.5" />
          <circle cx="107" cy="51" r="12" />
        </g>
        <g fill="#fff">
          <rect x="6" y="72" width="108" height="24" rx="12" />
          <circle cx="20" cy="76" r="9" /><circle cx="38" cy="73" r="9" /><circle cx="58" cy="74" r="10" /><circle cx="79" cy="73" r="9" /><circle cx="99" cy="76" r="9" />
          <circle cx="106" cy="48" r="12" />
        </g>
      </svg>
    </span>
  );
}

/** Tünd zolağın yuxarısında işıq zənciri və arxada yağan qar. Yalnız CSS, klikləri tutmur. */
export function Festive() {
  return (
    <span className="festive" aria-hidden="true">
      <span className="snow snow-far" /><span className="snow snow-near" />
      <span className="lights"><i /><i /></span>
    </span>
  );
}
