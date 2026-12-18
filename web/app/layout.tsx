import type { Metadata, Viewport } from "next";
import { Big_Shoulders, Onest } from "next/font/google";
import "./globals.css";
import "./yeni-il.css";
import { AppProvider } from "@/components/Provider";
import { Header, TabBar } from "@/components/Nav";
import { StoreStrip } from "@/components/StoreStrip";

// Şriftlər build zamanı yüklənib saytla birlikdə verilir (Google-a ayrıca sorğu yoxdur, mətn sıçramır).
// Big Shoulders: market lövhəsi və qiymət etiketi üçün; Onest: əsas mətn. İkisində də ə və ₼ var.
const display = Big_Shoulders({ subsets: ["latin", "latin-ext"], variable: "--f-display", display: "swap" });
const body = Onest({ subsets: ["latin", "latin-ext"], variable: "--f-body", display: "swap" });

export const metadata: Metadata = {
  title: { default: "Sərfəli Səbət: bu gün harada ucuzdur?", template: "%s | Sərfəli Səbət" },
  description: "Araz, Bazarstore, Bravo, Neptun və OBA-da qiymət, endirim və səbət müqayisəsi.",
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: "#0c3a44" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="az" className={`${display.variable} ${body.variable}`}>
      <body>
        <AppProvider>
          <Header />
          {children}
          <footer className="site-foot">
            <div className="wrap foot-in">
              <div className="foot-brand">
                <b>Sərfəli Səbət</b>
                <p>Qiymətlər marketlərin onlayn səhifələrindən götürülür, rəf qiyməti fərqlənə bilər. Stok təsdiqlənməyib. Yol və çatdırılma xərci daxil deyil.</p>
              </div>
              <StoreStrip />
              <p className="foot-links">
                <a href="/docs/">API sənədləri</a>
                <a href="/admin.html">Admin</a>
              </p>
            </div>
          </footer>
          <TabBar />
        </AppProvider>
      </body>
    </html>
  );
}
