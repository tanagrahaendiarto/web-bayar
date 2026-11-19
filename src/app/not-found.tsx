import { ArrowLeft, PackageX } from "lucide-react";
import Link from "next/link";
import { buttonStyles } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="container-page flex min-h-[70dvh] flex-col items-start justify-center gap-4 py-16">
      <span className="flex size-12 items-center justify-center rounded-full bg-primary-soft text-primary">
        <PackageX className="size-6" aria-hidden />
      </span>
      <h1 className="text-3xl font-semibold md:text-4xl">Halaman tidak ditemukan</h1>
      <p className="max-w-md text-muted-foreground">
        Produk mungkin sudah tidak dijual, atau tautan pesanan tidak valid. Kalau kamu
        memesan sebelumnya, pastikan nomor pesanan dan tokennya benar.
      </p>
      <div className="mt-2 flex flex-wrap gap-3">
        <Link href="/produk" className={buttonStyles("primary", "md")}>
          Lihat katalog
        </Link>
        <Link href="/lacak" className={buttonStyles("secondary", "md")}>
          <ArrowLeft className="size-4" aria-hidden /> Lacak pesanan
        </Link>
      </div>
    </main>
  );
}
