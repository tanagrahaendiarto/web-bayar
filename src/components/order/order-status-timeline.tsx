import { Check, Circle, TimerOff, XCircle } from "lucide-react";
import { StoreText } from "@/components/layout/store-preferences";
import { orderProgress } from "@/lib/status";
import { cn } from "@/lib/utils";
import type { OrderStatus } from "@/types";

/** Garis waktu status pesanan (bukan status pembayaran). */
export function OrderStatusTimeline({ status }: { status: OrderStatus }) {
  if (status === "CANCELLED") {
    return (
      <div className="flex items-center gap-3 rounded-md bg-danger-soft px-4 py-3 text-sm text-danger">
        <XCircle className="size-4 shrink-0" aria-hidden />
        <p><StoreText id="order.cancelled" /></p>
      </div>
    );
  }

  if (status === "EXPIRED") {
    return (
      <div className="flex items-center gap-3 rounded-md bg-danger-soft px-4 py-3 text-sm text-danger">
        <TimerOff className="size-4 shrink-0" aria-hidden />
        <p>
          <StoreText id="order.expired" />
        </p>
      </div>
    );
  }

  const currentIndex = orderProgress.indexOf(status);

  return (
    <ol className="flex flex-col gap-0 sm:flex-row sm:items-start sm:gap-0">
      {orderProgress.map((step, index) => {
        const done = index < currentIndex;
        const active = index === currentIndex;
        const isLast = index === orderProgress.length - 1;

        return (
          <li key={step} aria-current={active ? "step" : undefined} className="flex flex-1 gap-3 sm:flex-col sm:gap-2">
            <div className="flex flex-col items-center sm:w-full sm:flex-row">
              <span
                className={cn(
                  "flex size-7 shrink-0 items-center justify-center rounded-full border text-xs font-semibold",
                  done && "border-success bg-success text-on-primary",
                  active && "border-primary bg-primary text-on-primary",
                  !done && !active && "border-border-strong bg-surface text-muted-foreground",
                )}
                aria-hidden
              >
                {done ? <Check className="size-3.5" /> : <Circle className="size-2 fill-current" />}
              </span>
              {!isLast && (
                <span
                  className={cn(
                    "my-1 w-px flex-1 bg-border-strong sm:mx-2 sm:my-0 sm:h-px sm:w-full",
                    done && "bg-success",
                  )}
                  aria-hidden
                />
              )}
            </div>
            <div className="pb-4 sm:pb-0">
              <p
                className={cn(
                  "text-sm font-medium",
                  active ? "text-ink" : done ? "text-ink/80" : "text-muted-foreground",
                )}
              >
                <StoreText id={`orderStatus.${step}`} />
              </p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
