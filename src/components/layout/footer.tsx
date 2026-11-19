import { MessageCircle, QrCode, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { siteConfig } from "@/lib/site";

/*
  Footer navy: bookend dari hero di atas — satu "bab gelap" terakhir
  yang membingkai halaman. Netral hangat tetap dominan di seluruh isi.
*/
export function Footer() {
  return (
    <footer className="mt-16 bg-primary text-paper">
      <div className="container-page grid gap-10 py-12 md:grid-cols-[1.4fr_1fr_1fr]">
        <div className="space-y-3">
          <p className="font-[family-name:var(--font-display)] text-lg font-semibold">
            {siteConfig.name}
            <span aria-hidden className="text-accent">.</span>
          </p>
          <p className="max-w-sm text-sm text-paper/60">
            {siteConfig.tagline}. Seluruh hasil penjualan disalurkan untuk program{" "}
            {siteConfig.event.title}.
          </p>
          <div className="flex flex-wrap gap-4 pt-1 text-xs text-paper/50">
            <span className="inline-flex items-center gap-1.5">
              <QrCode className="size-3.5" aria-hidden /> QRIS
            </span>
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="size-3.5" aria-hidden /> Verifikasi manual
            </span>
            <span className="inline-flex items-center gap-1.5">
              <MessageCircle className="size-3.5" aria-hidden /> Tanpa akun
            </span>
          </div>
        </div>

        <div>
          <p className="mb-3 text-sm font-semibold">Halaman</p>
          <ul className="space-y-2 text-sm text-paper/60">
            <li>
              <Link href="/produk" className="hover:text-paper">
                Katalog produk
              </Link>
            </li>
            <li>
              <Link href="/keranjang" className="hover:text-paper">
                Keranjang
              </Link>
            </li>
            <li>
              <Link href="/lacak" className="hover:text-paper">
                Lacak pesanan
              </Link>
            </li>
            <li>
              <Link href="/#faq" className="hover:text-paper">
                Pertanyaan umum
              </Link>
            </li>
          </ul>
        </div>

        <div>
          <p className="mb-3 text-sm font-semibold">Kegiatan</p>
          <ul className="space-y-2 text-sm text-paper/60">
            <li>{siteConfig.event.title}</li>
            <li>{siteConfig.event.period}</li>
            <li>{siteConfig.event.location}</li>
          </ul>
        </div>
      </div>

      <div className="border-t border-paper/15">
        <div className="container-page flex flex-col gap-2 py-5 text-xs text-paper/50 sm:flex-row sm:items-center sm:justify-between">
          <p>
            © {siteConfig.name}. Dikelola oleh panitia kegiatan.
          </p>
          <p>Pembayaran QRIS diverifikasi manual oleh panitia.</p>
        </div>
      </div>
    </footer>
  );
}
