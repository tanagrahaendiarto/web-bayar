"use client";

import { Loader2 } from "lucide-react";
import { useActionState } from "react";
import {
  adminCancelOrderAction,
  adminSetOrderStatusAction,
  adminVerifyPaymentAction,
  type AdminActionState,
} from "@/actions/admin";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/field-controls";
import type { AdminOrderDetail } from "@/lib/db/admin";

const initial: AdminActionState = { status: "idle" };

function Result({ state }: { state: AdminActionState }) {
  if (state.status === "idle") return null;
  return (
    <Alert tone={state.status === "success" ? "success" : "danger"}>
      {state.message}
    </Alert>
  );
}

function Pending({ pending, label }: { pending: boolean; label: string }) {
  return pending ? (
    <>
      <Loader2 className="size-4 animate-spin" aria-hidden /> Memproses…
    </>
  ) : (
    label
  );
}

/**
 * Panel aksi admin. Semua tombol memanggil RPC yang memeriksa is_admin()
 * lagi di server; menyembunyikan tombol di sini murni kenyamanan.
 */
export function OrderActions({ order }: { order: AdminOrderDetail }) {
  const [verifyState, verifyAction, verifyPending] = useActionState(
    adminVerifyPaymentAction,
    initial,
  );
  const [statusState, statusAction, statusPending] = useActionState(
    adminSetOrderStatusAction,
    initial,
  );
  const [cancelState, cancelAction, cancelPending] = useActionState(
    adminCancelOrderAction,
    initial,
  );

  const canVerify = order.paymentStatus === "WAITING_VERIFICATION";
  const canAdvance =
    order.paymentStatus === "PAID" &&
    (order.orderStatus === "CONFIRMED" || order.orderStatus === "PROCESSING");
  const canCancel =
    (order.orderStatus === "PENDING" || order.orderStatus === "CONFIRMED") &&
    order.stockRestoredAt === null;
  const isPaid = order.paymentStatus === "PAID";

  return (
    <div className="space-y-4">
      <Result state={verifyState} />
      <Result state={statusState} />
      <Result state={cancelState} />

      {canVerify && (
        <section className="rounded-lg border border-border bg-surface p-4 sm:p-6">
          <h2 className="text-xl font-semibold">Verifikasi pembayaran</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Terima bila nominal dan tujuan transfer sesuai. Penolakan wajib beralasan —
            pelanggan mendapat 24 jam untuk mengunggah ulang.
          </p>

          <div className="mt-4 grid gap-4 md:grid-cols-2">
            <form action={verifyAction} className="flex flex-col gap-3">
              <input type="hidden" name="orderId" value={order.id} />
              <input type="hidden" name="decision" value="approve" />
              <label className="text-sm font-medium" htmlFor="approve-note">
                Catatan (opsional)
              </label>
              <Textarea
                id="approve-note"
                name="note"
                rows={2}
                placeholder="Mis. dana masuk sesuai nominal."
              />
              <Button type="submit" variant="brand" disabled={verifyPending}>
                <Pending pending={verifyPending} label="Terima pembayaran" />
              </Button>
            </form>

            <form action={verifyAction} className="flex flex-col gap-3">
              <input type="hidden" name="orderId" value={order.id} />
              <input type="hidden" name="decision" value="reject" />
              <label className="text-sm font-medium" htmlFor="reject-note">
                Alasan penolakan <span className="text-danger">*</span>
              </label>
              <Textarea
                id="reject-note"
                name="note"
                rows={2}
                required
                minLength={3}
                placeholder="Mis. nominal tidak sesuai / bukti tidak terbaca."
              />
              <Button type="submit" variant="danger" disabled={verifyPending}>
                <Pending pending={verifyPending} label="Tolak bukti" />
              </Button>
            </form>
          </div>
        </section>
      )}

      {canAdvance && (
        <section className="rounded-lg border border-border bg-surface p-4 sm:p-6">
          <h2 className="text-xl font-semibold">Proses pesanan</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Status hanya bisa maju satu langkah: dikonfirmasi → diproses → selesai.
          </p>
          <form action={statusAction} className="mt-4">
            <input type="hidden" name="orderId" value={order.id} />
            <input
              type="hidden"
              name="status"
              value={order.orderStatus === "CONFIRMED" ? "PROCESSING" : "COMPLETED"}
            />
            <Button type="submit" variant="brand" disabled={statusPending}>
              <Pending
                pending={statusPending}
                label={
                  order.orderStatus === "CONFIRMED"
                    ? "Tandai sedang diproses"
                    : "Tandai selesai"
                }
              />
            </Button>
          </form>
        </section>
      )}

      {canCancel && (
        <section className="rounded-lg border border-danger/30 bg-surface p-4 sm:p-6">
          <h2 className="text-xl font-semibold">Batalkan pesanan</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Pembatalan mengembalikan stok satu kali. Refund uang (bila sudah lunas)
            diproses manual oleh panitia.
          </p>
          <form action={cancelAction} className="mt-4 flex flex-col gap-3">
            <input type="hidden" name="orderId" value={order.id} />
            <label className="text-sm font-medium" htmlFor="cancel-reason">
              Alasan pembatalan <span className="text-danger">*</span>
            </label>
            <Textarea
              id="cancel-reason"
              name="reason"
              rows={2}
              required
              minLength={3}
              placeholder="Mis. pembeli meminta batal sebelum barang diambil."
            />
            {isPaid && (
              <label className="flex items-start gap-2 text-sm">
                <input type="checkbox" name="confirm_unshipped" className="mt-0.5 size-4" />
                <span>
                  Barang <strong>belum diserahkan</strong> dan refund akan diproses terpisah.
                </span>
              </label>
            )}
            <Button type="submit" variant="danger" disabled={cancelPending}>
              <Pending pending={cancelPending} label="Batalkan pesanan" />
            </Button>
          </form>
        </section>
      )}

      {order.stockRestoredAt && (
        <p className="text-sm text-muted-foreground">
          Stok pesanan ini sudah dikembalikan pada{" "}
          {new Date(order.stockRestoredAt).toLocaleString("id-ID")}.
        </p>
      )}
    </div>
  );
}
