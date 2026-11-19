"use server";

import { revalidatePath } from "next/cache";
import { attachPaymentProof, MAX_PROOF_BYTES } from "@/lib/db/orders";

export type ProofState = {
  status: "idle" | "error" | "success";
  message?: string;
};

export async function uploadPaymentProof(
  _prev: ProofState,
  formData: FormData,
): Promise<ProofState> {
  const orderNumber = String(formData.get("orderNumber") ?? "").toUpperCase();
  const token = String(formData.get("token") ?? "");
  const proof = formData.get("proof");

  if (!orderNumber || !token) {
    return { status: "error", message: "Sesi pesanan tidak valid. Buka ulang dari halaman pesanan." };
  }
  if (!(proof instanceof File) || proof.size === 0) {
    return { status: "error", message: "Pilih file bukti pembayaran terlebih dahulu." };
  }
  if (proof.size > MAX_PROOF_BYTES) {
    return { status: "error", message: "Ukuran file maksimal 5 MB." };
  }

  // Validasi tipe + kepemilikan token + aturan status dilakukan di repository,
  // bukan di komponen. FASE 5: file diunggah ke Supabase Storage.
  const result = await attachPaymentProof(orderNumber, token, proof);
  if (!result.ok) {
    return { status: "error", message: result.error };
  }

  revalidatePath(`/pembayaran/${orderNumber}`);
  revalidatePath(`/pesanan/${orderNumber}`);

  return {
    status: "success",
    message: "Bukti pembayaran terkirim. Panitia akan memverifikasi maksimal 1×24 jam.",
  };
}
