"use client";

import { ArrowRight, Loader2, ShoppingBag } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useActionState, useEffect, useRef, useState } from "react";
import { submitCheckout, type CheckoutState } from "@/actions/checkout";
import { useCart } from "@/components/cart/cart-provider";
import { useStoreCopy } from "@/components/layout/store-preferences";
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
  const t = useStoreCopy();
  const router = useRouter();
  const { items, hydrated, subtotal, removeOrderedItems } = useCart();
  const [state, formAction, pending] = useActionState(
    async (previous: CheckoutState, formData: FormData) => {
      if (previous.status === "success") return previous;

      const result = await submitCheckout(formData);
      if (result.status === "success") {
        removeOrderedItems(result.orderedItems);
        router.replace(result.paymentHref);
      }
      return result;
    },
    initialState,
  );
  const [method, setMethod] = useState<"pickup" | "delivery">("pickup");
  // Key dibuat sekali di browser dan disimpan di input tersembunyi. Semua
  // submit dari halaman ini memakai key yang sama, jadi klik ganda / submit
  // ulang tidak pernah membuat order kedua — server mengembalikan order lama.
  // Ditulis lewat ref (bukan state) supaya tidak ada setState di effect dan
  // markup server tetap identik saat hidrasi. `hydrated` ikut jadi dependensi
  // karena form baru benar-benar dirender setelah keranjang selesai dimuat.
  const keyInputRef = useRef<HTMLInputElement>(null);
  const idempotencyKey = state.status === "success" ? undefined : state.idempotencyKey;
  useEffect(() => {
    const input = keyInputRef.current;
    if (!input) return;
    if (idempotencyKey) input.value = idempotencyKey;
    else if (!input.value) input.value = crypto.randomUUID();
  }, [idempotencyKey, hydrated]);

  if (!hydrated || state.status === "success" || (pending && items.length === 0)) {
    return <Skeleton className="h-96 w-full" />;
  }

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

  if (items.length === 0) {
    return (
      <EmptyState
        icon={ShoppingBag}
        title={t("cart.empty")}
        description={t("cart.emptyHint")}
        action={
          <Link href="/produk" className={buttonStyles("primary", "md")}>
            {t("catalog.browse")}
          </Link>
        }
      />
    );
  }

  return (
    <form action={formAction} className="grid gap-4">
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

      <div className="space-y-4">
        {state.status === "error" && (
          <Alert tone="danger" title={t("checkout.error")}>
            <p lang="id">{state.message}</p>
            {state.issues && state.issues.length > 0 && (
              <ul className="mt-2 list-disc pl-4">
                {state.issues.map((issue) => (
                  <li key={issue.productId}>
                    {t("checkout.stockIssue", { name: issue.name, available: issue.available, requested: issue.requested })}
                  </li>
                ))}
              </ul>
            )}
          </Alert>
        )}

        <section className="rounded-lg border border-border bg-surface p-4 sm:p-6">
          <h2 className="text-xl font-semibold">{t("checkout.customer")}</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {t("checkout.contact")}
          </p>

          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <Field label={t("checkout.name")} htmlFor="customerName" error={errors.customerName} required>
              <Input
                id="customerName"
                name="customerName"
                defaultValue={values.customerName}
                autoComplete="name"
                placeholder={t("checkout.namePlaceholder")}
                aria-invalid={Boolean(errors.customerName)}
                aria-describedby={errors.customerName ? "customerName-error" : undefined}
                required
              />
            </Field>
            <Field
              label={t("checkout.phone")}
              htmlFor="customerPhone"
              hint={t("checkout.phoneHint")}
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
            <legend className="text-sm font-medium">{t("checkout.method")}</legend>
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
                    <span lang="id">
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
                label={t("checkout.address")}
                htmlFor="customerAddress"
                error={errors.customerAddress}
                hint={t("checkout.addressHint")}
                required
              >
                <Textarea
                  id="customerAddress"
                  name="customerAddress"
                  defaultValue={values.customerAddress}
                  autoComplete="street-address"
                  aria-invalid={Boolean(errors.customerAddress)}
                  aria-describedby={errors.customerAddress ? "customerAddress-error" : undefined}
                />
              </Field>
            </div>
          )}

          <div className="mt-5">
            <Field label={t("order.note")} htmlFor="customerNote" error={errors.customerNote}>
              <Textarea
                id="customerNote"
                name="customerNote"
                defaultValue={values.customerNote}
                placeholder={t("checkout.optional")}
                aria-invalid={Boolean(errors.customerNote)}
              />
            </Field>
          </div>
        </section>

        <Alert tone="info" title={t("payment.title")}>
          {t("footer.payment")}
        </Alert>
      </div>

      <aside className="rounded-lg border border-border bg-surface p-4 sm:p-6">
        <h2 className="text-xl font-semibold">{t("order.summary")}</h2>
        <ul className="mt-4 space-y-2 text-sm">
          {items.map((item) => (
            <li key={item.productId} className="flex justify-between gap-3">
              <span className="min-w-0 wrap-anywhere text-muted-foreground">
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
              <Loader2 className="size-4 animate-spin" aria-hidden /> {t("checkout.pending")}
            </>
          ) : (
            <>
              {t("checkout.submit")} <ArrowRight className="size-4 shrink-0" aria-hidden />
            </>
          )}
        </Button>
        <p className="mt-3 text-xs text-muted-foreground">
          {t("checkout.priceHint")}
        </p>
      </aside>
    </form>
  );
}
