import { siteConfig } from "@/lib/site";
import { formatRupiah } from "@/lib/utils";
import type { Order } from "@/types";

export function OrderItemsSummary({ order }: { order: Order }) {
  return (
    <div className="rounded-lg border border-border bg-surface p-4 sm:p-6">
      <h2 className="text-xl font-semibold"><StoreText id="order.summary" /></h2>
      <ul className="mt-3 divide-y divide-border">
        {order.items.map((item) => (
          <li key={item.id} className="flex justify-between gap-3 py-2.5 text-sm">
            <div className="min-w-0 wrap-anywhere">
              <p className="font-medium">{item.productName}</p>
              <p className="text-xs text-muted-foreground tabular">
                {formatRupiah(item.productPrice)} × {item.quantity}
              </p>
            </div>
            <span className="shrink-0 tabular font-medium">{formatRupiah(item.subtotal)}</span>
          </li>
        ))}
      </ul>
      <div className="mt-2 flex justify-between border-t border-border pt-3 text-base font-semibold">
        <span>Total</span>
        <span className="tabular">{formatRupiah(order.total)}</span>
      </div>
      <dl className="mt-4 space-y-1.5 border-t border-border pt-3 text-sm">
        <div className="flex justify-between gap-4">
          <dt className="text-muted-foreground"><StoreText id="order.method" /></dt>
          <dd lang="id" className="text-right">{siteConfig.delivery[order.deliveryMethod].label}</dd>
        </div>
        <div className="flex justify-between gap-4">
          <dt className="text-muted-foreground"><StoreText id="order.name" /></dt>
          <dd className="min-w-0 wrap-anywhere text-right">{order.customerName}</dd>
        </div>
        <div className="flex justify-between gap-4">
          <dt className="text-muted-foreground">WhatsApp</dt>
          <dd className="tabular">{order.customerPhone}</dd>
        </div>
        {order.customerAddress && (
          <div className="flex justify-between gap-4">
            <dt className="shrink-0 text-muted-foreground"><StoreText id="order.address" /></dt>
            <dd className="min-w-0 wrap-anywhere text-right">{order.customerAddress}</dd>
          </div>
        )}
        {order.customerNote && (
          <div className="flex justify-between gap-4">
            <dt className="shrink-0 text-muted-foreground"><StoreText id="order.note" /></dt>
            <dd className="min-w-0 wrap-anywhere text-right">{order.customerNote}</dd>
          </div>
        )}
      </dl>
    </div>
  );
}
import { StoreText } from "@/components/layout/store-preferences";
