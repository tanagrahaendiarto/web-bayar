import type { Metadata, Viewport } from "next";
import { Fraunces, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";

/*
  Dua typeface, peran jelas:
  - Fraunces (display): headline & angka besar. Serif editorial dengan
    optical sizing, memberi kesan penerbit yang premium dan muda.
  - Plus Jakarta Sans (teks): dibuat di Jakarta, x-height besar → nyaman
    dibaca di layar HP, dan konteksnya pas untuk audiens Indonesia.
*/
const plusJakarta = Plus_Jakarta_Sans({
  variable: "--font-plus-jakarta",
  subsets: ["latin"],
  display: "swap",
});

const fraunces = Fraunces({
  variable: "--font-fraunces",
  subsets: ["latin"],
  display: "swap",
  weight: ["500", "600"],
});

export const metadata: Metadata = {
  title: {
    default: "KARSA — Setiap pembelian punya tujuan",
    template: "%s — KARSA",
  },
  description:
    "Katalog merchandise kampus. Pesan online, bayar via QRIS, status pesanan bisa dicek kapan saja. Setiap pembelian punya tujuan.",
};

export const viewport: Viewport = {
  themeColor: "#111c2b",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="id"
      data-scroll-behavior="smooth"
      className={`${plusJakarta.variable} ${fraunces.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col">{children}</body>
    </html>
  );
}
