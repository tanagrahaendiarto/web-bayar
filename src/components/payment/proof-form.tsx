"use client";

import { Check, Upload } from "lucide-react";
import { startTransition, useActionState, useState, type FormEvent } from "react";
import {
  uploadPaymentProof,
  type ProofMetadata,
  type ProofState,
} from "@/actions/payment";
import { useStoreCopy } from "@/components/layout/store-preferences";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/field-controls";
import { createClient } from "@/lib/supabase/browser";

const initialState: ProofState = { status: "idle" };
const MAX_BYTES = 5 * 1024 * 1024;
const ALLOWED = ["image/jpeg", "image/png", "image/webp"];
const PROOF_EXT: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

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
  const t = useStoreCopy();
  const [fileName, setFileName] = useState("");
  const [clientError, setClientError] = useState("");
  const [uploading, setUploading] = useState(false);
  const busy = uploading || pending;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setClientError("");

    const field = event.currentTarget.elements.namedItem("proof");
    const file = field instanceof HTMLInputElement ? field.files?.[0] : undefined;
    if (!file) {
      setClientError("payment.fileMissing");
      return;
    }
    if (!ALLOWED.includes(file.type)) {
      setClientError("payment.fileType");
      return;
    }
    if (file.size === 0 || file.size > MAX_BYTES) {
      setClientError("payment.fileSize");
      return;
    }

    const storagePath = `${orderNumber.toUpperCase()}/${token}/${crypto.randomUUID()}.${PROOF_EXT[file.type]}`;
    const metadata: ProofMetadata = {
      orderNumber,
      token,
      storagePath,
      mimeType: file.type,
      sizeBytes: file.size,
    };

    let uploaded = false;
    setUploading(true);
    try {
      const { error } = await createClient()
        .storage.from("payment-proofs")
        .upload(storagePath, file, { contentType: file.type, upsert: false });
      if (error) {
        console.error("[proof] upload:", error.message);
        setClientError("payment.fileError");
      } else {
        uploaded = true;
      }
    } catch (error) {
      console.error("[proof] upload exception:", error);
      setClientError("payment.fileError");
    } finally {
      setUploading(false);
    }

    if (uploaded) {
      startTransition(() => formAction(metadata));
    }
  }

  if (disabled || state.status === "success") {
    return (
      <Alert tone="success" title={t("payment.received")}>
        {t("payment.receivedHint")}
      </Alert>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {state.status === "error" && (
        <Alert tone="danger" title={t("payment.uploadError")}>
          <span lang="id">{state.message}</span>
        </Alert>
      )}
      {clientError && (
        <Alert tone="danger" title={t("payment.uploadError")}>
          {t(clientError)}
        </Alert>
      )}

      <Field
        label={t("payment.file")}
        htmlFor="proof"
        hint={t("payment.fileHint")}
        required
      >
        <div className="grid min-w-0 gap-3">
          <Input
            id="proof"
            name="proof"
            type="file"
            accept={ALLOWED.join(",")}
            required
            className="h-auto min-w-0 py-2 file:mr-3 file:rounded-sm file:border-0 file:bg-primary-soft file:px-3 file:py-1.5 file:text-sm file:font-medium file:text-primary-strong hover:file:bg-primary-soft/70"
            onChange={(event) => {
              const file = event.target.files?.[0];
              setClientError("");
              setFileName(file?.name ?? "");
              if (!file) return;
              if (!ALLOWED.includes(file.type)) {
                setClientError("payment.fileType");
              } else if (file.size === 0 || file.size > MAX_BYTES) {
                setClientError("payment.fileSize");
              }
            }}
          />
          <Button type="submit" disabled={busy} className="w-full">
            {busy ? t("payment.uploading") : t("payment.upload")}
            {!busy && <Upload className="size-4" aria-hidden />}
          </Button>
        </div>
      </Field>

      {fileName && !clientError && (
        <p className="flex items-center gap-1.5 text-xs wrap-anywhere text-muted-foreground">
          <Check className="size-3.5 shrink-0 text-success" aria-hidden /> {fileName}
        </p>
      )}
    </form>
  );
}
