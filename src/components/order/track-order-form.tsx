"use client";

import { Loader2, Search } from "lucide-react";
import { useActionState } from "react";
import { trackOrder, type TrackState } from "@/actions/track";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/field-controls";

const initialState: TrackState = { status: "idle" };

export function TrackOrderForm() {
  const [state, formAction, pending] = useActionState(trackOrder, initialState);
  const errors = state.fieldErrors ?? {};
  // Isian terakhir dari server; jadi defaultValue supaya form reset
  // pasca-gagal tidak mengosongkan field (lihat pola checkout-form).
  const values = state.values ?? { orderNumber: "", token: "" };

  return (
    <form action={formAction} className="space-y-4">
      {state.status === "error" && (
        <Alert tone="danger" title="Pesanan tidak ditemukan">
          {state.message}
        </Alert>
      )}

      <Field
        label="Nomor pesanan"
        htmlFor="orderNumber"
        hint="Format ORD-YYYYMMDD-XXXX, tertera di halaman setelah checkout."
        error={errors.orderNumber}
        required
      >
        <Input
          id="orderNumber"
          name="orderNumber"
          defaultValue={values.orderNumber}
          placeholder="ORD-20261120-0001"
          autoComplete="off"
          autoCapitalize="characters"
          aria-invalid={Boolean(errors.orderNumber)}
          required
        />
      </Field>

      <Field
        label="Token pesanan"
        htmlFor="token"
        hint="Rangkaian huruf dan angka di tautan halaman pesananmu. Menjaga data pesanan tetap privat."
        error={errors.token}
        required
      >
        <Input
          id="token"
          name="token"
          placeholder="Tempel token di sini"
          autoComplete="off"
          aria-invalid={Boolean(errors.token)}
          required
        />
      </Field>

      <Button type="submit" size="lg" disabled={pending} className="w-full sm:w-auto">
        {pending ? (
          <>
            <Loader2 className="size-4 animate-spin" aria-hidden /> Mencari…
          </>
        ) : (
          <>
            <Search className="size-4" aria-hidden /> Cek status
          </>
        )}
      </Button>
    </form>
  );
}
