"use server";

import { revalidatePath } from "next/cache";
import {
  MAX_PROOF_BYTES,
  PAYMENT_PROOF_TYPES,
  recordPaymentProof,
} from "@/lib/db/orders";

export type ProofState = {
  status: "idle" | "error" | "success";
  message?: string;
};

export type ProofMetadata = {
  orderNumber: string;
  token: string;
  storagePath: string;
  mimeType: string;
  sizeBytes: number;
};

const MIME_EXT: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};
const PROOF_LEAF =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|png|webp)$/;

function fail(message: string): ProofState {
  return { status: "error", message };
}

export async function uploadPaymentProof(
  _prev: ProofState,
  metadata: ProofMetadata,
): Promise<ProofState> {
  // Tipe hanya jaminan compile-time. Request bisa membawa bentuk apa pun.
  if (!metadata || typeof metadata !== "object") {
    return fail("Data bukti pembayaran tidak lengkap.");
  }

  const orderNumber =
    typeof metadata.orderNumber === "string"
      ? metadata.orderNumber.toUpperCase()
      : "";
  const token = typeof metadata.token === "string" ? metadata.token : "";
  const storagePath =
    typeof metadata.storagePath === "string" ? metadata.storagePath : "";
  const mimeType = typeof metadata.mimeType === "string" ? metadata.mimeType : "";
  const sizeBytes = metadata.sizeBytes;

  if (!orderNumber || !token || !storagePath || !mimeType) {
    return fail("Sesi pesanan tidak valid. Buka ulang dari halaman pesanan.");
  }
  if (!PAYMENT_PROOF_TYPES.includes(mimeType)) {
    return fail("Format file harus JPG, PNG, atau WebP.");
  }
  if (
    !Number.isInteger(sizeBytes) ||
    sizeBytes < 1 ||
    sizeBytes > MAX_PROOF_BYTES
  ) {
    return fail("Ukuran file maksimal 5 MB.");
  }

  const prefix = `${orderNumber}/${token}/`;
  const leaf = storagePath.startsWith(prefix)
    ? storagePath.slice(prefix.length)
    : "";
  if (!PROOF_LEAF.test(leaf) || MIME_EXT[mimeType] !== leaf.split(".").pop()) {
    return fail("Path bukti tidak valid. Coba unggah ulang.");
  }

  const result = await recordPaymentProof({
    orderNumber,
    token,
    storagePath,
    mimeType,
    sizeBytes,
  });
  if (!result.ok) {
    return fail(result.error);
  }

  revalidatePath(`/pembayaran/${orderNumber}`);
  revalidatePath(`/pesanan/${orderNumber}`);

  return {
    status: "success",
    message: "Bukti pembayaran terkirim. Panitia akan memverifikasi maksimal 1×24 jam.",
  };
}
