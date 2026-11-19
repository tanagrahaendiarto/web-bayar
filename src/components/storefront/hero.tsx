import { ArrowRight, QrCode, ShieldCheck, UserX } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { buttonStyles } from "@/components/ui/button";
import { siteConfig } from "@/lib/site";
import { cn, formatRupiah } from "@/lib/utils";
import type { ProductWithCategory } from "@/types";

export function Hero({ products }: { products: ProductWithCategory[] }) {
  return (
    <section className="bg-primary text-paper">
      <div className="container-page grid gap-12 py-16 md:py-24 lg:grid-cols-[1.1fr_0.9fr] lg:items-center">
        <div>
          <p className="inline-flex items-center gap-2 rounded-full border border-paper/20 px-3 py-1 text-xs font-medium text-paper/80">
            <span className="size-1.5 rounded-full bg-accent" aria-hidden />
            {siteConfig.event.title} · {siteConfig.event.period}
          </p>

          <h1 className="mt-6 max-w-xl text-4xl leading-[1.05] text-balance md:text-5xl lg:text-6xl">
            Setiap pembelian
            <br className="hidden md:block" /> punya{" "}
            <span className="text-accent">tujuan</span>.
          </h1>

          <p className="mt-5 max-w-lg text-base text-paper/70 md:text-lg">
            Beli merchandise kampus, dananya kembali ke kegiatan. Pilih
            produk, isi data sekali, bayar QRIS — tanpa akun, tanpa aplikasi
            tambahan.
          </p>

          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Link href="/produk" className={buttonStyles("primary", "lg")}>
              Lihat produk <ArrowRight className="size-4" aria-hidden />
            </Link>
            <Link
              href="/#cara-pesan"
              className={buttonStyles(
                "secondary",
                "lg",
                "border-paper/25 bg-transparent text-paper hover:border-paper/50 hover:bg-paper/10",
              )}
            >
              Cara pesan
            </Link>
          </div>

          <ul className="mt-10 flex flex-wrap gap-x-6 gap-y-2 text-sm text-paper/60">
            <li className="inline-flex items-center gap-2">
              <UserX className="size-4 text-accent" aria-hidden /> Tanpa akun
            </li>
            <li className="inline-flex items-center gap-2">
              <QrCode className="size-4 text-accent" aria-hidden /> Bayar QRIS
            </li>
            <li className="inline-flex items-center gap-2">
              <ShieldCheck className="size-4 text-accent" aria-hidden /> Dicek panitia
            </li>
          </ul>
        </div>

        {/* Kolase produk: tiga tile permukaan hangat di atas navy, dengan
            pergeseran vertikal sebagai ritme editorial (bukan grid kaku). */}
        <div>
          <div className="grid grid-cols-3 gap-3 md:gap-4">
            {products.map((product, index) => (
              <Link
                key={product.id}
                href={`/produk/${product.slug}`}
                className={cn(
                  "group relative rounded-lg bg-surface p-2.5 text-ink transition-transform duration-200 hover:-translate-y-1",
                  index === 0 && "md:-translate-y-4 md:hover:-translate-y-5",
                  index === 2 && "md:translate-y-4 md:hover:translate-y-3",
                )}
              >
                {index === 0 && (
                  <span className="absolute top-4 left-4 z-10 rounded-full bg-accent px-2 py-0.5 text-[10px] font-semibold text-ink">
                    Paling laris
                  </span>
                )}
                <div className="overflow-hidden rounded-md">
                  <Image
                    src={product.imageUrl}
                    alt={product.name}
                    width={400}
                    height={500}
                    className="w-full transition-transform duration-300 group-hover:scale-105"
                  />
                </div>
                <p className="mt-2.5 truncate text-xs font-medium">{product.name}</p>
                <p className="tabular text-xs font-semibold text-ink">
                  {formatRupiah(product.price)}
                </p>
              </Link>
            ))}
          </div>
          <Link
            href="/produk"
            className="mt-5 inline-flex items-center gap-1.5 text-sm font-medium text-paper/70 underline-offset-4 hover:text-paper hover:underline"
          >
            Semua produk <ArrowRight className="size-3.5" aria-hidden />
          </Link>
        </div>
      </div>
    </section>
  );
}
