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
  { key: "waitingVerification", label: "Menunggu verifikasi", Icon: Hourglass },
  { key: "waitingOver48h", label: "Antrean > 48 jam", Icon: Clock },
  { key: "unpaidPending", label: "Belum dibayar", Icon: Wallet },
  { key: "overdue", label: "Lewat deadline", Icon: AlertTriangle },
] as const;

export default async function AdminDashboardPage() {
  await connection();
  const [orders, stats] = await Promise.all([listAdminOrders(), getAdminStats()]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">Pesanan</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Antrean tertua di atas. Verifikasi pembayaran lebih dulu sebelum memproses.
          </p>
        </div>
        <ExpireOrdersButton />
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {statCards.map(({ key, label, Icon }) => (
          <div key={key} className="rounded-lg border border-border bg-surface p-4">
            <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
              <Icon className="size-4" aria-hidden /> {label}
            </p>
            <p className="mt-2 text-2xl font-semibold tabular-nums">{stats[key]}</p>
          </div>
        ))}
      </div>

      {orders.length === 0 ? (
        <EmptyState
          icon={Hourglass}
          title="Belum ada pesanan"
          description="Pesanan dari pelanggan akan muncul di sini, yang paling lama menunggu di atas."
        />
      ) : (
        <div className="overflow-x-auto rounded-lg border border-border bg-surface">
          <table className="w-full min-w-[860px] text-left text-sm">
            <thead className="border-b border-border bg-muted/60 text-xs uppercase tracking-wide text-muted-foreground">
              <tr>
                <th className="px-4 py-3 font-medium">Nomor</th>
                <th className="px-4 py-3 font-medium">Pelanggan</th>
                <th className="px-4 py-3 font-medium">Total</th>
                <th className="px-4 py-3 font-medium">Bayar</th>
                <th className="px-4 py-3 font-medium">Pesanan</th>
                <th className="px-4 py-3 font-medium">Deadline</th>
                <th className="px-4 py-3 font-medium">Dibuat</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {orders.map((order) => {
                const overdue = order.isOverdue;
                return (
                  <tr key={order.id} className="align-top hover:bg-muted/40">
                    <td className="px-4 py-3 font-medium whitespace-nowrap">
                      <Link href={`/admin/orders/${order.id}`} className="hover:underline">
                        {order.orderNumber}
                      </Link>
                    </td>
                    <td className="px-4 py-3">
                      <p>{order.customerName}</p>
                      <p className="text-xs text-muted-foreground">{order.customerPhone}</p>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap tabular-nums">
                      {formatRupiah(order.total)}
                    </td>
                    <td className="px-4 py-3">
                      <Badge tone={paymentStatusMeta[order.paymentStatus].tone}>
                        {paymentStatusMeta[order.paymentStatus].label}
                      </Badge>
                    </td>
                    <td className="px-4 py-3">
                      <Badge tone={orderStatusMeta[order.orderStatus].tone}>
                        {orderStatusMeta[order.orderStatus].label}
                      </Badge>
                    </td>
                    <td
                      className={
                        overdue
                          ? "px-4 py-3 whitespace-nowrap text-danger"
                          : "px-4 py-3 whitespace-nowrap text-muted-foreground"
                      }
                    >
                      {formatDateTime(order.paymentDueAt)}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-muted-foreground">
                      {formatDateTime(order.createdAt)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Link
                        href={`/admin/orders/${order.id}`}
                        className="font-medium text-primary hover:underline"
                      >
                        Detail
                      </Link>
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
