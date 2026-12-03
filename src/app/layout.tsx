import type { Metadata, Viewport } from "next";
import { Merriweather_Sans, Poppins, Spline_Sans_Mono } from "next/font/google";
import { StorePreferencesProvider } from "@/components/layout/store-preferences";
import { PREFERENCES_SCRIPT } from "@/lib/preferences";
import "./globals.css";

/*
  Tiga typeface, peran jelas (dari Stitch "Calm Checkout"):
  - Merriweather Sans (display): judul & angka besar. Hangat, teguh.
  - Poppins (teks): geometris bersih, nyaman dibaca di layar HP.
  - Spline Sans Mono (mono): kode pesanan & nominal, angka rata kolom.
*/
const poppins = Poppins({
  variable: "--font-poppins",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  display: "swap",
});

const merriweather = Merriweather_Sans({
  variable: "--font-merriweather-sans",
  subsets: ["latin"],
  weight: ["600", "700"],
  display: "swap",
});

const splineMono = Spline_Sans_Mono({
  variable: "--font-spline-sans-mono",
  subsets: ["latin"],
  weight: ["400", "500"],
  display: "swap",
});

export const metadata: Metadata = {
  robots: { index: false, follow: false },
  title: {
    default: "KARSA — Setiap pembelian punya tujuan",
    template: "%s — KARSA",
  },
  description:
    "Katalog merchandise kampus. Pesan online, bayar via QRIS, status pesanan bisa dicek kapan saja. Setiap pembelian punya tujuan.",
};

export const viewport: Viewport = {
  themeColor: "#176B52",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="id"
      suppressHydrationWarning
      data-scroll-behavior="smooth"
      className={`${poppins.variable} ${merriweather.variable} ${splineMono.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col">
        {/* Terapkan tema & bahasa tersimpan sebelum hidrasi (cegah flash). */}
        <script dangerouslySetInnerHTML={{ __html: PREFERENCES_SCRIPT }} />
        <StorePreferencesProvider>{children}</StorePreferencesProvider>
      </body>
    </html>
  );
}
