import { AlertTriangle, Clock, Hourglass, Wallet } from "lucide-react";
import Link from "next/link";
import { connection } from "next/server";
import { ExpireOrdersButton } from "@/components/admin/expire-orders-button";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { getAdminStats, listAdminOrders } from "@/lib/db/admin";
import { orderStatusMeta, paymentStatusMeta } from "@/lib/status";
import { formatDateTime, formatRupiah } from "@/lib/utils";

export const metadata = { title: "Dashboard" };

// Data pesanan berubah setiap request; dashboard sengaja blocking.
export const instant = false;

const statCards = [
  { key: "waitingVerification", label: "Menunggu verifikasi", Icon: Hourglass, color: "text-primary" },
  { key: "waitingOver48h", label: "Antrean > 48 jam", Icon: Clock, color: "text-warning" },
  { key: "unpaidPending", label: "Belum dibayar", Icon: Wallet, color: "text-muted-foreground" },
  { key: "overdue", label: "Lewat batas bayar", Icon: AlertTriangle, color: "text-danger" },
] as const;

export default async function AdminDashboardPage() {
  await connection();
  const [orders, stats] = await Promise.all([listAdminOrders(), getAdminStats()]);

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[28px] font-bold md:text-4xl">Antrean pesanan</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Antrean tertua di atas. Verifikasi pembayaran lebih dulu sebelum memproses.
          </p>
        </div>
        <ExpireOrdersButton />
      </header>

      <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-border bg-border lg:grid-cols-4">
        {statCards.map(({ key, label, Icon, color }) => (
          <div key={key} className="bg-surface p-3 sm:p-4">
            <dt className="flex items-start gap-2 text-xs text-muted-foreground sm:text-sm">
              <Icon className={`mt-0.5 size-4 shrink-0 ${color}`} aria-hidden /> {label}
            </dt>
            <dd className={`mt-2 tabular text-xl font-medium ${color}`}>{stats[key]}</dd>
          </div>
        ))}
      </dl>

      {orders.length === 0 ? (
        <EmptyState
          icon={Hourglass}
          title="Belum ada pesanan"
          description="Pesanan dari pelanggan akan muncul di sini, yang paling lama menunggu di atas."
        />
      ) : (
        <div className="rounded-lg border border-border bg-surface">
          <table aria-label="Antrean pesanan" className="w-full text-left text-sm">
            <thead className="border-b border-border bg-muted/60 text-xs text-muted-foreground">
              <tr>
                <th scope="col" className="px-3 py-3 font-medium sm:px-4">Pesanan</th>
                <th scope="col" className="hidden px-4 py-3 font-medium md:table-cell">Pelanggan</th>
                <th scope="col" className="px-3 py-3 text-right font-medium md:px-4 md:text-left">Total</th>
                <th scope="col" className="hidden px-4 py-3 font-medium md:table-cell">Pembayaran</th>
                <th scope="col" className="hidden px-4 py-3 font-medium lg:table-cell">Status pesanan</th>
                <th scope="col" className="hidden px-4 py-3 font-medium lg:table-cell">Batas bayar</th>
                <th scope="col" className="hidden px-4 py-3 font-medium xl:table-cell">Dibuat</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {orders.map((order) => {
                const overdue = order.isOverdue;
                return (
                  <tr key={order.id} className="align-top hover:bg-muted/40">
                    <td className="px-3 py-3 sm:px-4">
                      <Link href={`/admin/orders/${order.id}`} className="tabular text-xs font-medium wrap-anywhere text-primary hover:underline md:text-sm">
                        {order.orderNumber}
                      </Link>
                      <p className="mt-1 wrap-anywhere md:hidden">{order.customerName}</p>
                      <div className="mt-2 md:hidden">
                        <Badge tone={paymentStatusMeta[order.paymentStatus].tone} className="whitespace-normal">
                          {paymentStatusMeta[order.paymentStatus].label}
                        </Badge>
                      </div>
                    </td>
                    <td className="hidden px-4 py-3 md:table-cell">
                      <p className="wrap-anywhere">{order.customerName}</p>
                      <p className="text-xs text-muted-foreground">{order.customerPhone}</p>
                    </td>
                    <td className="px-3 py-3 text-right tabular whitespace-nowrap md:px-4 md:text-left">
                      {formatRupiah(order.total)}
                    </td>
                    <td className="hidden px-4 py-3 md:table-cell">
                      <Badge tone={paymentStatusMeta[order.paymentStatus].tone}>
                        {paymentStatusMeta[order.paymentStatus].label}
                      </Badge>
                    </td>
                    <td className="hidden px-4 py-3 lg:table-cell">
                      <Badge tone={orderStatusMeta[order.orderStatus].tone}>
                        {orderStatusMeta[order.orderStatus].label}
                      </Badge>
                    </td>
                    <td
                      className={
                        overdue
                          ? "hidden px-4 py-3 tabular text-xs text-danger lg:table-cell"
                          : "hidden px-4 py-3 tabular text-xs text-muted-foreground lg:table-cell"
                      }
                    >
                      {formatDateTime(order.paymentDueAt)}
                    </td>
                    <td className="hidden px-4 py-3 tabular text-xs text-muted-foreground xl:table-cell">
                      {formatDateTime(order.createdAt)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
