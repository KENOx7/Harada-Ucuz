// API (backend) ayrıca Vercel layihəsidir; brauzer isə yalnız bu saytın ünvanını görür, sorğular proxy olunur (CORS lazım olmur).
const API = process.env.API_ORIGIN ?? "https://harada-ucuz-api.vercel.app";

/** @type {import('next').NextConfig} */
export default {
  reactStrictMode: true,
  images: { unoptimized: true },
  async rewrites() {
    const to = (source) => ({ source, destination: `${API}${source}` });
    return [
      to("/products"), to("/products/:path*"), to("/categories"), to("/deals"), to("/stores"),
      to("/auth/:path*"), to("/me/:path*"), to("/health"), to("/docs"), to("/docs/:path*"),
      to("/admin/:path*"), to("/admin.html"), to("/admin.js"), to("/common.js"), to("/style.css"),
    ];
  },
  async redirects() {
    return [{ source: "/admin", destination: "/admin.html", permanent: false }];
  },
};
