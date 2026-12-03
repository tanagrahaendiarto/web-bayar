"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { CartLink } from "@/components/cart/cart-link";
import { Logo } from "@/components/layout/logo";
import { LangToggle, ThemeToggle, useStorePrefs } from "@/components/layout/store-preferences";
import { translate } from "@/lib/store-copy";

const links = [
  { href: "/produk", key: "nav.produk" },
  { href: "/#cara-pesan", key: "nav.cara" },
  { href: "/lacak", key: "nav.lacak" },
] as const;

export function Navbar() {
  const { lang } = useStorePrefs();
  const pathname = usePathname();
  const isCheckout = pathname === "/checkout" || pathname.startsWith("/pembayaran/");
  const t = (key: string) => translate(lang, key);

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-surface">
      <div className="container-page flex h-16 items-center justify-between gap-2">
        <Logo />

        {!isCheckout && (
          <nav aria-label={t("nav.main")} className="hidden items-center gap-1 md:flex">
            {links.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="rounded-md px-3 py-2 text-sm font-medium text-ink/80 transition-colors hover:bg-muted hover:text-ink"
              >
                {t(link.key)}
              </Link>
            ))}
          </nav>
        )}

        <div className="flex shrink-0 items-center gap-1">
          <LangToggle />
          <ThemeToggle />
          <CartLink />
        </div>
      </div>

      {!isCheckout && (
        <nav
          aria-label={t("nav.main")}
          className="container-page flex flex-wrap items-center gap-x-4 border-t border-border text-xs font-medium text-ink/80 md:hidden"
        >
          {links.map((link) => (
            <Link key={link.href} href={link.href} className="flex min-h-11 items-center hover:text-ink">
              {t(link.key)}
            </Link>
          ))}
        </nav>
      )}
    </header>
  );
}
