# Sərfəli Səbət: Next.js frontend

Backend (Express API) ayrıca qalır, bu qovluq yalnız saytdır (Next.js 16, React 19, App Router).

- `npm run dev` (port 3100), `npm run build`, `npm start`
- `API_ORIGIN` mühit dəyişəni backend ünvanını göstərir (default: https://harada-ucuz-api.vercel.app). Yerli test: `API_ORIGIN=http://localhost:3000 npm run dev`
- `next.config.mjs` API yollarını (`/products`, `/auth`, `/me` ...) backend-ə yönləndirir, ona görə brauzerdə CORS lazım olmur.
- Məhsul səhifəsi serverdə hazırlanır (başlıq və paylaşım üçün), kataloq, səbət və giriş brauzerdə işləyir.
- Vercel-də ayrıca layihə kimi qurulur: Root Directory = `web`, env: `API_ORIGIN`.
