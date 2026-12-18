import type { Metadata, Viewport } from "next";
import "./globals.css";
import { AppProvider } from "@/components/Provider";
import { Header, TabBar } from "@/components/Nav";

export const metadata: Metadata = {
  title: { default: "Sərfəli Səbət", template: "%s | Sərfəli Səbət" },
  description: "Azərbaycan marketlərində qiymət, endirim və səbət müqayisəsi.",
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: "#0b3d2a" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="az">
      <head>
        <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Noto+Sans:wdth,wght@62.5..100,400..800&display=swap" />
      </head>
      <body>
        <AppProvider>
          <Header />
          {children}
          <footer className="wrap">
            <p>Qiymətlər marketlərin onlayn səhifələrindəndir, rəf qiyməti fərqlənə bilər. Stok təsdiqlənməyib. Yol və çatdırılma xərci daxil deyil.</p>
            <p>
              <a href="/docs/">API sənədləri</a> <a href="/admin.html">Admin</a>
            </p>
          </footer>
          <TabBar />
        </AppProvider>
      </body>
    </html>
  );
}
