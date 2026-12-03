import { MessageCircle, QrCode, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { StoreText } from "@/components/layout/store-preferences";
import { siteConfig } from "@/lib/site";

/*
  Footer terang & tenang (bukan blok gelap): melanjutkan permukaan
  katalog. Hijau utama hanya untuk aksen kecil, sesuai nada "calm".
*/
export function Footer() {
  return (
    <footer className="mt-10 border-t border-border bg-surface">
      <div className="container-page grid gap-6 py-8 md:grid-cols-[1.4fr_1fr_1fr]">
        <div className="space-y-3">
          <p className="font-[family-name:var(--font-display)] text-lg font-semibold">
            {siteConfig.name}
            <span aria-hidden className="text-primary">.</span>
          </p>
          <p className="max-w-sm text-sm text-muted-foreground">
            <StoreText id="footer.tagline" />. <StoreText id="footer.support" vars={{ event: siteConfig.event.title }} />
          </p>
          <div className="flex flex-wrap gap-4 pt-1 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1.5">
              <QrCode className="size-3.5" aria-hidden /> QRIS
            </span>
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="size-3.5" aria-hidden /> <StoreText id="footer.manual" />
            </span>
            <span className="inline-flex items-center gap-1.5">
              <MessageCircle className="size-3.5" aria-hidden /> <StoreText id="footer.noAccount" />
            </span>
          </div>
        </div>

        <div>
          <p className="mb-3 text-sm font-semibold"><StoreText id="footer.pages" /></p>
          <ul className="space-y-2 text-sm text-muted-foreground">
            <li>
              <Link href="/produk" className="hover:text-ink">
                <StoreText id="catalog.title" />
              </Link>
            </li>
            <li>
              <Link href="/keranjang" className="hover:text-ink">
                <StoreText id="cart.title" />
              </Link>
            </li>
            <li>
              <Link href="/lacak" className="hover:text-ink">
                <StoreText id="nav.lacak" />
              </Link>
            </li>
            <li>
              <Link href="/#faq" className="hover:text-ink">
                <StoreText id="home.faq" />
              </Link>
            </li>
          </ul>
        </div>

        <div>
          <p className="mb-3 text-sm font-semibold"><StoreText id="footer.event" /></p>
          <ul lang="id" className="space-y-2 text-sm text-muted-foreground">
            <li>{siteConfig.event.title}</li>
            <li>{siteConfig.event.period}</li>
            <li>{siteConfig.event.location}</li>
          </ul>
        </div>
      </div>

      <div className="border-t border-border">
        <div className="container-page flex flex-col gap-2 py-5 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
          <p>© {siteConfig.name}. <StoreText id="footer.maintained" /></p>
          <p><StoreText id="footer.payment" /></p>
        </div>
      </div>
    </footer>
  );
}
