import { ArrowLeft, ArrowRight, ReceiptText } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { OrderItemsSummary } from "@/components/order/order-items-summary";
import { OrderStatusTimeline } from "@/components/order/order-status-timeline";
import { WhatsAppButton } from "@/components/order/whatsapp-button";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { buttonStyles } from "@/components/ui/button";
import { CopyButton } from "@/components/ui/copy-button";
import { getOrderForCustomer } from "@/lib/db/orders";
import { orderStatusMeta, paymentStatusMeta } from "@/lib/status";
import { formatDateTime } from "@/lib/utils";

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

export const metadata = { title: "Status pesanan" };

export default async function OrderStatusPage({ params, searchParams }: Props) {
  await connection();
  const { orderNumber } = await params;
  const { token } = await searchParams;
  const order = await getOrderForCustomer(orderNumber, token ?? "");
  if (!order) notFound();

  const payment = paymentStatusMeta[order.paymentStatus];
  const status = orderStatusMeta[order.orderStatus];
  const payHref = `/pembayaran/${order.orderNumber}?token=${encodeURIComponent(order.accessToken)}`;
  const needsPayment =
    order.paymentStatus === "UNPAID" || order.paymentStatus === "REJECTED";

  return (
    <div className="container-page py-8 md:py-12">
      <Link
        href="/lacak"
        className="mb-6 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-ink"
      >
        <ArrowLeft className="size-4" aria-hidden /> Lacak pesanan lain
      </Link>

      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-primary">Status pesanan</p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight md:text-4xl">
            {order.orderNumber}
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Dibuat {formatDateTime(order.createdAt)}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone={status.tone}>{status.label}</Badge>
          <Badge tone={payment.tone}>{payment.label}</Badge>
          <CopyButton value={order.orderNumber} label="Salin nomor" />
        </div>
      </div>

      {needsPayment && (
        <Alert tone="warning" title="Pembayaran belum selesai" className="mt-6">
          <p>
            {order.paymentStatus === "REJECTED"
              ? "Bukti pembayaran sebelumnya ditolak. Unggah ulang bukti yang benar."
              : "Selesaikan pembayaran QRIS, lalu unggah bukti pembayaran."}
          </p>
          <Link href={payHref} className="mt-1 inline-flex items-center gap-1 font-medium underline">
            Buka halaman pembayaran <ArrowRight className="size-3.5" aria-hidden />
          </Link>
        </Alert>
      )}

      <div className="mt-8 grid items-start gap-6 lg:grid-cols-[1fr_380px]">
        <div className="space-y-6">
          <section className="rounded-lg border border-border bg-surface p-5 shadow-card md:p-6">
            <h2 className="mb-5 text-base font-semibold">Progres pesanan</h2>
            <OrderStatusTimeline status={order.orderStatus} />
          </section>

          <div className="flex flex-wrap items-center gap-3">
            <WhatsAppButton order={order} />
            <Link href={payHref} className={buttonStyles("ghost", "md")}>
              <ReceiptText className="size-4" aria-hidden /> Halaman pembayaran
            </Link>
          </div>

          <div className="rounded-lg border border-border bg-surface p-5 text-sm shadow-card">
            <h2 className="text-base font-semibold">Bantuan</h2>
            <p className="mt-1 text-muted-foreground">
              Simpan nomor pesanan <span className="font-medium text-ink">{order.orderNumber}</span>{" "}
              dan tautan halaman ini. Tautan mengandung token rahasia — jangan dibagikan.
            </p>
          </div>
        </div>

        <div className="space-y-6">
          <section className="rounded-lg border border-border bg-surface p-5 shadow-card">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-base font-semibold">Pembayaran</h2>
              <Badge tone={payment.tone}>{payment.label}</Badge>
            </div>
            <p className="mt-1 text-sm text-muted-foreground">{payment.hint}</p>
            {needsPayment && (
              <p className="mt-1 text-xs text-muted-foreground">
                {order.paymentStatus === "REJECTED" ? "Batas upload ulang bukti:" : "Batas pembayaran:"}{" "}
                <span className="font-medium text-ink">
                  {formatDateTime(order.paymentDueAt)}
                </span>
              </p>
            )}
            {order.paymentProofUrl && (
              <div className="mt-4 flex items-center gap-3 rounded-md border border-border bg-paper p-3">
                {/* eslint-disable-next-line @next/next/no-img-element -- data URL (mock) */}
                <img
                  src={order.paymentProofUrl}
                  alt="Bukti pembayaran"
                  className="size-14 rounded-sm border border-border object-cover"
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
          </section>

          <OrderItemsSummary order={order} />
        </div>
      </div>
    </div>
  );
}
