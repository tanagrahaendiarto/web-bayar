import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans, Sora } from "next/font/google";
import "./globals.css";

/*
  Dua typeface, peran jelas:
  - Sora (display): headline & angka besar. Geometris, sedikit quirky,
    tidak se-generic Inter/Geist.
  - Plus Jakarta Sans (teks): dibuat di Jakarta, x-height besar → nyaman
    dibaca di layar HP, dan konteksnya pas untuk audiens Indonesia.
*/
const plusJakarta = Plus_Jakarta_Sans({
  variable: "--font-plus-jakarta",
  subsets: ["latin"],
  display: "swap",
});

const sora = Sora({
  variable: "--font-sora",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "Web Bayar — Toko Fundraising Kampus",
    template: "%s — Web Bayar",
  },
  description:
    "Katalog produk resmi kegiatan fundraising kampus. Pesan online, bayar via QRIS, status pesanan bisa dicek kapan saja.",
};

export const viewport: Viewport = {
  themeColor: "#1a4c86",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="id"
      data-scroll-behavior="smooth"
      className={`${plusJakarta.variable} ${sora.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col">{children}</body>
    </html>
  );
}
