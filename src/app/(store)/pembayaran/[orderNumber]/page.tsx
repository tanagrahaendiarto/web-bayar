import { ArrowLeft, Download } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { StoreText } from "@/components/layout/store-preferences";
import { OrderItemsSummary } from "@/components/order/order-items-summary";
import { WhatsAppButton } from "@/components/order/whatsapp-button";
import { ProofForm } from "@/components/payment/proof-form";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { CopyButton } from "@/components/ui/copy-button";
import { getOrderForCustomer } from "@/lib/db/orders";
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

export const metadata = { title: "Simulasi pembayaran" };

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
    <div className="checkout-page">
      <Link
        href={statusHref}
        className="mb-4 inline-flex items-center gap-2 text-sm text-primary hover:underline"
      >
        <ArrowLeft className="size-4" aria-hidden /> <StoreText id="order.statusLink" />
      </Link>

      <header className="mb-6">
        <h1 className="text-[28px] font-bold md:text-4xl"><StoreText id="payment.title" /></h1>
        <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
          <span className="text-muted-foreground"><StoreText id="order.number" /></span>
          <span className="tabular font-medium">{order.orderNumber}</span>
          <CopyButton value={order.orderNumber} labelKey="copy.label" />
          <Badge tone={payment.tone}><StoreText id={`paymentStatus.${order.paymentStatus}`} /></Badge>
        </div>
      </header>

      <div className="grid gap-4">
        {canUpload && (
          <section className="rounded-lg border border-border bg-surface p-4 sm:p-6">
            <h2 className="text-sm font-medium text-muted-foreground"><StoreText id="payment.total" /></h2>
            <p className="mt-1 tabular text-2xl font-medium">{formatRupiah(order.total)}</p>
            <p className="mt-4 border-t border-border pt-4 text-sm text-muted-foreground">
              <StoreText id="staging.paymentHelp" />
            </p>
            <a href="/bukti-demo.png" download className="mt-3 inline-flex items-center gap-2 text-sm font-medium text-primary hover:underline">
              <Download className="size-4" aria-hidden /> <StoreText id="staging.sample" />
            </a>
          </section>
        )}

        <div className="space-y-4">
          <section className="rounded-lg border border-border bg-surface p-4 sm:p-6">
            <h2 className="text-xl font-semibold"><StoreText id="payment.proof" /></h2>
            <div className="mt-1 mb-4">
              <p className="text-sm text-muted-foreground"><StoreText id={`paymentHint.${order.paymentStatus}`} /></p>
              {canUpload && (
                <p className="mt-1 text-xs text-muted-foreground">
                  <StoreText id={order.paymentStatus === "REJECTED" ? "payment.retryDue" : "payment.due"} />{" "}
                  <span className="tabular font-medium text-ink">{formatDateTime(order.paymentDueAt)}</span>
                </p>
              )}
            </div>

            {order.paymentStatus === "REJECTED" && order.adminNote && (
              <Alert tone="danger" title={<StoreText id="payment.rejected" />} className="mb-4">
                <span lang="id">{order.adminNote}</span>
              </Alert>
            )}

            {order.paymentProofUrl && (
              <div className="mb-4 flex items-center gap-3 rounded-md border border-border bg-paper p-3">
                {/* eslint-disable-next-line @next/next/no-img-element -- data URL (mock) */}
                <img
                  src={order.paymentProofUrl}
                  alt=""
                  className="size-16 rounded-sm border border-border object-cover"
                />
                <div className="text-sm">
                  <p className="font-medium"><StoreText id="payment.uploaded" /></p>
                  {order.paymentProofUploadedAt && (
                    <p className="text-xs text-muted-foreground">
                      {formatDateTime(order.paymentProofUploadedAt)}
                    </p>
                  )}
                </div>
              </div>
            )}

            {canUpload && (
              <ProofForm orderNumber={order.orderNumber} token={order.accessToken} />
            )}
          </section>

          <div className="flex flex-wrap items-center gap-3">
            <WhatsAppButton order={order} />
            <Link href={statusHref} className="text-sm font-medium text-primary hover:underline">
              <StoreText id="order.statusLink" />
            </Link>
          </div>

          <OrderItemsSummary order={order} />

          <p className="text-xs text-muted-foreground">
            <StoreText id="order.keepLink" />
          </p>
        </div>
      </div>
    </div>
  );
}
