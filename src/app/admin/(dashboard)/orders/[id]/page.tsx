import { ArrowLeft, MessageCircle } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { OrderActions } from "@/components/admin/order-actions";
import { Alert } from "@/components/ui/alert";
import { Badge, type BadgeTone } from "@/components/ui/badge";
import { buttonStyles } from "@/components/ui/button";
import { getAdminOrder, getAdminProofUrl } from "@/lib/db/admin";
import { orderStatusMeta, paymentStatusMeta } from "@/lib/status";
import { formatDateTime, formatRupiah } from "@/lib/utils";

export const metadata = { title: "Detail pesanan" };

export const instant = false;

const proofMeta: Record<string, { label: string; tone: BadgeTone }> = {
  PENDING: { label: "Menunggu diperiksa", tone: "accent" },
  ACCEPTED: { label: "Diterima", tone: "success" },
  REJECTED: { label: "Ditolak", tone: "danger" },
};

/** Nomor Indonesia (08… / 62…) → tautan wa.me. */
function waHref(phone: string) {
  const digits = phone.replace(/\D/g, "");
  return `https://wa.me/${digits.startsWith("0") ? `62${digits.slice(1)}` : digits}`;
}

export default async function AdminOrderDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  await connection();
  const order = await getAdminOrder(id);
  if (!order) notFound();

  // Signed URL berumur 60 detik (docs §8.3): dibuat per-request saat admin
  // membuka panel. storage-api down → null → path mentah tetap tampil.
  const proofUrls = await Promise.all(
    order.proofs.map((proof) => getAdminProofUrl(proof.storagePath)),
  );

  const payment = paymentStatusMeta[order.paymentStatus];
  const status = orderStatusMeta[order.orderStatus];
  const oldestProof = order.proofs[0];

  return (
    <div className="space-y-6">
      <Link
        href="/admin"
        className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-ink"
      >
        <ArrowLeft className="size-4" aria-hidden /> Semua pesanan
      </Link>

      <header className="flex flex-wrap items-start justify-between gap-4 border-b border-border pb-6">
        <div className="min-w-0">
          <h1 className="font-mono text-2xl font-medium wrap-anywhere md:text-3xl">
            {order.orderNumber}
          </h1>
          <p className="mt-2 text-xs text-muted-foreground sm:text-sm">
            Dibuat {formatDateTime(order.createdAt)} · diperbarui{" "}
            {formatDateTime(order.updatedAt)}
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Badge tone={payment.tone}>{payment.label}</Badge>
            <Badge tone={status.tone}>{status.label}</Badge>
            {order.stockRestoredAt && <Badge tone="neutral">Stok dikembalikan</Badge>}
          </div>
        </div>
        <dl>
          <dt className="text-xs text-muted-foreground">Total pesanan</dt>
          <dd className="tabular text-xl font-medium">{formatRupiah(order.total)}</dd>
        </dl>
      </header>

      {order.adminNote && (
        <Alert tone="warning" title="Catatan admin terakhir">
          {order.adminNote}
        </Alert>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        <section className="rounded-lg border border-border bg-surface p-4 sm:p-6">
          <h2 className="text-xl font-semibold">Pelanggan</h2>
          <dl className="mt-3 space-y-2 text-sm">
            <div>
              <dt className="text-muted-foreground">Nama</dt>
              <dd className="font-medium wrap-anywhere">{order.customerName}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">WhatsApp</dt>
              <dd className="flex flex-wrap items-center gap-2">
                <span className="tabular font-medium">{order.customerPhone}</span>
                <a
                  href={waHref(order.customerPhone)}
                  target="_blank"
                  rel="noreferrer"
                  className={buttonStyles("secondary", "sm")}
                >
                  <MessageCircle className="size-4" aria-hidden /> Chat
                </a>
              </dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Pengiriman</dt>
              <dd className="font-medium">
                {order.deliveryMethod === "pickup" ? "Ambil di lokasi" : "Dikirim"}
              </dd>
              {order.customerAddress && <dd className="mt-1 wrap-anywhere">{order.customerAddress}</dd>}
            </div>
            {order.customerNote && (
              <div>
                <dt className="text-muted-foreground">Catatan pelanggan</dt>
                <dd className="wrap-anywhere">{order.customerNote}</dd>
              </div>
            )}
          </dl>
        </section>

        <section className="rounded-lg border border-border bg-surface p-4 sm:p-6">
          <h2 className="text-xl font-semibold">Pembayaran</h2>
          <dl className="mt-3 divide-y divide-border text-sm">
            <div className="flex flex-wrap justify-between gap-x-4 py-2">
              <dt className="text-muted-foreground">Batas pembayaran</dt>
              <dd className="tabular font-medium">{formatDateTime(order.paymentDueAt)}</dd>
            </div>
            <div className="flex flex-wrap justify-between gap-x-4 py-2">
              <dt className="text-muted-foreground">Diverifikasi</dt>
              <dd className="tabular">{order.verifiedAt ? formatDateTime(order.verifiedAt) : "—"}</dd>
            </div>
            <div className="flex flex-wrap justify-between gap-x-4 py-2">
              <dt className="text-muted-foreground">Bukti terakhir</dt>
              <dd className="tabular">{oldestProof ? formatDateTime(oldestProof.createdAt) : "Belum ada"}</dd>
            </div>
          </dl>
          <p className="mt-3 text-xs text-muted-foreground">{payment.hint}</p>
        </section>
      </div>

      <section className="rounded-lg border border-border bg-surface">
        <h2 id="admin-items" className="px-3 pt-4 pb-3 text-xl font-semibold sm:px-6">Rincian produk</h2>
        <table aria-labelledby="admin-items" className="w-full text-left text-sm">
          <thead className="border-y border-border bg-muted/60 text-xs text-muted-foreground">
            <tr>
              <th scope="col" className="px-3 py-3 font-medium sm:px-6">Produk</th>
              <th scope="col" className="hidden px-4 py-3 font-medium sm:table-cell">Harga</th>
              <th scope="col" className="px-2 py-3 font-medium sm:px-4">Jumlah</th>
              <th scope="col" className="px-3 py-3 text-right font-medium sm:px-6">Subtotal</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {order.items.map((item) => (
              <tr key={item.id}>
                <td className="px-3 py-3 wrap-anywhere sm:px-6">
                  {item.productName}
                  <p className="tabular text-xs text-muted-foreground sm:hidden">{formatRupiah(item.productPrice)}</p>
                </td>
                <td className="hidden px-4 py-3 tabular whitespace-nowrap sm:table-cell">
                  {formatRupiah(item.productPrice)}
                </td>
                <td className="px-2 py-3 tabular sm:px-4">{item.quantity}</td>
                <td className="px-3 py-3 text-right tabular whitespace-nowrap sm:px-6">
                  {formatRupiah(item.subtotal)}
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot className="border-t border-border">
            <tr>
              <td className="px-3 py-3 text-muted-foreground sm:px-6">
                Total
              </td>
              <td className="hidden sm:table-cell" />
              <td />
              <td className="px-3 py-3 text-right tabular font-medium whitespace-nowrap sm:px-6">
                {formatRupiah(order.total)}
              </td>
            </tr>
          </tfoot>
        </table>
      </section>

      <section className="rounded-lg border border-border bg-surface p-4 sm:p-6">
        <h2 className="text-xl font-semibold">Riwayat bukti pembayaran</h2>
        {order.proofs.length === 0 ? (
          <p className="mt-2 text-sm text-muted-foreground">
            Pelanggan belum mengunggah bukti.
          </p>
        ) : (
          <ul className="mt-3 space-y-3">
            {order.proofs.map((proof, index) => {
              const meta = proofMeta[proof.status] ?? proofMeta.PENDING;
              const url = proofUrls[index];
              return (
                <li key={proof.id} className="rounded-md border border-border p-3 text-sm">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone={meta.tone}>{meta.label}</Badge>
                    <span className="text-muted-foreground">
                      diunggah {formatDateTime(proof.createdAt)}
                    </span>
                  </div>
                  {proof.rejectionReason && (
                    <p className="mt-2 wrap-anywhere text-danger">Alasan: {proof.rejectionReason}</p>
                  )}
                  {/* Signed URL berumur 60 detik + host dinamis per lingkungan
                      (lokal 127.0.0.1 vs supabase.co) → next/image perlu
                      remotePatterns statis yang tak bisa dipegang. */}
                  {url ? (
                    <a href={url} target="_blank" rel="noreferrer" className="mt-3 inline-block rounded-sm">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={url}
                        alt={`Buka bukti pembayaran ${order.orderNumber} (bukti ke-${index + 1})`}
                        className="max-h-64 rounded-sm border border-border object-contain"
                        referrerPolicy="no-referrer"
                      />
                    </a>
                  ) : (
                    /* storage-api belum bisa membuat signed URL (lokal dev);
                       path mentah cukup untuk audit sementara. */
                    <p className="mt-2 font-mono text-xs break-all text-muted-foreground">
                      {proof.storagePath}
                    </p>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <OrderActions order={order} />
    </div>
  );
}
