import Link from "next/link";
import { ArrowRight } from "lucide-react";

export default function HomePage() {
  return (
    <main className="container-page flex min-h-dvh flex-col items-start justify-center gap-4">
      <p className="text-sm font-medium text-primary">Fundraising kampus</p>
      <h1 className="max-w-2xl text-4xl font-semibold md:text-5xl">
        Toko kegiatan sedang disiapkan.
      </h1>
      <p className="max-w-md text-muted-foreground">
        Halaman utama dibangun di FASE 3. Design system bisa dilihat di halaman
        panduan.
      </p>
      <Link
        href="/style-guide"
        className="inline-flex h-11 items-center gap-2 rounded-md bg-accent px-4 text-sm font-medium text-ink hover:bg-accent-strong"
      >
        Buka panduan desain
        <ArrowRight className="size-4" aria-hidden />
      </Link>
    </main>
  );
}
