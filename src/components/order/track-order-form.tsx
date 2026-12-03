"use client";

import { Loader2, Search } from "lucide-react";
import { useActionState } from "react";
import { trackOrder, type TrackState } from "@/actions/track";
import { useStoreCopy } from "@/components/layout/store-preferences";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/field-controls";

const initialState: TrackState = { status: "idle" };

export function TrackOrderForm() {
  const t = useStoreCopy();
  const [state, formAction, pending] = useActionState(trackOrder, initialState);
  const errors = state.fieldErrors ?? {};
  // Isian terakhir dari server; jadi defaultValue supaya form reset
  // pasca-gagal tidak mengosongkan field (lihat pola checkout-form).
  const values = state.values ?? { orderNumber: "", token: "" };

  return (
    <form action={formAction} className="space-y-4">
      {state.status === "error" && (
        <Alert tone="danger" title={t("track.error")}>
          <span lang="id">{state.message}</span>
        </Alert>
      )}

      <Field
        label={t("order.number")}
        htmlFor="orderNumber"
        hint={t("track.numberHint")}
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
        label={t("order.token")}
        htmlFor="token"
        hint={t("track.tokenHint")}
        error={errors.token}
        required
      >
        <Input
          id="token"
          name="token"
          placeholder={t("track.tokenPlaceholder")}
          autoComplete="off"
          aria-invalid={Boolean(errors.token)}
          required
        />
      </Field>

      <Button type="submit" size="lg" variant="secondary" disabled={pending} className="w-full">
        {pending ? (
          <>
            <Loader2 className="size-4 animate-spin" aria-hidden /> {t("track.pending")}
          </>
        ) : (
          <>
            <Search className="size-4" aria-hidden /> {t("track.title")}
          </>
        )}
      </Button>
    </form>
  );
}
