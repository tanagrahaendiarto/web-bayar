import { ArrowRight, QrCode, ShieldCheck, UserX } from "lucide-react";
import Link from "next/link";
import { buttonStyles } from "@/components/ui/button";
import { siteConfig } from "@/lib/site";
import { formatRupiah } from "@/lib/utils";
import type { ProductWithCategory } from "@/types";

export function Hero({ products }: { products: ProductWithCategory[] }) {
  return (
    <section className="border-b border-border bg-paper">
      <div className="container-page grid gap-10 py-14 md:py-20 lg:grid-cols-[1.05fr_1fr] lg:items-center">
        <div>
          <p className="inline-flex items-center gap-2 rounded-full bg-primary-soft px-3 py-1 text-xs font-medium text-primary-strong">
            <span className="size-1.5 rounded-full bg-primary" aria-hidden />
            {siteConfig.event.title} · {siteConfig.event.period}
          </p>

          <h1 className="mt-5 max-w-xl text-[2.6rem] leading-[1.05] font-semibold tracking-tight text-balance md:text-6xl">
            Beli kebutuhan kampus, dananya kembali ke kegiatan.
          </h1>

          <p className="mt-5 max-w-lg text-base text-muted-foreground md:text-lg">
            {siteConfig.tagline}. Pilih produk, isi data sekali, bayar dengan QRIS.
            Tanpa akun, tanpa aplikasi tambahan.
          </p>

          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Link href="/produk" className={buttonStyles("primary", "lg")}>
              Lihat produk <ArrowRight className="size-4" aria-hidden />
            </Link>
            <Link
              href="/#cara-pesan"
              className={buttonStyles("secondary", "lg")}
            >
              Cara pesan
            </Link>
          </div>

          <ul className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-sm text-muted-foreground">
            <li className="inline-flex items-center gap-2">
              <UserX className="size-4 text-primary" aria-hidden /> Tanpa akun
            </li>
            <li className="inline-flex items-center gap-2">
              <QrCode className="size-4 text-primary" aria-hidden /> Bayar QRIS
            </li>
            <li className="inline-flex items-center gap-2">
              <ShieldCheck className="size-4 text-primary" aria-hidden /> Dicek panitia
            </li>
          </ul>
        </div>

        {/* Papan menu: produk unggulan dalam bentuk daftar harga, seperti
            spanduk di loket acara. Satu elemen visual yang diingat. */}
        <div className="rounded-xl bg-ink p-5 text-paper shadow-lift md:p-6">
          <div className="flex items-center justify-between gap-4">
            <p className="text-sm font-medium text-paper/70">Paling dicari</p>
            <span className="rounded-full bg-paper/10 px-3 py-1 text-xs text-paper/80">
              Stok terbatas
            </span>
          </div>

          <ul className="mt-4 divide-y divide-paper/10">
            {products.map((product) => (
              <li key={product.id}>
                <Link
                  href={`/produk/${product.slug}`}
                  className="group flex items-center justify-between gap-4 py-3.5"
                >
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-medium group-hover:text-accent">
                      {product.name}
                    </span>
                    <span className="block text-xs text-paper/50">{product.category.name}</span>
                  </span>
                  <span className="shrink-0 tabular text-sm font-semibold text-accent">
                    {formatRupiah(product.price)}
                  </span>
                </Link>
              </li>
            ))}
          </ul>

          <Link
            href="/produk"
            className="mt-4 inline-flex items-center gap-1.5 text-sm font-medium text-paper underline-offset-4 hover:underline"
          >
            Semua produk <ArrowRight className="size-3.5" aria-hidden />
          </Link>
        </div>
      </div>
    </section>
  );
}
