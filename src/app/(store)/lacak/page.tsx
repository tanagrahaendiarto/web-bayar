import { KeyRound, Link2 } from "lucide-react";
import Link from "next/link";
import { TrackOrderForm } from "@/components/order/track-order-form";

export const metadata = { title: "Lacak pesanan" };

export default function TrackPage() {
  return (
    <div className="container-page py-10 md:py-16">
      <div className="grid gap-10 lg:grid-cols-[1fr_420px] lg:items-start">
        <div>
          <p className="text-sm font-medium text-primary">Lacak pesanan</p>
          <h1 className="mt-2 max-w-lg text-3xl font-semibold md:text-4xl">
            Cek status pesanan tanpa akun
          </h1>
          <p className="mt-3 max-w-lg text-muted-foreground">
            Masukkan nomor pesanan dan token yang kamu terima setelah checkout.
            Token diperlukan agar orang lain tidak bisa membuka data pesananmu hanya
            dengan menebak nomor.
          </p>

          <ul className="mt-8 space-y-4 text-sm">
            <li className="flex gap-3">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary-soft text-primary">
                <Link2 className="size-4" aria-hidden />
              </span>
              <div>
                <p className="font-medium">Token ada di tautan halaman pesanan</p>
                <p className="text-muted-foreground">
                  Contoh: <code>/pesanan/ORD-20261120-0001?token=abc123…</code>. Bagian
                  setelah <code>token=</code> itulah yang diminta.
                </p>
              </div>
            </li>
            <li className="flex gap-3">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary-soft text-primary">
                <KeyRound className="size-4" aria-hidden />
              </span>
              <div>
                <p className="font-medium">Kehilangan token?</p>
                <p className="text-muted-foreground">
                  Hubungi panitia lewat WhatsApp dengan menyebutkan nama dan nomor
                  pesanan. Panitia akan membantu.
                </p>
              </div>
            </li>
          </ul>
        </div>

        <div className="rounded-lg border border-border bg-surface p-5 shadow-card md:p-6">
          <h2 className="text-base font-semibold">Data pesanan</h2>
          <p className="mt-1 mb-5 text-sm text-muted-foreground">
            Kedua data harus cocok untuk membuka status.
          </p>
          <TrackOrderForm />
        </div>
      </div>

      <p className="mt-10 text-sm text-muted-foreground">
        Belum pernah memesan?{" "}
        <Link href="/produk" className="font-medium text-primary hover:underline">
          Lihat katalog produk
        </Link>
        .
      </p>
    </div>
  );
}
