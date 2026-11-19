"use client";

import { Check, Upload } from "lucide-react";
import { useActionState, useState } from "react";
import { uploadPaymentProof, type ProofState } from "@/actions/payment";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/field-controls";

const initialState: ProofState = { status: "idle" };
const MAX_BYTES = 5 * 1024 * 1024;
const ALLOWED = ["image/jpeg", "image/png", "image/webp"];

export function ProofForm({
  orderNumber,
  token,
  disabled,
}: {
  orderNumber: string;
  token: string;
  disabled?: boolean;
}) {
  const [state, formAction, pending] = useActionState(uploadPaymentProof, initialState);
  const [fileName, setFileName] = useState("");
  const [clientError, setClientError] = useState("");

  if (disabled || state.status === "success") {
    return (
      <Alert tone="success" title="Bukti pembayaran diterima">
        {state.message ??
          "Panitia akan memeriksa bukti pembayaran maksimal 1×24 jam pada hari kerja."}
      </Alert>
    );
  }

  return (
    <form action={formAction} className="space-y-4">
      <input type="hidden" name="orderNumber" value={orderNumber} />
      <input type="hidden" name="token" value={token} />

      {state.status === "error" && (
        <Alert tone="danger" title="Bukti belum terkirim">
          {state.message}
        </Alert>
      )}
      {clientError && (
        <Alert tone="danger" title="File tidak valid">
          {clientError}
        </Alert>
      )}

      <Field
        label="Bukti pembayaran"
        htmlFor="proof"
        hint="JPG, PNG, atau WebP. Maksimal 5 MB."
        required
      >
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <Input
            id="proof"
            name="proof"
            type="file"
            accept={ALLOWED.join(",")}
            required
            className="h-auto py-2 file:mr-3 file:rounded-sm file:border-0 file:bg-primary-soft file:px-3 file:py-1.5 file:text-sm file:font-medium file:text-primary-strong hover:file:bg-primary-soft/70"
            onChange={(event) => {
              const file = event.target.files?.[0];
              setClientError("");
              setFileName(file?.name ?? "");
              if (!file) return;
              if (!ALLOWED.includes(file.type)) {
                setClientError("Format harus JPG, PNG, atau WebP.");
              } else if (file.size > MAX_BYTES) {
                setClientError("Ukuran file melebihi 5 MB.");
              }
            }}
          />
          <Button type="submit" disabled={pending || Boolean(clientError)}>
            {pending ? "Mengunggah…" : "Kirim bukti"}
            {!pending && <Upload className="size-4" aria-hidden />}
          </Button>
        </div>
      </Field>

      {fileName && !clientError && (
        <p className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
          <Check className="size-3.5 text-success" aria-hidden /> {fileName}
        </p>
      )}
    </form>
  );
}
