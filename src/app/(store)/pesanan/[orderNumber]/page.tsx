import { ArrowLeft, ArrowRight, ReceiptText } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { StoreText } from "@/components/layout/store-preferences";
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
    <div className="checkout-page">
      <Link
        href="/lacak"
        className="mb-6 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-ink"
      >
        <ArrowLeft className="size-4" aria-hidden /> <StoreText id="track.other" />
      </Link>

      <header className="space-y-3">
        <div>
          <h1 className="text-[28px] font-bold md:text-4xl"><StoreText id="order.status" /></h1>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <p className="tabular text-lg">{order.orderNumber}</p>
            <CopyButton value={order.orderNumber} />
          </div>
          <p className="text-sm text-muted-foreground">
            <StoreText id="order.createdAt" vars={{ date: formatDateTime(order.createdAt) }} />
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone={status.tone}><StoreText id={`orderStatus.${order.orderStatus}`} /></Badge>
          <Badge tone={payment.tone}><StoreText id={`paymentStatus.${order.paymentStatus}`} /></Badge>
        </div>
      </header>

      {needsPayment && (
        <Alert tone="warning" title={<StoreText id="payment.pending" />} className="mt-6">
          <p>
            <StoreText id={`paymentHint.${order.paymentStatus}`} />
          </p>
          <Link href={payHref} className="mt-1 inline-flex items-center gap-1 font-medium underline">
            <StoreText id="payment.open" /> <ArrowRight className="size-3.5" aria-hidden />
          </Link>
        </Alert>
      )}

      <div className="mt-6 grid gap-4">
        <div className="space-y-4">
          <section className="rounded-lg border border-border bg-surface p-4 sm:p-6">
            <h2 className="mb-4 text-xl font-semibold"><StoreText id="order.progress" /></h2>
            <OrderStatusTimeline status={order.orderStatus} />
          </section>

          <div className="flex flex-wrap items-center gap-3">
            <WhatsAppButton order={order} />
            <Link href={payHref} className={buttonStyles("ghost", "md")}>
              <ReceiptText className="size-4" aria-hidden /> <StoreText id="payment.title" />
            </Link>
          </div>

        </div>

        <div className="space-y-4">
          <section className="rounded-lg border border-border bg-surface p-4 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-xl font-semibold"><StoreText id="payment.title" /></h2>
              <Badge tone={payment.tone}><StoreText id={`paymentStatus.${order.paymentStatus}`} /></Badge>
            </div>
            <p className="mt-1 text-sm text-muted-foreground"><StoreText id={`paymentHint.${order.paymentStatus}`} /></p>
            {needsPayment && (
              <p className="mt-1 text-xs text-muted-foreground">
                <StoreText id={order.paymentStatus === "REJECTED" ? "payment.retryDue" : "payment.due"} />{" "}
                <span className="tabular font-medium text-ink">
                  {formatDateTime(order.paymentDueAt)}
                </span>
              </p>
            )}
            {order.paymentProofUrl && (
              <div className="mt-4 flex items-center gap-3 rounded-md border border-border bg-paper p-3">
                {/* eslint-disable-next-line @next/next/no-img-element -- data URL (mock) */}
                <img
                  src={order.paymentProofUrl}
                  alt=""
                  className="size-14 rounded-sm border border-border object-cover"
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
          </section>

          <OrderItemsSummary order={order} />
          <p className="text-xs text-muted-foreground"><StoreText id="order.keepLink" /></p>
        </div>
      </div>
    </div>
  );
}
