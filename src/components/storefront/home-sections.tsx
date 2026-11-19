import { ArrowRight, ChevronDown, MapPin, CalendarDays, Target } from "lucide-react";
import Link from "next/link";
import { buttonStyles } from "@/components/ui/button";
import { siteConfig } from "@/lib/site";

/** 3 langkah nyata (memang berurutan, jadi penomoran di sini informatif). */
export function HowToOrder() {
  const steps = [
    {
      title: "Pilih produk",
      description: "Buka katalog, cek stok, lalu masukkan ke keranjang. Keranjang tersimpan di HP kamu.",
    },
    {
      title: "Isi data & buat pesanan",
      description: "Cukup nama dan nomor WhatsApp. Tidak perlu membuat akun atau kata sandi.",
    },
    {
      title: "Bayar QRIS & unggah bukti",
      description: "Pindai QRIS sesuai total, unggah bukti pembayaran. Panitia memverifikasi manual.",
    },
  ];

  return (
    <ol className="grid gap-4 md:grid-cols-3">
      {steps.map((step, index) => (
        <li key={step.title} className="rounded-lg border border-border bg-surface p-5 shadow-card">
          <span className="flex size-9 items-center justify-center rounded-full bg-ink font-[family-name:var(--font-display)] text-sm font-semibold text-accent tabular">
            {index + 1}
          </span>
          <h3 className="mt-4 text-base font-semibold">{step.title}</h3>
          <p className="mt-1 text-sm text-muted-foreground">{step.description}</p>
        </li>
      ))}
    </ol>
  );
}

export function EventInfo() {
  return (
    <div className="grid overflow-hidden rounded-xl border border-border bg-surface shadow-card md:grid-cols-[1.4fr_1fr]">
      <div className="p-6 md:p-8">
        <p className="text-sm font-medium text-primary">Tentang kegiatan</p>
        <h2 className="mt-2 text-2xl font-semibold md:text-3xl">{siteConfig.event.title}</h2>
        <p className="mt-3 max-w-lg text-sm text-muted-foreground md:text-base">
          {siteConfig.event.description}
        </p>
        <div className="mt-6 flex flex-wrap gap-x-6 gap-y-2 text-sm text-muted-foreground">
          <span className="inline-flex items-center gap-2">
            <CalendarDays className="size-4 text-primary" aria-hidden />
            {siteConfig.event.period}
          </span>
          <span className="inline-flex items-center gap-2">
            <MapPin className="size-4 text-primary" aria-hidden />
            {siteConfig.event.location}
          </span>
        </div>
      </div>
      <div className="flex flex-col justify-between gap-6 bg-ink p-6 text-paper md:p-8">
        <div>
          <Target className="size-6 text-accent" aria-hidden />
          <p className="mt-3 text-sm text-paper/60">Target penggalangan dana</p>
          <p className="tabular font-[family-name:var(--font-display)] text-3xl font-semibold">
            {siteConfig.event.fundraisingTarget}
          </p>
        </div>
        <p className="text-xs leading-relaxed text-paper/60">
          Seluruh keuntungan penjualan masuk ke kas kegiatan. Laporan penggunaan dana
          disampaikan panitia setelah kegiatan selesai.
        </p>
      </div>
    </div>
  );
}

export function Faq() {
  return (
    <div className="divide-y divide-border rounded-lg border border-border bg-surface">
      {siteConfig.faq.map((item) => (
        <details key={item.question} className="group px-5 py-4">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-sm font-medium">
            {item.question}
            <ChevronDown
              className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180"
              aria-hidden
            />
          </summary>
          <p className="mt-2 pr-8 text-sm text-muted-foreground">{item.answer}</p>
        </details>
      ))}
    </div>
  );
}

export function FinalCta() {
  return (
    <div className="flex flex-col items-start justify-between gap-6 rounded-xl bg-ink px-6 py-8 text-paper md:flex-row md:items-center md:px-8">
      <div>
        <h2 className="text-2xl font-semibold text-balance md:text-3xl">
          Sudah pilih produknya?
        </h2>
        <p className="mt-1 text-sm text-paper/60">
          Pesanan selesai dalam satu menit. Tanpa akun.
        </p>
      </div>
      <div className="flex flex-wrap gap-3">
        <Link href="/produk" className={buttonStyles("primary", "lg")}>
          Buka katalog <ArrowRight className="size-4" aria-hidden />
        </Link>
        <Link
          href="/lacak"
          className={buttonStyles(
            "secondary",
            "lg",
            "border-paper/25 bg-transparent text-paper hover:border-paper/50 hover:bg-paper/10",
          )}
        >
          Lacak pesanan
        </Link>
      </div>
    </div>
  );
}
