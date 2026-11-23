"use client";

import { ArrowRight, Loader2, ShoppingBag } from "lucide-react";
import Link from "next/link";
import { useActionState, useEffect, useRef, useState } from "react";
import { submitCheckout, type CheckoutState } from "@/actions/checkout";
import { useCart } from "@/components/cart/cart-provider";
import { Alert } from "@/components/ui/alert";
import { Button, buttonStyles } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Field } from "@/components/ui/field";
import { Input, Textarea } from "@/components/ui/field-controls";
import { Skeleton } from "@/components/ui/skeleton";
import { siteConfig } from "@/lib/site";
import { formatRupiah } from "@/lib/utils";

const initialState: CheckoutState = { status: "idle" };

export function CheckoutForm() {
  const { items, hydrated, subtotal } = useCart();
  const [state, formAction, pending] = useActionState(submitCheckout, initialState);
  const [method, setMethod] = useState<"pickup" | "delivery">("pickup");
  // Key dibuat sekali di browser dan disimpan di input tersembunyi. Semua
  // submit dari halaman ini memakai key yang sama, jadi klik ganda / submit
  // ulang tidak pernah membuat order kedua — server mengembalikan order lama.
  // Ditulis lewat ref (bukan state) supaya tidak ada setState di effect dan
  // markup server tetap identik saat hidrasi. `hydrated` ikut jadi dependensi
  // karena form baru benar-benar dirender setelah keranjang selesai dimuat.
  const keyInputRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const input = keyInputRef.current;
    if (!input) return;
    if (state.idempotencyKey) input.value = state.idempotencyKey;
    else if (!input.value) input.value = crypto.randomUUID();
  }, [state.idempotencyKey, hydrated]);
  const errors = state.fieldErrors ?? {};
  // Isian terakhir yang dikirim (diisi server setelah submit gagal).
  // Dipakai sebagai defaultValue agar reset form otomatis pasca-gagal
  // mengembalikan field ke isian terakhir — bukan kosong. Tanpa ini,
  // field required menjadi kosong dan submit berikutnya diblok browser
  // secara diam-diam oleh constraint validation.
  const values = state.values ?? {
    customerName: "",
    customerPhone: "",
    deliveryMethod: "",
    customerAddress: "",
    customerNote: "",
  };

  if (!hydrated) {
    return <Skeleton className="h-96 w-full" />;
  }

  if (items.length === 0) {
    return (
      <EmptyState
        icon={ShoppingBag}
        title="Tidak ada yang bisa di-checkout"
        description="Keranjang kosong. Pilih produk terlebih dahulu."
        action={
          <Link href="/produk" className={buttonStyles("primary", "md")}>
            Lihat produk
          </Link>
        }
      />
    );
  }

  return (
    <form action={formAction} className="grid items-start gap-6 lg:grid-cols-[1fr_380px]">
      <input
        type="hidden"
        name="items"
        value={JSON.stringify(
          items.map((item) => ({ productId: item.productId, quantity: item.quantity })),
        )}
      />
      {/* Diisi server setelah submit gagal; retry memakai key yang sama. */}
      <input
        ref={keyInputRef}
        type="hidden"
        name="idempotencyKey"
        defaultValue={state.idempotencyKey ?? ""}
      />

      <div className="space-y-5">
        {state.status === "error" && (
          <Alert tone="danger" title="Pesanan belum bisa dibuat">
            <p>{state.message}</p>
            {state.issues && state.issues.length > 0 && (
              <ul className="mt-2 list-disc pl-4">
                {state.issues.map((issue) => (
                  <li key={issue.productId}>
                    {issue.name}: tersisa {issue.available}, diminta {issue.requested}
                  </li>
                ))}
              </ul>
            )}
          </Alert>
        )}

        <section className="rounded-lg border border-border bg-surface p-5 shadow-card">
          <h2 className="text-base font-semibold">Data pemesan</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Tanpa akun. Nomor WhatsApp dipakai panitia untuk menghubungi kamu.
          </p>

          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <Field label="Nama lengkap" htmlFor="customerName" error={errors.customerName} required>
              <Input
                id="customerName"
                name="customerName"
                defaultValue={values.customerName}
                autoComplete="name"
                placeholder="Nama sesuai identitas"
                aria-invalid={Boolean(errors.customerName)}
                aria-describedby={errors.customerName ? "customerName-error" : undefined}
                required
              />
            </Field>
            <Field
              label="Nomor WhatsApp"
              htmlFor="customerPhone"
              hint="Contoh: 081234567890"
              error={errors.customerPhone}
              required
            >
              <Input
                id="customerPhone"
                name="customerPhone"
                defaultValue={values.customerPhone}
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                placeholder="08xxxxxxxxxx"
                aria-invalid={Boolean(errors.customerPhone)}
                aria-describedby={errors.customerPhone ? "customerPhone-error" : undefined}
                required
              />
            </Field>
          </div>

          <fieldset className="mt-5">
            <legend className="text-sm font-medium">Metode pengambilan</legend>
            <div className="mt-2 grid gap-2 sm:grid-cols-2">
              {(["pickup", "delivery"] as const).map((option) => {
                const info = siteConfig.delivery[option];
                return (
                  <label
                    key={option}
                    className={`flex cursor-pointer gap-3 rounded-md border p-3 text-sm transition-colors ${
                      method === option
                        ? "border-primary bg-primary-soft/60"
                        : "border-border-strong hover:bg-muted"
                    }`}
                  >
                    <input
                      type="radio"
                      name="deliveryMethod"
                      value={option}
                      checked={method === option}
                      onChange={() => setMethod(option)}
                      className="mt-1 accent-primary"
                    />
                    <span>
                      <span className="block font-medium">{info.label}</span>
                      <span className="block text-xs text-muted-foreground">
                        {info.description}
                      </span>
                    </span>
                  </label>
                );
              })}
            </div>
          </fieldset>

          {method === "delivery" && (
            <div className="mt-4">
              <Field
                label="Alamat pengiriman"
                htmlFor="customerAddress"
                error={errors.customerAddress}
                hint="Sertakan gedung/jurusan dan patokan lokasi."
                required
              >
                <Textarea
                  id="customerAddress"
                  name="customerAddress"
                  defaultValue={values.customerAddress}
                  autoComplete="street-address"
                  placeholder="Contoh: Gedung B lantai 2, Jurusan Informatika, dekat kantin"
                  aria-invalid={Boolean(errors.customerAddress)}
                  aria-describedby={errors.customerAddress ? "customerAddress-error" : undefined}
                />
              </Field>
            </div>
          )}

          <div className="mt-5">
            <Field label="Catatan pesanan" htmlFor="customerNote" error={errors.customerNote}>
              <Textarea
                id="customerNote"
                name="customerNote"
                defaultValue={values.customerNote}
                placeholder="Opsional. Contoh: ukuran kaos L, ambil hari Jumat."
                aria-invalid={Boolean(errors.customerNote)}
              />
            </Field>
          </div>
        </section>

        <Alert tone="info" title="Pembayaran manual via QRIS">
          Setelah pesanan dibuat, kamu akan diarahkan ke halaman pembayaran. Bayar
          dengan QRIS lalu unggah bukti; panitia memverifikasi manual.
        </Alert>
      </div>

      <aside className="rounded-lg border border-border bg-surface p-5 shadow-card lg:sticky lg:top-36">
        <h2 className="text-base font-semibold">Ringkasan pesanan</h2>
        <ul className="mt-4 space-y-2 text-sm">
          {items.map((item) => (
            <li key={item.productId} className="flex justify-between gap-3">
              <span className="text-muted-foreground">
                {item.name} × {item.quantity}
              </span>
              <span className="shrink-0 tabular">{formatRupiah(item.price * item.quantity)}</span>
            </li>
          ))}
        </ul>
        <div className="mt-4 flex justify-between border-t border-border pt-4 text-base font-semibold">
          <span>Total</span>
          <span className="tabular">{formatRupiah(subtotal)}</span>
        </div>
        <Button type="submit" size="lg" className="mt-5 w-full" disabled={pending}>
          {pending ? (
            <>
              <Loader2 className="size-4 animate-spin" aria-hidden /> Membuat pesanan…
            </>
          ) : (
            <>
              Buat pesanan <ArrowRight className="size-4" aria-hidden />
            </>
          )}
        </Button>
        <p className="mt-3 text-xs text-muted-foreground">
          Total dihitung ulang di server berdasarkan harga katalog dan stok terbaru.
        </p>
      </aside>
    </form>
  );
}
