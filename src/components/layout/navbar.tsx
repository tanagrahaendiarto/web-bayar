import Link from "next/link";
import { CartLink } from "@/components/cart/cart-link";
import { Logo } from "@/components/layout/logo";

const links = [
  { href: "/produk", label: "Produk" },
  { href: "/#cara-pesan", label: "Cara pesan" },
  { href: "/lacak", label: "Lacak pesanan" },
];

export function Navbar() {
  return (
    <header className="sticky top-0 z-40 border-b border-border bg-paper/95 backdrop-blur supports-[backdrop-filter]:bg-paper/80">
      <div className="container-page flex h-16 items-center justify-between gap-4">
        <Logo />

        <nav aria-label="Navigasi utama" className="hidden items-center gap-1 md:flex">
          {links.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="rounded-md px-3 py-2 text-sm font-medium text-ink/80 transition-colors hover:bg-muted hover:text-ink"
            >
              {link.label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-1">
          <Link
            href="/produk"
            className="hidden rounded-md bg-accent px-4 py-2.5 text-sm font-medium text-ink transition-colors hover:bg-accent-strong sm:block"
          >
            Belanja sekarang
          </Link>
          <CartLink />
        </div>
      </div>

      {/* Navigasi HP: satu baris, bisa digeser. Tanpa JS, tetap mudah dijangkau. */}
      <nav
        aria-label="Navigasi utama (HP)"
        className="container-page flex h-11 items-center gap-5 overflow-x-auto border-t border-border text-sm font-medium text-ink/80 md:hidden"
      >
        {links.map((link) => (
          <Link key={link.href} href={link.href} className="shrink-0 py-2 hover:text-ink">
            {link.label}
          </Link>
        ))}
        <Link href="/#faq" className="shrink-0 py-2 hover:text-ink">
          FAQ
        </Link>
      </nav>
    </header>
  );
}
