import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  Info,
  Smartphone,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { OrderItemsSummary } from "@/components/order/order-items-summary";
import { WhatsAppButton } from "@/components/order/whatsapp-button";
import { ProofForm } from "@/components/payment/proof-form";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { buttonStyles } from "@/components/ui/button";
import { CopyButton } from "@/components/ui/copy-button";
import { getOrderForCustomer } from "@/lib/db/orders";
import { siteConfig } from "@/lib/site";
import { paymentStatusMeta } from "@/lib/status";
import { formatDateTime, formatRupiah } from "@/lib/utils";

/*
  Data (stok, pesanan) berubah setiap request dan belum di-cache, jadi route
  ini sengaja dirender blocking. Di FASE 4 query Supabase tetap per-request;
  angka 50 pengunjung/hari membuat caching tidak diperlukan.
*/
export const instant = false;


type Props = {
  params: Promise<{ orderNumber: string }>;
  searchParams: Promise<{ token?: string }>;
};

export const metadata = { title: "Pembayaran" };

export default async function PaymentPage({ params, searchParams }: Props) {
  await connection();
  const { orderNumber } = await params;
  const { token } = await searchParams;
  const order = await getOrderForCustomer(orderNumber, token ?? "");
  if (!order) notFound();

  const payment = paymentStatusMeta[order.paymentStatus];
  const canUpload =
    order.paymentStatus === "UNPAID" || order.paymentStatus === "REJECTED";
  const statusHref = `/pesanan/${order.orderNumber}?token=${encodeURIComponent(order.accessToken)}`;

  return (
    <div className="container-page py-8 md:py-12">
      <Link
        href="/produk"
        className="mb-6 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-ink"
      >
        <ArrowLeft className="size-4" aria-hidden /> Lanjut belanja
      </Link>

      {order.paymentStatus === "UNPAID" && (
        <Alert tone="success" title="Pesanan berhasil dibuat" className="mb-6">
          Simpan nomor pesanan dan tautan halaman ini. Tanpa keduanya, status pesanan
          tidak bisa dibuka.
        </Alert>
      )}

      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-primary">Pembayaran</p>
          <h1 className="mt-2 text-3xl font-semibold md:text-4xl">Selesaikan pembayaran</h1>
          <div className="mt-3 flex flex-wrap items-center gap-3 text-sm">
            <span className="text-muted-foreground">Nomor pesanan</span>
            <span className="tabular font-semibold tracking-wide">{order.orderNumber}</span>
            <CopyButton value={order.orderNumber} label="Salin" />
            <Badge tone={payment.tone}>{payment.label}</Badge>
          </div>
        </div>
        <Link href={statusHref} className={buttonStyles("secondary", "md")}>
          Lihat status pesanan
        </Link>
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,420px)_1fr]">
        {/* QRIS: gambar asli panitia, ditampilkan utuh (tanpa crop/resize
            destruktif) supaya tetap bisa dipindai. */}
        <section className="overflow-hidden rounded-xl border border-border bg-surface shadow-card">
          <div className="flex items-center justify-between gap-3 border-b border-border px-5 py-3.5">
            <p className="text-sm font-semibold">QRIS {siteConfig.name}</p>
            <span className="rounded-full bg-primary-soft px-2.5 py-0.5 text-[11px] font-medium text-primary-strong">
              Sekali bayar
            </span>
          </div>
          <div className="px-5 py-5">
            <div className="mx-auto w-full max-w-[300px] overflow-hidden rounded-md border border-border bg-white p-2">
              <Image
                src={siteConfig.payment.qrisImageUrl}
                alt="Kode QRIS resmi panitia. Pindai dengan aplikasi pembayaran."
                width={1129}
                height={1600}
                unoptimized
                priority
                className="h-auto w-full"
              />
            </div>
            <p className="mt-3 text-center text-xs text-muted-foreground">
              Pastikan nama merchant pada QRIS adalah{" "}
              <span className="font-medium text-ink">TOKO DIDAH</span>.
            </p>

            <div className="mt-5 rounded-md bg-paper p-4 text-center">
              <p className="text-xs text-muted-foreground">Total yang harus dibayar</p>
              <p className="tabular font-[family-name:var(--font-display)] text-2xl font-semibold text-ink">
                {formatRupiah(order.total)}
              </p>
              <div className="mt-1 flex justify-center">
                <CopyButton value={String(order.total)} label="Salin nominal" />
              </div>
            </div>

            <p className="mt-3 inline-flex items-start gap-1.5 text-xs text-muted-foreground">
              <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden />
              Masukkan nominal tepat sesuai total. Pembayaran dengan nominal berbeda
              akan ditolak panitia.
            </p>
          </div>
        </section>

        <div className="space-y-6">
          <section className="rounded-lg border border-border bg-surface p-5 shadow-card">
            <h2 className="text-base font-semibold">Instruksi pembayaran</h2>
            <ol className="mt-3 space-y-2.5 text-sm">
              {siteConfig.payment.instructions.map((instruction, index) => (
                <li key={instruction} className="flex gap-3">
                  <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-ink text-[11px] font-semibold text-accent tabular">
                    {index + 1}
                  </span>
                  <span className="text-muted-foreground">{instruction}</span>
                </li>
              ))}
            </ol>
            <div className="mt-4 flex flex-wrap gap-x-6 gap-y-2 border-t border-border pt-3 text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-1.5">
                <Smartphone className="size-3.5" aria-hidden /> GoPay, OVO, DANA, m-banking
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Clock className="size-3.5" aria-hidden /> Verifikasi maks. 1×24 jam
              </span>
            </div>
          </section>

          <section className="rounded-lg border border-border bg-surface p-5 shadow-card">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-base font-semibold">Bukti pembayaran</h2>
              <Badge tone={payment.tone}>{payment.label}</Badge>
            </div>
            <div className="mt-1 mb-4">
              <p className="text-sm text-muted-foreground">{payment.hint}</p>
              {canUpload && (
                <p className="mt-1 text-xs text-muted-foreground">
                  {order.paymentStatus === "REJECTED" ? (
                    <>
                      Batas upload ulang bukti:{" "}
                      <span className="font-medium text-ink">
                        {formatDateTime(order.paymentDueAt)}
                      </span>
                    </>
                  ) : (
                    <>
                      Batas pembayaran:{" "}
                      <span className="font-medium text-ink">
                        {formatDateTime(order.paymentDueAt)}
                      </span>
                    </>
                  )}
                </p>
              )}
            </div>

            {order.paymentStatus === "REJECTED" && order.adminNote && (
              <Alert tone="danger" title="Alasan penolakan" className="mb-4">
                {order.adminNote}
              </Alert>
            )}

            {order.paymentProofUrl && (
              <div className="mb-4 flex items-center gap-3 rounded-md border border-border bg-paper p-3">
                {/* eslint-disable-next-line @next/next/no-img-element -- data URL (mock) */}
                <img
                  src={order.paymentProofUrl}
                  alt="Bukti pembayaran yang sudah diunggah"
                  className="size-16 rounded-sm border border-border object-cover"
                />
                <div className="text-sm">
                  <p className="font-medium">Bukti terunggah</p>
                  {order.paymentProofUploadedAt && (
                    <p className="text-xs text-muted-foreground">
                      {formatDateTime(order.paymentProofUploadedAt)}
                    </p>
                  )}
                </div>
              </div>
            )}

            <ProofForm
              orderNumber={order.orderNumber}
              token={order.accessToken}
              disabled={!canUpload}
            />

            {order.paymentStatus === "WAITING_VERIFICATION" && (
              <p className="mt-3 inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                <CheckCircle2 className="size-3.5 text-success" aria-hidden />
                Kamu bisa menutup halaman ini. Status akan berubah setelah panitia
                memverifikasi.
              </p>
            )}
          </section>

          <div className="flex flex-wrap items-center gap-3">
            <WhatsAppButton order={order} />
            <Link href={statusHref} className="text-sm font-medium text-primary hover:underline">
              Cek status pesanan
            </Link>
          </div>

          <OrderItemsSummary order={order} />

          <p className="text-xs text-muted-foreground">
            Tautan pesanan ini bersifat rahasia. Jangan bagikan ke orang lain.
          </p>
        </div>
      </div>
    </div>
  );
}
