import type { Metadata, Viewport } from "next";
import { Suspense } from "react";
import "./globals.css";
import NavigasiLoadingBar from "@/components/NavigasiLoadingBar";
import DaftarkanServiceWorker from "@/components/DaftarkanServiceWorker";
import { ambilOriginSitus } from "@/lib/situs";
import { ambilPengaturanSitusSegar } from "@/lib/pengaturan";

export async function generateMetadata(): Promise<Metadata> {
  const pengaturan = await ambilPengaturanSitusSegar();
  const namaSitus = pengaturan.nama_situs || "ArkanaCBT";
  const versiIkon = pengaturan.updated_at
    ? String(Date.parse(pengaturan.updated_at) || "1")
    : "1";
  const deskripsi =
    pengaturan.teks_sambutan?.trim() ||
    pengaturan.deskripsi_situs?.trim() ||
    "Sistem latihan dan ulangan pilihan ganda online yang nyaman di handphone maupun komputer.";

  const punyaLogoKustom = Boolean(pengaturan.logo_url?.trim());
  const ikonFavicon = punyaLogoKustom
    ? `/pwa-icon/192?v=${versiIkon}`
    : "/arkana-favicon.png";

  return {
    metadataBase: new URL(ambilOriginSitus()),
    title: {
      default: namaSitus,
      template: `%s | ${namaSitus}`,
    },
    description: deskripsi,
    icons: {
      icon: punyaLogoKustom
        ? [{ url: ikonFavicon, sizes: "192x192" }]
        : [
            { url: "/arkana-favicon.png", type: "image/png", sizes: "64x64" },
            { url: "/arkana-icon.svg?v=2", type: "image/svg+xml" },
          ],
      shortcut: ikonFavicon,
      apple: `/apple-icon?v=${versiIkon}`,
    },
    appleWebApp: {
      capable: true,
      statusBarStyle: "default",
      title: namaSitus,
    },
  };
}

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#1e3a8a",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `
              (function() {
                try {
                  var tema = localStorage.getItem('arkana_tema');
                  var d = document.documentElement;
                  if (tema === 'gelap' || ((!tema || tema === 'sistem') && window.matchMedia('(prefers-color-scheme: dark)').matches)) {
                    d.classList.add('dark');
                    d.style.colorScheme = 'dark';
                  } else {
                    d.classList.remove('dark');
                    d.style.colorScheme = 'light';
                  }
                } catch (e) {}
                try {
                  window.addEventListener('beforeinstallprompt', function(ev) {
                    ev.preventDefault();
                    window.__arkanaDeferredPrompt = ev;
                  });
                  window.addEventListener('appinstalled', function() {
                    window.__arkanaDeferredPrompt = null;
                  });
                } catch (e) {}
              })();
            `,
          }}
        />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          href="https://fonts.googleapis.com/css2?family=Allura&family=Amiri:ital,wght@0,400;0,700;1,400&family=Archivo+Black&family=Bebas+Neue&family=Cinzel:wght@400;600;700&family=Cormorant+Garamond:ital,wght@0,400;0,600;0,700;1,400&family=Dancing+Script:wght@400;600;700&family=Great+Vibes&family=Inter:wght@400;500;600;700&family=Lobster&family=Merriweather:ital,wght@0,400;0,700;1,400&family=Montserrat:wght@400;600;700;800&family=Noto+Naskh+Arabic:wght@400;500;600;700&family=Oswald:wght@400;600;700&family=Pacifico&family=Playfair+Display:ital,wght@0,400;0,600;0,700;1,400&family=Poppins:wght@400;500;600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="antialiased bg-[#f4f7fb] text-[#0f172a] dark:bg-[#090d16] dark:text-[#f1f5f9] transition-colors duration-200">
        <DaftarkanServiceWorker />
        <Suspense fallback={null}>
          <NavigasiLoadingBar />
        </Suspense>
        {children}
      </body>
    </html>
  );
}
